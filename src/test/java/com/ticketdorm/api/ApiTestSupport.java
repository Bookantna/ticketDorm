package com.ticketdorm.api;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import java.util.Map;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.ticketdorm.config.DemoData;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Boots the whole application against an in-memory database seeded with the demo dorm, and talks to it over HTTP
 * semantics through MockMvc. Tests create their own data with unique names so they can run in any order.
 */
@SpringBootTest
@AutoConfigureMockMvc
public abstract class ApiTestSupport {


    @Autowired
    protected MockMvc mvc;

    @Autowired
    protected JsonMapper json;

    protected String token(String username) throws Exception {
        String body = mvc.perform(post("/api/auth/login").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("username", username, "password", DemoData.PASSWORD))))
                .andReturn().getResponse().getContentAsString();
        return json.readTree(body).get("token").asString();
    }

    protected ResultActions getAs(String token, String url, Object... vars) throws Exception {
        return mvc.perform(auth(get(url, vars), token));
    }

    protected ResultActions postAs(String token, String url, Object body, Object... vars) throws Exception {
        return mvc.perform(auth(post(url, vars), token).contentType(MediaType.APPLICATION_JSON)
                .content(body == null ? "{}" : json.writeValueAsString(body)));
    }

    protected ResultActions patchAs(String token, String url, Object body, Object... vars) throws Exception {
        return mvc.perform(auth(patch(url, vars), token).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(body)));
    }

    protected ResultActions deleteAs(String token, String url, Object... vars) throws Exception {
        return mvc.perform(auth(delete(url, vars), token));
    }

    protected JsonNode body(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString());
    }

    /** The first room the given user lives in, looked up through the API. */
    protected long roomOf(String token) throws Exception {
        return body(getAs(token, "/api/auth/me")).get("rooms").get(0).get("id").asLong();
    }

    protected long createTicket(String token, long roomId, String title) throws Exception {
        Map<String, Object> req = Map.of("title", title, "description", "Something is broken in the room.",
                "category", "PLUMBING", "priority", "NORMAL", "roomId", roomId);
        return body(postAs(token, "/api/tickets", req)).get("ticket").get("id").asLong();
    }

    protected static String unique(String prefix) {
        return prefix + UUID.randomUUID().toString().substring(0, 8);
    }

    private static MockHttpServletRequestBuilder auth(MockHttpServletRequestBuilder builder, String token) {
        return token == null ? builder : builder.header("Authorization", "Bearer " + token);
    }
}
