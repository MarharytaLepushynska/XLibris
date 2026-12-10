package com.group.xlibris.batch;

import org.springframework.batch.core.configuration.annotation.StepScope;
import org.springframework.batch.core.job.Job;
import org.springframework.batch.core.job.builder.JobBuilder;
import org.springframework.batch.core.repository.JobRepository;
import org.springframework.batch.core.step.Step;
import org.springframework.batch.core.step.builder.StepBuilder;

import org.springframework.batch.infrastructure.item.ItemProcessor;
import org.springframework.batch.infrastructure.item.database.JdbcPagingItemReader;
import org.springframework.batch.infrastructure.item.database.JdbcBatchItemWriter;
import org.springframework.batch.infrastructure.item.database.Order;
import org.springframework.batch.infrastructure.item.database.builder.JdbcPagingItemReaderBuilder;
import org.springframework.batch.infrastructure.item.database.builder.JdbcBatchItemWriterBuilder;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.transaction.PlatformTransactionManager;

import javax.sql.DataSource;
import java.time.LocalDateTime;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Map;

@Configuration
public class OverdueLoansBatchConfig {

    @Bean
    @StepScope
    public JdbcPagingItemReader<OverdueLoanItem> overdueLoanReader(
            DataSource dataSource,
            @Value("#{jobParameters['cutoff']}") String cutoff
    ) throws Exception {
        return new JdbcPagingItemReaderBuilder<OverdueLoanItem>()
                .name("overdueLoanReader")
                .dataSource(dataSource)
                .selectClause("""
                        id,
                        expected_return_date,
                        UNHEX(MD5(CONCAT('xlibris-overdue:', HEX(id)))) AS reminder_id
                        """)
                .fromClause("loans")
                .whereClause("""
                        actual_return_date IS NULL
                        AND expected_return_date < :cutoff
                        AND NOT EXISTS (
                            SELECT 1 FROM notifications n
                            WHERE n.id = UNHEX(
                                MD5(CONCAT('xlibris-overdue:', HEX(loans.id)))
                            )
                        )
                        """)
                .parameterValues(
                        Map.of("cutoff", LocalDateTime.parse(cutoff))
                )
                .sortKeys(Map.of("id", Order.ASCENDING))
                .pageSize(10)
                .rowMapper((rs, rowNum) -> new OverdueLoanItem(
                        rs.getBytes("id"),
                        rs.getBytes("reminder_id"),
                        rs.getString("expected_return_date")
                ))
                .build();
    }

    @Bean
    public ItemProcessor<OverdueLoanItem, OverdueLoanItem.Reminder> overdueLoanProcessor() {

        return loan -> {

            String dueDate = LocalDate
                    .parse(loan.dueDate().substring(0, 10))
                    .format(DateTimeFormatter.ofPattern("dd.MM.yyyy"));

            return new OverdueLoanItem.Reminder(
                    loan.loanId(),
                    loan.reminderId(),
                    "Термін повернення книги минув. "
                    + "Повернути книгу потрібно було до "
                    + dueDate
                    + ". Будь ласка, поверніть книгу"
            );
        };
    }

    @Bean
    public JdbcBatchItemWriter<OverdueLoanItem.Reminder>
    overdueLoanWriter(DataSource dataSource) {

        return new JdbcBatchItemWriterBuilder<OverdueLoanItem.Reminder>()
                .dataSource(dataSource)
                .sql("""
                        INSERT INTO notifications
                            (id, user_id, type, message, created_at)
                        SELECT
                            ?, l.renter_id, ?, ?, UTC_TIMESTAMP(6)
                        FROM loans l
                        WHERE l.id = ?
                        AND l.actual_return_date IS NULL
                        ON DUPLICATE KEY UPDATE id = notifications.id
                        """)
                .itemPreparedStatementSetter((reminder, ps) -> {
                    ps.setBytes(1, reminder.id());
                    ps.setString(2, "LOAN_STATUS_CHANGED");
                    ps.setString(3, reminder.message());
                    ps.setBytes(4, reminder.loanId());
                })
                .assertUpdates(false)
                .build();
    }

    @Bean
    public Step overdueLoansStep(
            JobRepository jobRepository,
            PlatformTransactionManager transactionManager,

            @Qualifier("overdueLoanReader")
            JdbcPagingItemReader<OverdueLoanItem> overdueLoanReader,

            @Qualifier("overdueLoanProcessor")
            ItemProcessor<OverdueLoanItem, OverdueLoanItem.Reminder>
                    overdueLoanProcessor,

            @Qualifier("overdueLoanWriter")
            JdbcBatchItemWriter<OverdueLoanItem.Reminder>
                    overdueLoanWriter
    ) {
        return new StepBuilder("overdueLoansStep", jobRepository)
                .<OverdueLoanItem, OverdueLoanItem.Reminder>chunk(10)
                .transactionManager(transactionManager)
                .reader(overdueLoanReader)
                .processor(overdueLoanProcessor)
                .writer(overdueLoanWriter)
                .build();
    }

    @Bean
    @StepScope
    public JdbcPagingItemReader<OverdueLoanItem> loanDeadlineReader(
            DataSource dataSource,
            @Value("#{jobParameters['cutoff']}") String cutoff
    ) throws Exception {
        LocalDateTime now = LocalDateTime.parse(cutoff);

        return new JdbcPagingItemReaderBuilder<OverdueLoanItem>()
                .name("loanDeadlineReader")
                .dataSource(dataSource)
                .selectClause("""
                    SELECT id, expected_return_date,
                    UNHEX(MD5(CONCAT(
                        'xlibris-deadline:', HEX(id)
                    ))) AS reminder_id
                    """)
                .fromClause("FROM loans")
                .whereClause("""
                    WHERE actual_return_date IS NULL
                    AND expected_return_date >= :cutoff
                    AND expected_return_date <= :deadline
                    AND NOT EXISTS (
                        SELECT 1
                        FROM notifications n
                        WHERE n.id = UNHEX(MD5(CONCAT(
                            'xlibris-deadline:', HEX(loans.id)
                        )))
                    )
                    """)
                .parameterValues(Map.of(
                        "cutoff", now,
                        "deadline", now.plusDays(3)
                ))
                .sortKeys(Map.of("id", Order.ASCENDING))
                .pageSize(10)
                .rowMapper((rs, rowNum) -> new OverdueLoanItem(
                        rs.getBytes("id"),
                        rs.getBytes("reminder_id"),
                        rs.getObject(
                                "expected_return_date",
                                LocalDateTime.class
                        ).toString()
                ))
                .build();
    }

    @Bean
    public ItemProcessor<OverdueLoanItem, OverdueLoanItem.Reminder>
    loanDeadlineProcessor() {

        return loan -> {
            String dueDate = LocalDateTime.parse(loan.dueDate())
                    .atOffset(ZoneOffset.UTC)
                    .atZoneSameInstant(ZoneId.of("Europe/Kyiv"))
                    .format(DateTimeFormatter.ofPattern("dd.MM.yyyy"));

            return new OverdueLoanItem.Reminder(
                    loan.loanId(),
                    loan.reminderId(),
                    "Наближається термін повернення книги. "
                    + "Повернути книгу потрібно до "
                    + dueDate
            );
        };
    }

    @Bean
    public JdbcBatchItemWriter<OverdueLoanItem.Reminder>
    loanDeadlineWriter(DataSource dataSource) {

        return new JdbcBatchItemWriterBuilder<OverdueLoanItem.Reminder>()
                .dataSource(dataSource)
                .sql("""
                    INSERT INTO notifications
                    (id, user_id, type, message, created_at)
                    SELECT ?, l.renter_id,
                           'LOAN_DEADLINE_APPROACHING',
                           ?, UTC_TIMESTAMP(6)
                    FROM loans l
                    WHERE l.id = ?
                    AND l.actual_return_date IS NULL
                    AND l.expected_return_date >= UTC_TIMESTAMP(6)
                    ON DUPLICATE KEY UPDATE id = notifications.id
                    """)
                .itemPreparedStatementSetter((item, ps) -> {
                    ps.setBytes(1, item.id());
                    ps.setString(2, item.message());
                    ps.setBytes(3, item.loanId());
                })
                .assertUpdates(false)
                .build();
    }

    @Bean
    public Step loanDeadlineStep(
            JobRepository jobRepository,
            PlatformTransactionManager transactionManager,

            @Qualifier("loanDeadlineReader")
            JdbcPagingItemReader<OverdueLoanItem> loanDeadlineReader,

            @Qualifier("loanDeadlineProcessor")
            ItemProcessor<OverdueLoanItem, OverdueLoanItem.Reminder>
                    loanDeadlineProcessor,

            @Qualifier("loanDeadlineWriter")
            JdbcBatchItemWriter<OverdueLoanItem.Reminder>
                    loanDeadlineWriter
    ) {
        return new StepBuilder("loanDeadlineStep", jobRepository)
                .<OverdueLoanItem, OverdueLoanItem.Reminder>chunk(10)
                .transactionManager(transactionManager)
                .reader(loanDeadlineReader)
                .processor(loanDeadlineProcessor)
                .writer(loanDeadlineWriter)
                .build();
    }

    @Bean
    public Job overdueLoansJob(
            JobRepository jobRepository,

            @Qualifier("overdueLoansStep")
            Step overdueLoansStep,

            @Qualifier("loanDeadlineStep")
            Step loanDeadlineStep
    ) {
        return new JobBuilder("overdueLoansJob", jobRepository)
                .start(overdueLoansStep)
                .next(loanDeadlineStep)
                .build();
    }
}