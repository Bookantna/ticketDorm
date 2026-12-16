package com.ticketdorm.auth;

import java.time.Clock;
import java.util.List;
import java.util.Locale;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.ticketdorm.auth.AuthDtos.Me;
import com.ticketdorm.auth.AuthDtos.RegisterRequest;
import com.ticketdorm.auth.AuthDtos.UpdateProfileRequest;
import com.ticketdorm.common.ApiException;
import com.ticketdorm.room.InviteCodes;
import com.ticketdorm.room.Membership;
import com.ticketdorm.room.MembershipRepository;
import com.ticketdorm.room.Room;
import com.ticketdorm.room.RoomRepository;
import com.ticketdorm.ticket.TicketDtos.RoomRef;
import com.ticketdorm.user.Role;
import com.ticketdorm.user.User;
import com.ticketdorm.user.UserRepository;

@Service
@Transactional
public class AuthService {

    private final UserRepository users;
    private final RoomRepository rooms;
    private final MembershipRepository memberships;
    private final PasswordEncoder passwordEncoder;
    private final LoginThrottle throttle;
    private final Clock clock;
    private final String dummyHash;

    public AuthService(UserRepository users, RoomRepository rooms, MembershipRepository memberships,
            PasswordEncoder passwordEncoder, LoginThrottle throttle, Clock clock) {
        this.users = users;
        this.rooms = rooms;
        this.memberships = memberships;
        this.passwordEncoder = passwordEncoder;
        this.throttle = throttle;
        this.clock = clock;
        this.dummyHash = passwordEncoder.encode("timing-equalizer");
    }

    @Transactional(readOnly = true)
    public User authenticate(String username, String password, String client) {
        throttle.check(username, client);
        User user = users.findByUsernameIgnoreCase(username.trim()).orElse(null);
        // Always run one hash comparison so response time doesn't reveal whether the user exists.
        boolean matches = passwordEncoder.matches(password, user == null ? dummyHash : user.getPasswordHash());
        if (user == null || !matches) {
            throttle.failed(username, client);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "bad_credentials",
                    "That username and password don't match.");
        }
        throttle.succeeded(username, client);
        return user;
    }

    public User register(RegisterRequest req) {
        Room room = rooms.findByInviteCode(InviteCodes.normalize(req.inviteCode()))
                .orElseThrow(() -> ApiException.badRequest("invalid_invite_code",
                        "That invite code doesn't match any room. Ask your dorm office for a fresh one."));
        String username = req.username().trim();
        String email = req.email().trim().toLowerCase(Locale.ROOT);
        if (users.existsByUsernameIgnoreCase(username)) {
            throw ApiException.conflict("username_taken", "That username is taken.");
        }
        if (users.existsByEmailIgnoreCase(email)) {
            throw ApiException.conflict("email_taken", "An account with that email already exists.");
        }
        User user = users.save(new User(username, email, req.displayName().trim(),
                passwordEncoder.encode(req.password()), Role.RESIDENT, clock.instant()));
        memberships.save(new Membership(user, room, clock.instant()));
        return user;
    }

    @Transactional(readOnly = true)
    public Me me(User user) {
        List<RoomRef> roomRefs = rooms.findByMember(user.getId()).stream()
                .map(r -> new RoomRef(r.getId(), r.getNumber()))
                .toList();
        return Me.of(user, roomRefs);
    }

    public Me updateProfile(User user, UpdateProfileRequest req) {
        String email = req.email().trim().toLowerCase(Locale.ROOT);
        if (!email.equalsIgnoreCase(user.getEmail()) && users.existsByEmailIgnoreCase(email)) {
            throw ApiException.conflict("email_taken", "An account with that email already exists.");
        }
        user.setDisplayName(req.displayName().trim());
        user.setEmail(email);
        users.save(user);
        return me(user);
    }

    public void changePassword(User user, String current, String next) {
        if (!passwordEncoder.matches(current, user.getPasswordHash())) {
            throw ApiException.badRequest("wrong_password", "Your current password isn't right.");
        }
        user.setPasswordHash(passwordEncoder.encode(next));
        users.save(user);
    }
}
