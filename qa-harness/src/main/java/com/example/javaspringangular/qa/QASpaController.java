package com.example.javaspringangular.qa;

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
 * SPA fallback controller for the QA proxy.
 * Serves index.html for client-side routing.
 *
 * NOT production code — test-only proxy endpoint.
 */
@RestController
public class QASpaController {

    private static final String INDEX_HTML = "static/index.html";

    /** Serves index.html for the application root. */
    @GetMapping("/")
    public ResponseEntity<String> root() throws IOException {
        return serveIndexHtml();
    }

    /**
     * Handles single-segment paths without a file extension,
     * e.g. /demo, /about, /a.
     *
     * Paths with a file extension are served by the static resource handler.
     */
    @GetMapping("/{path:[^.]+}")
    public ResponseEntity<String> singleSegment(@PathVariable String path) throws IOException {
        return serveIndexHtml();
    }

    /**
     * Handles all remaining paths not matched by the API or static resources.
     * Excludes /api/** so REST endpoints return proper responses.
     */
    @GetMapping("/{first:[^.]+}/{rest:.*}")
    public ResponseEntity<String> multiSegment(
            @PathVariable String first,
            @PathVariable String rest) throws IOException, NoResourceFoundException {

        String fullPath = "/" + first + "/" + rest;

        // Exclude API paths — let Spring MVC return 404
        if (fullPath.startsWith("/api/")) {
            throw new NoResourceFoundException(HttpMethod.GET, fullPath, fullPath);
        }

        return serveIndexHtml();
    }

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
