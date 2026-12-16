package com.ticketdorm.user;

import java.time.Clock;
import java.util.List;
import java.util.Locale;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.ticketdorm.common.ApiException;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

@RestController
@RequestMapping("/api/users")
@Tag(name = "People", description = "Residents, technicians and staff")
public class UserController {

    private final UserRepository users;
    private final CurrentUser currentUser;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;

    public UserController(UserRepository users, CurrentUser currentUser, PasswordEncoder passwordEncoder, Clock clock) {
        this.users = users;
        this.currentUser = currentUser;
        this.passwordEncoder = passwordEncoder;
        this.clock = clock;
    }

    public record PersonView(Long id, String username, String displayName, String email, Role role) {
        static PersonView of(User u) {
            return new PersonView(u.getId(), u.getUsername(), u.getDisplayName(), u.getEmail(), u.getRole());
        }
    }

    public record CreateTeammateRequest(
            @NotBlank(message = "Pick a username")
            @Size(min = 3, max = 32, message = "Usernames are 3 to 32 characters")
            @Pattern(regexp = "[A-Za-z0-9._-]+", message = "Use letters, digits, dots, dashes or underscores")
            String username,
            @NotBlank(message = "Enter an email") @Email(message = "That doesn't look like an email address")
            String email,
            @NotBlank(message = "Enter their name") @Size(max = 80) String displayName,
            @NotBlank(message = "Set a starting password")
            @Size(min = 8, max = 128, message = "Passwords need at least 8 characters") String password,
            @NotNull(message = "Pick a role") Role role) {
    }

    @GetMapping
    @Operation(summary = "List people (crew only). Filter by role, e.g. ?role=TECHNICIAN")
    @Transactional(readOnly = true)
    public List<PersonView> list(@RequestParam(required = false) Role role) {
        User me = currentUser.require();
        if (!me.isCrew()) {
            throw ApiException.forbidden("Only crew can browse people.");
        }
        List<User> result = role == null ? users.findAllByOrderByRoleAscDisplayNameAsc()
                : users.findByRoleOrderByDisplayNameAsc(role);
        return result.stream().map(PersonView::of).toList();
    }

    @PostMapping
    @Operation(summary = "Add a technician or staff member (staff only)")
    @Transactional
    public ResponseEntity<PersonView> create(@Valid @RequestBody CreateTeammateRequest req) {
        User me = currentUser.require();
        if (!me.is(Role.STAFF)) {
            throw ApiException.forbidden("Only staff can add teammates.");
        }
        if (req.role() == Role.RESIDENT) {
            throw ApiException.badRequest("use_invite_codes", "Residents sign up themselves with a room invite code.");
        }
        String email = req.email().trim().toLowerCase(Locale.ROOT);
        if (users.existsByUsernameIgnoreCase(req.username().trim())) {
            throw ApiException.conflict("username_taken", "That username is taken.");
        }
        if (users.existsByEmailIgnoreCase(email)) {
            throw ApiException.conflict("email_taken", "An account with that email already exists.");
        }
        User user = users.save(new User(req.username().trim(), email, req.displayName().trim(),
                passwordEncoder.encode(req.password()), req.role(), clock.instant()));
        return ResponseEntity.status(HttpStatus.CREATED).body(PersonView.of(user));
    }
}
