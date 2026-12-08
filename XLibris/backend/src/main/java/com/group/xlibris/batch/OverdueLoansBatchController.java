package com.group.xlibris.batch;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/batch")
public class OverdueLoansBatchController {

    private final OverdueLoansBatchService batchService;

    public OverdueLoansBatchController(
            OverdueLoansBatchService batchService
    ) {
        this.batchService = batchService;
    }

    @PostMapping("/overdue-loans")
    @PreAuthorize("hasRole('ADMIN')")
    public Map<String, Object> processOverdueLoans() throws Exception {
        return batchService.runJob();
    }
}