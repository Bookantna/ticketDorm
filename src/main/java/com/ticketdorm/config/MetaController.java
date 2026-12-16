package com.ticketdorm.config;

import java.util.List;
import java.util.Map;

import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api")
@Tag(name = "Meta")
public class MetaController {

    private final AppProperties props;

    public MetaController(AppProperties props) {
        this.props = props;
    }

    public record DemoAccount(String username, String password, String role, String name, String blurb) {
    }

    public record Meta(String name, boolean demo, List<DemoAccount> demoAccounts) {
    }

    @GetMapping("/meta")
    @Operation(summary = "Public information about this deployment")
    public Meta meta() {
        boolean demo = props.seed() != null && props.seed().demo();
        return new Meta("TicketDorm", demo, demo ? DemoData.ACCOUNTS : List.of());
    }

    @GetMapping("/csrf")
    @Operation(summary = "Issue the XSRF-TOKEN cookie used by browser clients")
    public Map<String, String> csrf(CsrfToken token) {
        token.getToken(); // touching the deferred token makes Spring write the cookie
        return Map.of("headerName", token.getHeaderName());
    }
}
