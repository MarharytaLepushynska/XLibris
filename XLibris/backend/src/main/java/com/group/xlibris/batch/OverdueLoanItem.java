package com.group.xlibris.batch;

public record OverdueLoanItem(
        byte[] loanId,
        byte[] reminderId,
        String dueDate
) {
    public record Reminder(
            byte[] loanId,
            byte[] id,
            String message
    ) {
    }
}