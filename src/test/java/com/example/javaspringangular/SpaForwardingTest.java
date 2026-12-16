package com.example.javaspringangular;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Integration test for SPA fallback and static resource serving.
 * Uses @SpringBootTest + @AutoConfigureMockMvc (Spring Boot 4 webmvc-test starter).
 */
@SpringBootTest
@AutoConfigureMockMvc
class SpaForwardingTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    @DisplayName("GET / returns index.html (SPA root)")
    void rootPath_servesIndexHtml() throws Exception {
        mockMvc.perform(get("/"))
                .andExpect(status().isOk())
                .andExpect(content().string(org.hamcrest.Matchers.containsString("html")))
                .andExpect(content().contentType(MediaType.TEXT_HTML));
    }

    @Test
    @DisplayName("GET /demo returns index.html (SPA deep link)")
    void deepLink_servesIndexHtml() throws Exception {
        mockMvc.perform(get("/demo"))
                .andExpect(status().isOk())
                .andExpect(content().string(org.hamcrest.Matchers.containsString("html")))
                .andExpect(content().contentType(MediaType.TEXT_HTML));
    }

    @Test
    @DisplayName("GET /nonexistent returns index.html (generic catch-all)")
    void nonExistent_servesIndexHtml() throws Exception {
        mockMvc.perform(get("/nonexistent"))
                .andExpect(status().isOk())
                .andExpect(content().string(org.hamcrest.Matchers.containsString("html")))
                .andExpect(content().contentType(MediaType.TEXT_HTML));
    }

    @Test
    @DisplayName("GET /a/b returns index.html (nested route)")
    void nestedRoute_servesIndexHtml() throws Exception {
        mockMvc.perform(get("/a/b"))
                .andExpect(status().isOk())
                .andExpect(content().string(org.hamcrest.Matchers.containsString("html")))
                .andExpect(content().contentType(MediaType.TEXT_HTML));
    }

    @Test
    @DisplayName("GET /api/v1/greetings is served by controller, not static files")
    void apiPath_notShadowedByStatic() throws Exception {
        mockMvc.perform(get("/api/v1/greetings"))
                .andExpect(status().isOk())
                .andExpect(content().contentType("application/json"));
    }

    @Test
    @DisplayName("GET /api/v1/greetings/1 is served by controller, not static files")
    void apiByIdPath_notShadowedByStatic() throws Exception {
        mockMvc.perform(get("/api/v1/greetings/1"))
                .andExpect(status().isOk())
                .andExpect(content().contentType("application/json"))
                .andExpect(jsonPath("$.id").value(1));
    }

    @Test
    @DisplayName("GET /api/v1/nope returns 404 problem+json")
    void apiNope_returns404ProblemJson() throws Exception {
        mockMvc.perform(get("/api/v1/nope"))
                .andExpect(status().isNotFound())
                .andExpect(content().contentType("application/problem+json"));
    }

    @Test
    @DisplayName("GET /missing.js returns 404 (file with extension)")
    void missingStaticFile_returns404() throws Exception {
        mockMvc.perform(get("/missing.js"))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("GET /actuator/health returns 200")
    void actuatorHealth_returns200() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk());
    }

    // ── Fix 5: /v3/** excluded from SPA fallback ─────────────────────────────

    @Test
    @DisplayName("GET /v3/nope returns 404 problem+json (not SPA)")
    void v3Nope_returns404NotSspa() throws Exception {
        mockMvc.perform(get("/v3/nope"))
                .andExpect(status().isNotFound())
                .andExpect(content().contentType("application/problem+json"));
    }

    @Test
    @DisplayName("GET /v3/api-docs returns 200 (Springdoc endpoint)")
    void v3ApiDocs_servesSpringdoc() throws Exception {
        mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(content().contentType("application/json"));
    }

    // ── Fix 1: Angular index.html has <app-root> ─────────────────────────────

    @Test
    @DisplayName("GET / returns index.html with <app-root> (not placeholder)")
    void root_servesAngularIndex() throws Exception {
        mockMvc.perform(get("/"))
                .andExpect(status().isOk())
                .andExpect(content().string(org.hamcrest.Matchers.containsString("<app-root>")))
                .andExpect(content().string(org.hamcrest.Matchers.not(
                        org.hamcrest.Matchers.containsString("SPA placeholder"))));
    }

    // ── Fix 3: CSP headers present ───────────────────────────────────────────

    @Test
    @DisplayName("Response includes correct CSP headers")
    void response_includesCspHeaders() throws Exception {
        mockMvc.perform(get("/"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Security-Policy",
                        org.hamcrest.Matchers.allOf(
                                org.hamcrest.Matchers.containsString("default-src 'self'"),
                                org.hamcrest.Matchers.containsString("script-src 'self'"),
                                org.hamcrest.Matchers.containsString("style-src 'self' 'unsafe-inline'"))));
    }

    // ── Fix 7-R3: CSP script-src must not allow unsafe-inline ────────────────

    @Test
    @DisplayName("CSP script-src excludes 'unsafe-inline' (T-007-R3)")
    void csp_scriptSrc_noUnsafeInline() throws Exception {
        String csp = mockMvc.perform(get("/"))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getHeader("Content-Security-Policy");
        // script-src must NOT contain unsafe-inline
        // The CSP should be: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'
        // Verify script-src directive exists and has no unsafe-inline
        org.junit.jupiter.api.Assertions.assertTrue(
                csp.contains("script-src 'self';") && !csp.contains("script-src 'self' 'unsafe-inline'"),
                "script-src must not include 'unsafe-inline' — got: " + csp);
    }

    // ── Fix 4: Unsupported HTTP methods return 405 ───────────────────────────

    @Test
    @DisplayName("POST /api/v1/greetings returns 405 with Allow header")
    void postGreetings_returns405() throws Exception {
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                .post("/api/v1/greetings"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(content().contentType("application/problem+json"))
                .andExpect(jsonPath("$.title").value("Method Not Allowed"))
                .andExpect(header().string("Allow", org.hamcrest.Matchers.containsString("GET")));
    }

    @Test
    @DisplayName("PUT /api/v1/greetings/1 returns 405 with Allow header")
    void putGreetingsById_returns405() throws Exception {
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                .put("/api/v1/greetings/1"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(content().contentType("application/problem+json"))
                .andExpect(jsonPath("$.title").value("Method Not Allowed"))
                .andExpect(header().string("Allow", org.hamcrest.Matchers.containsString("GET")));
    }
}
