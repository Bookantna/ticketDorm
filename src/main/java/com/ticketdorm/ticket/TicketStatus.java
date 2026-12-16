package com.ticketdorm.ticket;

public enum TicketStatus {
    OPEN, IN_PROGRESS, RESOLVED, CANCELLED;

    public boolean isActive() {
        return this == OPEN || this == IN_PROGRESS;
    }
}
