package com.example.javaspringangular.config;

import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

/**
 * SPA fallback controller: serves index.html for client-side routing.
 *
 * <ul>
 *   <li>GET / → index.html (root landing page)</li>
 *   <li>GET /demo → index.html (deep link to demo subpage)</li>
 *   <li>GET /nonexistent → index.html (generic catch-all)</li>
 *   <li>GET /a/b → index.html (nested route)</li>
 *   <li>GET /api/** → handled by REST controllers (404 problem+json if no match)</li>
 *   <li>GET /actuator/** → handled by Actuator endpoints</li>
 *   <li>GET /v3/** → handled by Springdoc endpoints</li>
 * </ul>
 *
 * Paths with a file extension (e.g. /assets/app.js) are served by the static
 * resource handler (classpath:/static/). Missing static files return 404.
 */
@RestController
public class SpaController {

    private static final String INDEX_HTML = "static/index.html";

    // ── Root ──────────────────────────────────────────────────────────────────

    /** Serves index.html for the application root. */
    @GetMapping("/")
    public ResponseEntity<String> root() throws IOException {
        return serveIndexHtml();
    }

    // ── Single-segment extensionless paths ────────────────────────────────────

    /**
     * Handles single-segment paths without a file extension,
     * e.g. {@code /demo}, {@code /about}, {@code /a}.
     *
     * Paths with a file extension (e.g. /app.js) are served by the static
     * resource handler (classpath:/static/); missing files return 404.
     */
    @GetMapping("/{path:[^.]+}")
    public ResponseEntity<String> singleSegment(
            @PathVariable String path) throws IOException {
        return serveIndexHtml();
    }

    // ── Multi-segment extensionless paths ─────────────────────────────────────

    /**
     * Handles all remaining paths not matched by the API, actuator, or
     * Springdoc handlers. Excludes {@code /api/**} so REST endpoints
     * return proper 404 problem+json responses.
     */
    @GetMapping("/{first:[^.]+}/{rest:.*}")
    public ResponseEntity<String> multiSegment(
            @PathVariable String first,
            @PathVariable String rest)
            throws IOException, NoResourceFoundException {

        String fullPath = "/" + first + "/" + rest;

        // Exclude API paths — let Spring MVC return 404 problem+json
        if (fullPath.startsWith("/api/")) {
            throw new NoResourceFoundException(HttpMethod.GET, fullPath, fullPath);
        }

        // Exclude Actuator paths
        if (fullPath.startsWith("/actuator/")) {
            throw new NoResourceFoundException(HttpMethod.GET, fullPath, fullPath);
        }

        // Exclude Springdoc (OpenAPI) paths — handled by Springdoc
        if (fullPath.startsWith("/v3/")) {
            throw new NoResourceFoundException(HttpMethod.GET, fullPath, fullPath);
        }

        return serveIndexHtml();
    }

    // ── Private helper ────────────────────────────────────────────────────────

    private ResponseEntity<String> serveIndexHtml() throws IOException {
        ClassPathResource resource = new ClassPathResource(INDEX_HTML);
        try (var is = resource.getInputStream()) {
            String content = new String(is.readAllBytes(), StandardCharsets.UTF_8);
            return ResponseEntity.ok()
                    .contentType(MediaType.TEXT_HTML)
                    .body(content);
        }
    }
}
