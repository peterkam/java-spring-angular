package com.example.javaspringangular.qa;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.stream.Collectors;

/**
 * API endpoint that simulates different response states.
 * The response depends on the current state set via /qa/state.
 *
 * NOT production code — test-only proxy endpoint.
 */
@RestController
@RequestMapping("/api/v1")
public class QAApiController {

    private final QAStateController stateController;

    public QAApiController(QAStateController stateController) {
        this.stateController = stateController;
    }

    /**
     * GET /api/v1/greetings
     * Returns different responses based on the current QA state:
     *   - "normal"     : returns real greeting data (optionally filtered by language)
     *   - "empty"      : returns empty array
     *   - "error-503"  : returns 503 Service Unavailable with problem+json
     *   - "error-500"  : returns 500 Internal Server Error with problem+json
     */
    @GetMapping("/greetings")
    public ResponseEntity<?> listGreetings(@RequestParam(required = false) String language) {
        String state = stateController.currentState;

        return switch (state) {
            case "normal" -> {
                List<QAStateController.Greeting> greetings = QAStateController.SEED_DATA.stream()
                        .filter(g -> language == null || language.isBlank()
                                || g.language().equalsIgnoreCase(language))
                        .map(g -> new QAStateController.Greeting(g.id(), g.message(), g.language(), g.createdAt()))
                        .collect(Collectors.toList());
                yield ResponseEntity.ok(greetings);
            }
            case "empty" -> ResponseEntity.ok(List.of());
            case "error-503" -> {
                var problem = org.springframework.http.ProblemDetail
                        .forStatusAndDetail(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE,
                                "The greeting service is temporarily unavailable");
                problem.setType(java.net.URI.create("about:blank"));
                problem.setTitle("Service Unavailable");
                yield ResponseEntity.status(503).body(problem);
            }
            case "error-500" -> {
                var problem = org.springframework.http.ProblemDetail
                        .forStatusAndDetail(org.springframework.http.HttpStatus.INTERNAL_SERVER_ERROR,
                                "An unexpected error occurred");
                problem.setType(java.net.URI.create("about:blank"));
                problem.setTitle("Internal Server Error");
                yield ResponseEntity.status(500).body(problem);
            }
            default -> ResponseEntity.ok(List.of());
        };
    }
}
