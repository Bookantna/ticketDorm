package com.ticketdorm.room;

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
import org.springframework.web.bind.annotation.RestController;

import com.ticketdorm.room.RoomDtos.CreateRoomRequest;
import com.ticketdorm.room.RoomDtos.JoinRoomRequest;
import com.ticketdorm.room.RoomDtos.RoomView;
import com.ticketdorm.room.RoomDtos.UpdateRoomRequest;
import com.ticketdorm.user.CurrentUser;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/rooms")
@Tag(name = "Rooms", description = "Rooms, invite codes and memberships")
public class RoomController {

    private final RoomService service;
    private final CurrentUser currentUser;

    public RoomController(RoomService service, CurrentUser currentUser) {
        this.service = service;
        this.currentUser = currentUser;
    }

    @GetMapping
    @Operation(summary = "Rooms you live in (residents) or every room (crew)")
    public List<RoomView> list() {
        return service.list(currentUser.require());
    }

    @GetMapping("/{id}")
    @Operation(summary = "Room details including members")
    public RoomView get(@PathVariable Long id) {
        return service.get(currentUser.require(), id);
    }

    @PostMapping
    @Operation(summary = "Create a room (staff)")
    public ResponseEntity<RoomView> create(@Valid @RequestBody CreateRoomRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(currentUser.require(), request));
    }

    @PatchMapping("/{id}")
    @Operation(summary = "Update floor and description (staff)")
    public RoomView update(@PathVariable Long id, @Valid @RequestBody UpdateRoomRequest request) {
        return service.update(currentUser.require(), id, request);
    }

    @PostMapping("/{id}/invite-code")
    @Operation(summary = "Issue a fresh invite code, invalidating the old one (staff)")
    public RoomView rotateInviteCode(@PathVariable Long id) {
        return service.rotateInviteCode(currentUser.require(), id);
    }

    @PostMapping("/join")
    @Operation(summary = "Join a room with its invite code (residents)")
    public RoomView join(@Valid @RequestBody JoinRoomRequest request) {
        return service.join(currentUser.require(), request.inviteCode());
    }

    @DeleteMapping("/{id}/membership")
    @Operation(summary = "Leave a room")
    public ResponseEntity<Void> leave(@PathVariable Long id) {
        service.leave(currentUser.require(), id);
        return ResponseEntity.noContent().build();
    }
}
