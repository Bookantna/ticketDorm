package com.ticketdorm.stats;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.ticketdorm.user.CurrentUser;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/stats")
@Tag(name = "Stats")
public class StatsController {

    private final StatsService stats;
    private final CurrentUser currentUser;

    public StatsController(StatsService stats, CurrentUser currentUser) {
        this.stats = stats;
        this.currentUser = currentUser;
    }

    @GetMapping("/overview")
    @Operation(summary = "Headline numbers and the last 14 days, scoped to what you can see")
    public StatsService.Overview overview() {
        return stats.overview(currentUser.require());
    }
}
