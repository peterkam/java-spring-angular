package com.example.javaspringangular.qa;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Test controller that simulates different API states for QA harness testing.
 *
 * Supported states via /qa/state:
 *   - "normal"     : returns real greeting data
 *   - "empty"      : returns empty array (simulates unknown language filter)
 *   - "error-503"  : returns 503 Service Unavailable
 *   - "error-500"  : returns 500 Internal Server Error
 *
 * The /api/v1/greetings endpoint responds based on the current state.
 */
@RestController
@RequestMapping("/qa")
public class QAStateController {

    // ── State ────────────────────────────────────────────────────────────────

    // package-private for QAStateController and QAApiController
    volatile String currentState = "normal";

    /**
     * Get the current simulated state.
     */
    @GetMapping("/state")
    public ResponseEntity<Map<String, String>> getState() {
        return ResponseEntity.ok(Map.of("state", currentState));
    }

    /**
     * Set the simulated state.
     *
     * @param request body with "state" field: "normal", "empty", "error-503", "error-500"
     */
    @PostMapping("/state")
    public ResponseEntity<Map<String, String>> setState(@RequestBody Map<String, String> request) {
        String newState = request.get("state");
        if (newState == null || !List.of("normal", "empty", "error-503", "error-500").contains(newState)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid state. Use: normal, empty, error-503, error-500"));
        }
        this.currentState = newState;
        return ResponseEntity.ok(Map.of("state", newState));
    }

    // ── Seed data ────────────────────────────────────────────────────────────

    // package-private for QAApiController to read seed data
    static final List<GreetingSeed> SEED_DATA = List.of(
            new GreetingSeed(1, "Hello, Spring!", "en", Instant.parse("2026-01-01T12:00:00Z")),
            new GreetingSeed(2, "Hola, Spring!", "es", Instant.parse("2026-01-01T12:00:00Z")),
            new GreetingSeed(3, "Bonjour, Spring!", "fr", Instant.parse("2026-01-01T12:00:00Z")),
            new GreetingSeed(4, "Hallo, Spring!", "de", Instant.parse("2026-01-01T12:00:00Z")),
            new GreetingSeed(5, "Ciao, Spring!", "it", Instant.parse("2026-01-01T12:00:00Z"))
    );

    // ── Internal record ──────────────────────────────────────────────────────

    // package-private for QAApiController
    record GreetingSeed(long id, String message, String language, Instant createdAt) {}

    // ── Public greeting record ───────────────────────────────────────────────

    public record Greeting(long id, String message, String language, Instant createdAt) {}
}
