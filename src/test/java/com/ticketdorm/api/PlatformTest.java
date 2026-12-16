package com.ticketdorm.api;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Platform: SPA routing, headers, health, docs")
class PlatformTest extends ApiTestSupport {

    @Test
    void clientRoutesFallBackToTheSpaShell() throws Exception {
        mvc.perform(get("/app/tickets/42"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("spa-shell")));
        mvc.perform(get("/"))
                .andExpect(status().isOk())
                .andExpect(forwardedUrl("/index.html"));
    }

    @Test
    void unknownApiRoutesAndMissingFilesAre404() throws Exception {
        mvc.perform(get("/api/does-not-exist").header("Authorization", "Bearer " + token("maya")))
                .andExpect(status().isNotFound());
        mvc.perform(get("/assets/missing-file.js")).andExpect(status().isNotFound());
    }

    @Test
    void securityHeadersAreSet() throws Exception {
        mvc.perform(get("/"))
                .andExpect(header().string("Content-Security-Policy", containsString("default-src 'self'")))
                .andExpect(header().string("X-Frame-Options", "DENY"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Referrer-Policy", "strict-origin-when-cross-origin"));
    }

    @Test
    void healthAndOpenApiArePublic() throws Exception {
        mvc.perform(get("/actuator/health")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("UP"));
        mvc.perform(get("/api/openapi"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.info.title").value("TicketDorm API"))
                .andExpect(jsonPath("$.paths['/api/tickets']").exists());
    }

    @Test
    void csrfEndpointAdvertisesTheHeaderName() throws Exception {
        // MockMvc swaps in a test token repository, so the cookie itself is covered by the e2e suite.
        mvc.perform(get("/api/csrf"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.headerName").isString());
    }
}
