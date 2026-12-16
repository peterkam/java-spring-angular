package com.example.javaspringangular.config;

import org.springframework.core.io.ClassPathResource;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.RequestMapping;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

/**
 * SPA fallback controller: serves index.html for any non-/api/** and non-/actuator/** path.
 * Handles deep-link /demo support.
 */
@Controller
@RequestMapping("/")
public class SpaController {

    @RequestMapping(value = {"/", "/demo"}, produces = "text/html")
    public ResponseEntity<String> spaFallback() throws IOException {
        ClassPathResource resource = new ClassPathResource("static/index.html");
        // Read via InputStream to work with both file system and jar-based resources
        try (var is = resource.getInputStream()) {
            String content = new String(is.readAllBytes(), StandardCharsets.UTF_8);
            return ResponseEntity.ok(content);
        }
    }
}
