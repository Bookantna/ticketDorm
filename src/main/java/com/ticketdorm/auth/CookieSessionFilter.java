package com.ticketdorm.auth;

import java.io.IOException;

import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Authenticates browser requests from the HttpOnly session cookie. It runs after the CSRF filter, so unlike bearer
 * headers, cookie-authenticated writes always need a valid XSRF token. An invalid or expired cookie is ignored and the
 * request simply continues anonymously.
 */
public class CookieSessionFilter extends OncePerRequestFilter {

    private final JwtDecoder decoder;
    private final Converter<Jwt, ? extends AbstractAuthenticationToken> converter;

    public CookieSessionFilter(JwtDecoder decoder, Converter<Jwt, ? extends AbstractAuthenticationToken> converter) {
        this.decoder = decoder;
        this.converter = converter;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (SecurityContextHolder.getContext().getAuthentication() == null) {
            String token = read(request);
            if (token != null) {
                try {
                    AbstractAuthenticationToken auth = converter.convert(decoder.decode(token));
                    if (auth != null) {
                        SecurityContext context = SecurityContextHolder.createEmptyContext();
                        context.setAuthentication(auth);
                        SecurityContextHolder.setContext(context);
                    }
                } catch (JwtException ignored) {
                    // Stale or tampered cookie: carry on as an anonymous request.
                }
            }
        }
        chain.doFilter(request, response);
    }

    private static String read(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }
        for (Cookie c : cookies) {
            if (AuthCookies.NAME.equals(c.getName()) && c.getValue() != null && !c.getValue().isBlank()) {
                return c.getValue();
            }
        }
        return null;
    }
}
