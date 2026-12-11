package com.group.xlibris.batch;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.batch.core.job.Job;
import org.springframework.batch.core.job.JobExecution;
import org.springframework.batch.core.job.parameters.JobParametersBuilder;
import org.springframework.batch.core.launch.JobOperator;
import org.springframework.batch.core.step.StepExecution;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@Service
public class OverdueLoansBatchService {

    private static final Logger log =
            LoggerFactory.getLogger(OverdueLoansBatchService.class);

    private final JobOperator jobOperator;
    private final Job overdueLoansJob;

    public OverdueLoansBatchService(
            JobOperator jobOperator,
            @Qualifier("overdueLoansJob") Job overdueLoansJob
    ) {
        this.jobOperator = jobOperator;
        this.overdueLoansJob = overdueLoansJob;
    }

    public synchronized Map<String, Object> runJob() throws Exception {

        var parameters = new JobParametersBuilder()
                .addString("runId", UUID.randomUUID().toString())
                .addString("cutoff",
                        LocalDateTime.now(ZoneOffset.UTC).toString())
                .toJobParameters();

        JobExecution execution =
                jobOperator.start(overdueLoansJob, parameters);

        long readCount = execution.getStepExecutions()
                .stream()
                .mapToLong(StepExecution::getReadCount)
                .sum();

        long writeCount = execution.getStepExecutions()
                .stream()
                .mapToLong(StepExecution::getWriteCount)
                .sum();

        Map<String, Object> result = new LinkedHashMap<>();

        result.put("executionId", execution.getId());
        result.put("status", execution.getStatus().name());
        result.put("readCount", readCount);
        result.put("writeCount", writeCount);

        log.info("Overdue loans batch result: {}", result);

        return result;
    }

    @Scheduled(
            cron = "${xlibris.batch.overdue-loans.cron}",
            zone = "Europe/Kyiv"
    )
    public void runScheduledJob() {
        try {
            runJob();
        } catch (Exception e) {
            log.error("Overdue loans batch failed", e);
        }
    }
}