package com.ticketdorm.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Map;

import jakarta.servlet.http.Cookie;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;

import com.ticketdorm.auth.AuthCookies;
import com.ticketdorm.config.DemoData;

@DisplayName("Auth API")
class AuthApiTest extends ApiTestSupport {

    private MockHttpServletResponse login(String username, String password) throws Exception {
        return mvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("username", username, "password", password))))
                .andReturn().getResponse();
    }

    @Test
    void login_returnsProfileToken_andHttpOnlySessionCookie() throws Exception {
        mvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"MAYA\",\"password\":\"dorm1234\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.username").value("maya"))
                .andExpect(jsonPath("$.user.role").value("RESIDENT"))
                .andExpect(jsonPath("$.user.rooms[0].number").value("204"))
                .andExpect(jsonPath("$.token").isString())
                .andExpect(jsonPath("$.user.passwordHash").doesNotExist())
                .andExpect(cookie().httpOnly(AuthCookies.NAME, true))
                .andExpect(cookie().sameSite(AuthCookies.NAME, "Lax"))
                .andExpect(cookie().path(AuthCookies.NAME, "/"));
    }

    @Test
    void login_withWrongPassword_isRejectedWithoutRevealingWhichPartWasWrong() throws Exception {
        MockHttpServletResponse wrongPassword = login("maya", "nope-nope");
        MockHttpServletResponse unknownUser = login("nobody-here", "nope-nope");
        assertThat(wrongPassword.getStatus()).isEqualTo(401);
        assertThat(unknownUser.getStatus()).isEqualTo(401);
        assertThat(json.readTree(wrongPassword.getContentAsString()).get("detail").asString())
                .isEqualTo(json.readTree(unknownUser.getContentAsString()).get("detail").asString());
        assertThat(json.readTree(wrongPassword.getContentAsString()).get("code").asString()).isEqualTo("bad_credentials");
    }

    @Test
    void login_isThrottledAfterRepeatedFailures() throws Exception {
        String username = unique("ghost");
        for (int i = 0; i < 8; i++) {
            assertThat(login(username, "wrong-" + i).getStatus()).isEqualTo(401);
        }
        MockHttpServletResponse blocked = login(username, "wrong-again");
        assertThat(blocked.getStatus()).isEqualTo(429);
        assertThat(blocked.getContentAsString()).contains("too_many_attempts");
    }

    @Test
    void login_validatesInput() throws Exception {
        mvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("validation_failed"))
                .andExpect(jsonPath("$.errors.username").exists())
                .andExpect(jsonPath("$.errors.password").exists());
    }

    @Test
    void register_withInviteCode_createsResidentInThatRoom_andSignsThemIn() throws Exception {
        String username = unique("res");
        Map<String, Object> req = Map.of("username", username, "email", username + "@example.com",
                "displayName", "New Resident", "password", "longenough", "inviteCode", "demo-0101");
        mvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("RESIDENT"))
                .andExpect(jsonPath("$.user.rooms[0].number").value("101"))
                .andExpect(cookie().exists(AuthCookies.NAME));

        assertThat(login(username, "longenough").getStatus()).isEqualTo(200);
    }

    @Test
    void register_rejectsBadInviteCode_duplicateUsername_andWeakInput() throws Exception {
        Map<String, Object> badCode = Map.of("username", unique("res"), "email", unique("e") + "@example.com",
                "displayName", "X", "password", "longenough", "inviteCode", "NOPE-NOPE");
        mvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(badCode)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("invalid_invite_code"));

        Map<String, Object> taken = Map.of("username", "maya", "email", unique("e") + "@example.com",
                "displayName", "X", "password", "longenough", "inviteCode", "DEMO0101");
        mvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(taken)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("username_taken"));

        Map<String, Object> weak = Map.of("username", "a!", "email", "not-an-email", "displayName", "",
                "password", "short", "inviteCode", "");
        mvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(weak)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.username").exists())
                .andExpect(jsonPath("$.errors.email").exists())
                .andExpect(jsonPath("$.errors.password").exists())
                .andExpect(jsonPath("$.errors.inviteCode").exists());
    }

    @Test
    void me_requiresAuthentication() throws Exception {
        mvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("unauthenticated"));
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer not.a.jwt"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void sessionCookie_authenticatesReads_butWritesNeedTheCsrfToken() throws Exception {
        String cookieValue = login("leo", DemoData.PASSWORD).getCookie(AuthCookies.NAME).getValue();
        Cookie session = new Cookie(AuthCookies.NAME, cookieValue);

        mvc.perform(get("/api/auth/me").cookie(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("leo"));

        String comment = "{\"body\":\"cookie comment\"}";
        long ticket = createTicket(token("leo"), roomOf(token("leo")), unique("Cookie test "));
        mvc.perform(post("/api/tickets/{id}/comments", ticket).cookie(session)
                        .contentType(MediaType.APPLICATION_JSON).content(comment))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("csrf"));
        mvc.perform(post("/api/tickets/{id}/comments", ticket).cookie(session).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(comment))
                .andExpect(status().isCreated());
    }

    @Test
    void staleSessionCookie_doesNotBreakPublicEndpoints() throws Exception {
        Cookie stale = new Cookie(AuthCookies.NAME, "eyJhbGciOiJIUzI1NiJ9.e30.invalid");
        mvc.perform(get("/api/meta").cookie(stale)).andExpect(status().isOk());
        mvc.perform(post("/api/auth/login").cookie(stale).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"maya\",\"password\":\"dorm1234\"}"))
                .andExpect(status().isOk());
        mvc.perform(get("/api/auth/me").cookie(stale)).andExpect(status().isUnauthorized());
    }

    @Test
    void logout_expiresTheCookie() throws Exception {
        mvc.perform(post("/api/auth/logout").with(csrf()))
                .andExpect(status().isNoContent())
                .andExpect(cookie().maxAge(AuthCookies.NAME, 0));
    }

    @Test
    void profile_andPassword_canBeChanged() throws Exception {
        String username = unique("pw");
        Map<String, Object> req = Map.of("username", username, "email", username + "@example.com",
                "displayName", "Before", "password", "firstpass1", "inviteCode", "DEMO0102");
        String token = json.readTree(mvc.perform(post("/api/auth/register").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(req)))
                .andReturn().getResponse().getContentAsString()).get("token").asString();

        patchAs(token, "/api/auth/me", Map.of("displayName", "After", "email", username + "@new.example.com"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("After"));

        postAs(token, "/api/auth/password", Map.of("currentPassword", "wrong-one", "newPassword", "secondpass2"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("wrong_password"));
        postAs(token, "/api/auth/password", Map.of("currentPassword", "firstpass1", "newPassword", "secondpass2"))
                .andExpect(status().isNoContent());

        assertThat(login(username, "firstpass1").getStatus()).isEqualTo(401);
        assertThat(login(username, "secondpass2").getStatus()).isEqualTo(200);
    }

    @Test
    void meta_exposesDemoAccounts() throws Exception {
        mvc.perform(get("/api/meta"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.demo").value(true))
                .andExpect(jsonPath("$.demoAccounts.length()").value(3));
    }
}
