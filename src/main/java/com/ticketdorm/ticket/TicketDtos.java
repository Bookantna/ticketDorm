package com.ticketdorm.ticket;

import java.time.Instant;
import java.util.List;
import java.util.Set;

import com.ticketdorm.user.UserSummary;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public final class TicketDtos {

    private TicketDtos() {
    }

    public record RoomRef(Long id, String number) {
    }

    public record TicketSummary(Long id, String title, Category category, Priority priority, TicketStatus status,
            RoomRef room, UserSummary reporter, UserSummary assignee, long commentCount, Instant createdAt,
            Instant updatedAt, Instant resolvedAt) {

        public static TicketSummary of(Ticket t) {
            return new TicketSummary(t.getId(), t.getTitle(), t.getCategory(), t.getPriority(), t.getStatus(),
                    new RoomRef(t.getRoom().getId(), t.getRoom().getNumber()), UserSummary.of(t.getReporter()),
                    UserSummary.of(t.getAssignee()), t.getCommentCount(), t.getCreatedAt(), t.getUpdatedAt(),
                    t.getResolvedAt());
        }
    }

    public record Permissions(boolean canEdit, boolean canComment, boolean canAssign, boolean canClaim,
            boolean canDelete, Set<TicketStatus> transitions) {
    }

    public enum TimelineKind { COMMENT, EVENT }

    public record TimelineItem(String id, TimelineKind kind, UserSummary actor, Instant createdAt, String body,
            EventType eventType, String from, String to) {
    }

    public record TicketDetail(TicketSummary ticket, String description, List<TimelineItem> timeline,
            Permissions permissions) {
    }

    public record CreateTicketRequest(
            @NotBlank(message = "Give it a short title")
            @Size(min = 3, max = 120, message = "Titles are 3 to 120 characters") String title,
            @NotBlank(message = "Describe what's going on")
            @Size(max = 4000, message = "Keep the description under 4000 characters") String description,
            @NotNull(message = "Pick a category") Category category,
            @NotNull(message = "Pick a priority") Priority priority,
            @NotNull(message = "Pick a room") Long roomId) {
    }

    public record UpdateTicketRequest(
            @Size(min = 3, max = 120, message = "Titles are 3 to 120 characters") String title,
            @Size(min = 1, max = 4000, message = "Keep the description under 4000 characters") String description,
            Category category,
            Priority priority) {
    }

    public record StatusChangeRequest(
            @NotNull(message = "Pick a status") TicketStatus status,
            @Size(max = 2000, message = "Keep the note under 2000 characters") String note) {
    }

    public record AssignRequest(Long assigneeId) {
    }

    public record CommentRequest(
            @NotBlank(message = "Write something first")
            @Size(max = 2000, message = "Keep comments under 2000 characters") String body) {
    }
}
