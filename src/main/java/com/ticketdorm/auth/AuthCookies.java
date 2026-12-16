package com.ticketdorm.auth;

import java.time.Duration;

import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import com.ticketdorm.config.AppProperties;

import jakarta.servlet.http.HttpServletResponse;

/** The session lives in an HttpOnly cookie so scripts can never read the token. */
@Component
public class AuthCookies {

    public static final String NAME = "td_session";

    private final boolean secure;

    public AuthCookies(AppProperties props) {
        this.secure = props.cookie() != null && props.cookie().secure();
    }

    public void write(HttpServletResponse response, String token, Duration ttl) {
        response.addHeader(HttpHeaders.SET_COOKIE, build(token, ttl).toString());
    }

    public void clear(HttpServletResponse response) {
        response.addHeader(HttpHeaders.SET_COOKIE, build("", Duration.ZERO).toString());
    }

    private ResponseCookie build(String value, Duration maxAge) {
        return ResponseCookie.from(NAME, value)
                .httpOnly(true)
                .secure(secure)
                .sameSite("Lax")
                .path("/")
                .maxAge(maxAge)
                .build();
    }
}
