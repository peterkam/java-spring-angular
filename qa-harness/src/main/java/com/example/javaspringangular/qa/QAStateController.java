package com.example.javaspringangular.qa;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

/**
 * Test controller that manages QA harness state.
 *
 * Supported states via /qa/state:
 *   - "normal"     : returns production API response (with optional loading delay)
 *   - "empty"      : returns empty array (simulates unknown language filter)
 *   - "error-503"  : returns 503 Service Unavailable
 *
 * Loading delay: set via /qa/state with "loadingDelayMs" field (e.g. 2000 for 2s delay).
 * This enables observing the loading→rows transition in the browser.
 *
 * NOT production code — test-only proxy endpoint.
 */
@RestController
@RequestMapping("/qa")
public class QAStateController {

    // ── State ────────────────────────────────────────────────────────────────

    /** Current simulated state: "normal", "empty", or "error-503". */
    volatile String currentState = "normal";

    /** Delay in milliseconds before returning a response (for loading state observation). */
    volatile long loadingDelayMs = 0;

    /**
     * Get the current simulated state and loading delay.
     */
    @GetMapping("/state")
    public ResponseEntity<Map<String, Object>> getState() {
        return ResponseEntity.ok(Map.of(
                "state", currentState,
                "loadingDelayMs", loadingDelayMs
        ));
    }

    /**
     * Set the simulated state and optional loading delay.
     *
     * @param request body with "state" field and optional "loadingDelayMs"
     */
    @PostMapping("/state")
    public ResponseEntity<Map<String, Object>> setState(@RequestBody Map<String, Object> request) {
        String newState = (String) request.get("state");
        if (newState == null || !List.of("normal", "empty", "error-503").contains(newState)) {
            return ResponseEntity.badRequest().body(Map.of("error",
                    "Invalid state. Use: normal, empty, error-503"));
        }
        this.currentState = newState;

        Object delayObj = request.get("loadingDelayMs");
        if (delayObj instanceof Number) {
            this.loadingDelayMs = ((Number) delayObj).longValue();
        }

        return ResponseEntity.ok(Map.of(
                "state", newState,
                "loadingDelayMs", this.loadingDelayMs
        ));
    }
}
