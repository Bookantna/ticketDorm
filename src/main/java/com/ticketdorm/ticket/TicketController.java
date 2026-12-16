package com.ticketdorm.ticket;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.ticketdorm.common.PageResponse;
import com.ticketdorm.ticket.TicketDtos.AssignRequest;
import com.ticketdorm.ticket.TicketDtos.CommentRequest;
import com.ticketdorm.ticket.TicketDtos.CreateTicketRequest;
import com.ticketdorm.ticket.TicketDtos.StatusChangeRequest;
import com.ticketdorm.ticket.TicketDtos.TicketDetail;
import com.ticketdorm.ticket.TicketDtos.TicketSummary;
import com.ticketdorm.ticket.TicketDtos.UpdateTicketRequest;
import com.ticketdorm.user.CurrentUser;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/tickets")
@Tag(name = "Tickets", description = "Report, triage and resolve maintenance issues")
public class TicketController {

    private final TicketService service;
    private final CurrentUser currentUser;

    public TicketController(TicketService service, CurrentUser currentUser) {
        this.service = service;
        this.currentUser = currentUser;
    }

    @GetMapping
    @Operation(summary = "List tickets visible to you, with filters and paging")
    public PageResponse<TicketSummary> list(
            @RequestParam(required = false) List<TicketStatus> status,
            @RequestParam(required = false) List<Priority> priority,
            @RequestParam(required = false) List<Category> category,
            @RequestParam(required = false) Long roomId,
            @RequestParam(required = false) String assignee,
            @RequestParam(required = false) Boolean mine,
            @RequestParam(required = false) String q,
            @RequestParam(required = false, defaultValue = "newest") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        TicketFilter filter = new TicketFilter(status, priority, category, roomId, assignee, mine, q, sort);
        return service.list(currentUser.require(), filter, page, size);
    }

    @PostMapping
    @Operation(summary = "Report a new issue")
    public ResponseEntity<TicketDetail> create(@Valid @RequestBody CreateTicketRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(currentUser.require(), request));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a ticket with its full timeline and what you're allowed to do")
    public TicketDetail get(@PathVariable Long id) {
        return service.get(currentUser.require(), id);
    }

    @PatchMapping("/{id}")
    @Operation(summary = "Edit title, description, category or priority")
    public TicketDetail update(@PathVariable Long id, @Valid @RequestBody UpdateTicketRequest request) {
        return service.update(currentUser.require(), id, request);
    }

    @PostMapping("/{id}/status")
    @Operation(summary = "Move the ticket through its workflow, optionally with a note")
    public TicketDetail changeStatus(@PathVariable Long id, @Valid @RequestBody StatusChangeRequest request) {
        return service.changeStatus(currentUser.require(), id, request.status(), request.note());
    }

    @PostMapping("/{id}/assignee")
    @Operation(summary = "Assign a technician (staff), claim or release (technician)")
    public TicketDetail assign(@PathVariable Long id, @RequestBody AssignRequest request) {
        return service.assign(currentUser.require(), id, request.assigneeId());
    }

    @PostMapping("/{id}/comments")
    @Operation(summary = "Add a comment")
    public ResponseEntity<TicketDetail> comment(@PathVariable Long id, @Valid @RequestBody CommentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.comment(currentUser.require(), id, request.body()));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete a ticket (staff only)")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(currentUser.require(), id);
        return ResponseEntity.noContent().build();
    }
}
