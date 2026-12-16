package com.ticketdorm.auth;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.ticketdorm.auth.AuthDtos.ChangePasswordRequest;
import com.ticketdorm.auth.AuthDtos.LoginRequest;
import com.ticketdorm.auth.AuthDtos.Me;
import com.ticketdorm.auth.AuthDtos.RegisterRequest;
import com.ticketdorm.auth.AuthDtos.SessionResponse;
import com.ticketdorm.auth.AuthDtos.UpdateProfileRequest;
import com.ticketdorm.auth.TokenService.IssuedToken;
import com.ticketdorm.user.CurrentUser;
import com.ticketdorm.user.User;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/auth")
@Tag(name = "Auth", description = "Sign up, sign in and manage your account")
public class AuthController {

    private final AuthService auth;
    private final TokenService tokens;
    private final AuthCookies cookies;
    private final CurrentUser currentUser;

    public AuthController(AuthService auth, TokenService tokens, AuthCookies cookies, CurrentUser currentUser) {
        this.auth = auth;
        this.tokens = tokens;
        this.cookies = cookies;
        this.currentUser = currentUser;
    }

    @PostMapping("/login")
    @Operation(summary = "Sign in. Sets an HttpOnly session cookie and also returns a bearer token for API clients.")
    public SessionResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest http,
            HttpServletResponse response) {
        User user = auth.authenticate(request.username(), request.password(), http.getRemoteAddr());
        return startSession(user, response);
    }

    @PostMapping("/register")
    @Operation(summary = "Create a resident account using a room invite code")
    public ResponseEntity<SessionResponse> register(@Valid @RequestBody RegisterRequest request,
            HttpServletResponse response) {
        User user = auth.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(startSession(user, response));
    }

    @PostMapping("/logout")
    @Operation(summary = "Sign out")
    public ResponseEntity<Void> logout(HttpServletResponse response) {
        cookies.clear(response);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    @Operation(summary = "Who am I?")
    public Me me() {
        return auth.me(currentUser.require());
    }

    @PatchMapping("/me")
    @Operation(summary = "Update your name and email")
    public Me updateProfile(@Valid @RequestBody UpdateProfileRequest request) {
        return auth.updateProfile(currentUser.require(), request);
    }

    @PostMapping("/password")
    @Operation(summary = "Change your password")
    public ResponseEntity<Void> changePassword(@Valid @RequestBody ChangePasswordRequest request) {
        auth.changePassword(currentUser.require(), request.currentPassword(), request.newPassword());
        return ResponseEntity.noContent().build();
    }

    private SessionResponse startSession(User user, HttpServletResponse response) {
        IssuedToken token = tokens.issue(user);
        cookies.write(response, token.value(), token.ttl());
        return new SessionResponse(auth.me(user), token.value(), token.expiresAt());
    }
}
