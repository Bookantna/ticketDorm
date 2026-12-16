package com.ticketdorm.ticket;

import java.util.List;

/**
 * Query options for the ticket list.
 *
 * @param assignee {@code me}, {@code unassigned} or a numeric user id
 * @param sort     {@code newest} (default), {@code oldest}, {@code updated} or {@code priority}
 */
public record TicketFilter(List<TicketStatus> status, List<Priority> priority, List<Category> category, Long roomId,
        String assignee, Boolean mine, String q, String sort) {
}
