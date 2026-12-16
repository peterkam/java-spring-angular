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
}
