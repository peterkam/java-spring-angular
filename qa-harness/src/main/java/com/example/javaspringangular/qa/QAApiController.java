package com.example.javaspringangular.qa;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;

import java.util.List;

/**
 * API endpoint that intercepts the production JAR API and conditionally
 * replaces the response based on the current QA state.
 *
 * NOT production code — test-only proxy endpoint.
 *
 * Architecture:
 *   - Fetches the real response from the production JAR via RestClient
 *   - In "empty" state: replaces with empty array
 *   - In "error-503" state: replaces with 503 ProblemDetail
 *   - In "normal" state: returns production response (with optional loading delay)
 *   - Always applies loading delay if configured via /qa/state
 */
@RestController
@RequestMapping("/api/v1")
public class QAApiController {

    private final QAStateController stateController;
    private final RestClient restClient;
    private final String productionApiUrl;

    public QAApiController(QAStateController stateController,
                           RestClient restClient,
                           @Value("${qa.production.api-url:http://localhost:9091}") String productionApiUrl) {
        this.stateController = stateController;
        this.restClient = restClient;
        this.productionApiUrl = productionApiUrl;
    }

    /**
     * GET /api/v1/greetings
     * Intercepts the production JAR response and conditionally replaces it.
     *
     * @param language optional language filter (passed through to production JAR)
     */
    @GetMapping("/greetings")
    public ResponseEntity<?> listGreetings(@RequestParam(required = false) String language) {
        // Apply loading delay if configured
        applyLoadingDelay();

        String state = stateController.currentState;

        return switch (state) {
            case "empty" -> {
                // Return empty array to simulate unknown language filter
                yield ResponseEntity.ok(List.of());
            }
            case "error-503" -> {
                // Return 503 Service Unavailable with ProblemDetail
                var problem = org.springframework.http.ProblemDetail
                        .forStatusAndDetail(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE,
                                "The greeting service is temporarily unavailable");
                problem.setType(java.net.URI.create("about:blank"));
                problem.setTitle("Service Unavailable");
                yield ResponseEntity.status(503).body(problem);
            }
            default -> {
                // Normal: forward production JAR response
                try {
                    String url = productionApiUrl + "/api/v1/greetings";
                    if (language != null && !language.isBlank()) {
                        url = url + "?language=" + java.net.URLEncoder.encode(language, java.nio.charset.StandardCharsets.UTF_8);
                    }
                    List<?> productionResponse = restClient.get()
                            .uri(url)
                            .retrieve()
                            .body(List.class);
                    yield ResponseEntity.ok(productionResponse);
                } catch (Exception e) {
                    yield ResponseEntity.status(502).body("Production API unavailable: " + e.getMessage());
                }
            }
        };
    }

    /**
     * Sleep for the configured loading delay (if any).
     */
    private void applyLoadingDelay() {
        long delay = stateController.loadingDelayMs;
        if (delay > 0) {
            try {
                Thread.sleep(delay);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }
    }
}
