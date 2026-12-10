package com.group.xlibris.integration;

import com.group.xlibris.TestcontainersConfiguration;
import com.group.xlibris.batch.OverdueLoansBatchService;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import com.group.xlibris.user.UserService;
import com.group.xlibris.user.internal.CreateUserCommand;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(properties = {
        "security.jwt.secret=xlibris-batch-integration-test-secret-key",
        "spring.batch.jdbc.initialize-schema=always",
        "spring.batch.job.enabled=false",
        "xlibris.batch.overdue-loans.cron=-"
})
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class OverdueLoansBatchIntegrationTest {

    @Autowired
    private OverdueLoansBatchService batchService;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private UserService userService;

    private static final String OWNER_EMAIL =
            "batch-owner@test.local";

    private static final String RENTER_EMAIL =
            "batch-renter@test.local";

    @BeforeEach
    void setUp() {

        cleanUp();

        createUser("Batch Owner", OWNER_EMAIL);
        createUser("Batch Renter", RENTER_EMAIL);

        createLoan("Batch Book 1", -5, false);
        createLoan("Batch Book 2", -2, false);
        createLoan("Batch Book 3", 10, false);
        createLoan("Batch Book 4", -3, true);
    }

    private void createUser(String name, String email) {

        userService.createUser(new CreateUserCommand(
                name,
                "Kyiv",
                null,
                email,
                "+380501234567",
                "TestPassword123"
        ));
    }

    private void createLoan(
            String title,
            int daysUntilReturn,
            boolean returned
    ) {

        jdbc.update("""
                INSERT INTO books
                (id, title, description, status, owner_id)
                VALUES (
                    UUID_TO_BIN(UUID()),
                    ?,
                    'Spring Batch integration test',
                    'AVAILABLE',
                    (SELECT id FROM users WHERE email = ?)
                )
                """, title, OWNER_EMAIL);

        jdbc.update("""
                INSERT INTO loans
                (id, book_id, owner_id, renter_id,
                 start_date, expected_return_date,
                 actual_return_date)
                VALUES (
                    UUID_TO_BIN(UUID()),
                    (SELECT id FROM books WHERE title = ?),
                    (SELECT id FROM users WHERE email = ?),
                    (SELECT id FROM users WHERE email = ?),
                    UTC_TIMESTAMP() - INTERVAL 20 DAY,
                    TIMESTAMPADD(DAY, ?, UTC_TIMESTAMP()),
                    CASE WHEN ? THEN UTC_TIMESTAMP()
                         ELSE NULL END
                )
                """,
                title,
                OWNER_EMAIL,
                RENTER_EMAIL,
                daysUntilReturn,
                returned
        );
    }

    private int countReminders() {

        return jdbc.queryForObject("""
                SELECT COUNT(*)
                FROM notifications n
                JOIN users u ON u.id = n.user_id
                WHERE u.email = ?
                AND n.message LIKE
                    'Термін повернення книги минув.%'
                """, Integer.class, RENTER_EMAIL);
    }

    @Test
    void shouldProcessOverdueLoansWithoutDuplicates()
            throws Exception {

        assertThat(countReminders()).isZero();

        var firstRun = batchService.runJob();

        assertThat(firstRun.get("status"))
                .isEqualTo("COMPLETED");

        assertThat(firstRun.get("readCount"))
                .isEqualTo(2L);

        assertThat(firstRun.get("writeCount"))
                .isEqualTo(2L);

        assertThat(countReminders()).isEqualTo(2);

        var secondRun = batchService.runJob();

        assertThat(secondRun.get("status"))
                .isEqualTo("COMPLETED");

        assertThat(secondRun.get("readCount"))
                .isEqualTo(0L);

        assertThat(secondRun.get("writeCount"))
                .isEqualTo(0L);

        assertThat(countReminders()).isEqualTo(2);
    }

    @AfterEach
    void cleanUp() {

        jdbc.update("""
                DELETE FROM notifications
                WHERE user_id IN (
                    SELECT id FROM users WHERE email = ?
                )
                """, RENTER_EMAIL);

        jdbc.update("""
                DELETE FROM loans
                WHERE renter_id IN (
                    SELECT id FROM users WHERE email = ?
                )
                """, RENTER_EMAIL);

        jdbc.update("""
                DELETE FROM books
                WHERE owner_id IN (
                    SELECT id FROM users WHERE email = ?
                )
                """, OWNER_EMAIL);

        jdbc.update("""
                DELETE FROM users
                WHERE email IN (?, ?)
                """, OWNER_EMAIL, RENTER_EMAIL);
    }

    private int countDeadlineReminders() {

        return jdbc.queryForObject("""
            SELECT COUNT(*)
            FROM notifications n
            JOIN users u ON u.id = n.user_id
            WHERE u.email = ?
            AND n.type = 'LOAN_DEADLINE_APPROACHING'
            """, Integer.class, RENTER_EMAIL);
    }

    @Test
    void shouldProcessApproachingDeadlinesWithoutDuplicates()
            throws Exception {

        createLoan("Batch Book 5", 2, false);
        createLoan("Batch Book 6", 1, false);
        createLoan("Batch Book 7", 1, true);
        createLoan("Batch Book 8", 4, false);

        assertThat(countDeadlineReminders()).isZero();

        var firstRun = batchService.runJob();

        assertThat(firstRun.get("status"))
                .isEqualTo("COMPLETED");

        assertThat(firstRun.get("readCount"))
                .isEqualTo(4L);

        assertThat(firstRun.get("writeCount"))
                .isEqualTo(4L);

        assertThat(countReminders()).isEqualTo(2);

        assertThat(countDeadlineReminders()).isEqualTo(2);

        var secondRun = batchService.runJob();

        assertThat(secondRun.get("status"))
                .isEqualTo("COMPLETED");

        assertThat(secondRun.get("readCount"))
                .isEqualTo(0L);

        assertThat(secondRun.get("writeCount"))
                .isEqualTo(0L);

        assertThat(countReminders()).isEqualTo(2);

        assertThat(countDeadlineReminders()).isEqualTo(2);
    }
}