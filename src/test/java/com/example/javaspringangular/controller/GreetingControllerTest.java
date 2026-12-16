package com.example.javaspringangular.controller;

import com.example.javaspringangular.dto.Greeting;
import com.example.javaspringangular.exception.GlobalExceptionHandler;
import com.example.javaspringangular.service.GreetingService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.test.web.servlet.setup.MockMvcBuilders.standaloneSetup;

/**
 * Controller tests with standalone MockMvc (Spring Boot 4.x approach).
 * Tests the full controller including exception handling.
 */
class GreetingControllerTest {

    private GreetingService greetingService;
    private GreetingController controller;
    private GlobalExceptionHandler exceptionHandler;

    @BeforeEach
    void setUp() {
        greetingService = mock(GreetingService.class);
        controller = new GreetingController(greetingService);
        exceptionHandler = new GlobalExceptionHandler();

        // Default mocks
        when(greetingService.findAll(null)).thenReturn(List.of(
                new Greeting(1, "Hello, Spring!", "en", Instant.parse("2026-01-01T12:00:00Z"))
        ));
        when(greetingService.findAll("en")).thenReturn(List.of(
                new Greeting(1, "Hello, Spring!", "en", Instant.parse("2026-01-01T12:00:00Z"))
        ));
        when(greetingService.findAll("xx")).thenReturn(List.of());
        when(greetingService.findById(1)).thenReturn(Optional.of(
                new Greeting(1, "Hello, Spring!", "en", Instant.parse("2026-01-01T12:00:00Z"))
        ));
        when(greetingService.findById(99)).thenReturn(Optional.empty());
    }

    private org.springframework.test.web.servlet.MockMvc createMvc() {
        return standaloneSetup(controller)
                .setControllerAdvice(exceptionHandler)
                .build();
    }

    @Test
    @DisplayName("GET /api/v1/greetings returns 200 with greeting list")
    void listGreetings_returns200() throws Exception {
        createMvc().perform(get("/api/v1/greetings"))
                .andExpect(status().isOk())
                .andExpect(content().contentType("application/json"))
                .andExpect(jsonPath("$[0].id").value(1))
                .andExpect(jsonPath("$[0].message").value("Hello, Spring!"))
                .andExpect(jsonPath("$[0].language").value("en"));
    }

    @Test
    @DisplayName("GET /api/v1/greetings?language=en returns filtered list")
    void listGreetings_withLanguageFilter_returnsFiltered() throws Exception {
        createMvc().perform(get("/api/v1/greetings").param("language", "en"))
                .andExpect(status().isOk())
                .andExpect(content().contentType("application/json"))
                .andExpect(jsonPath("$[0].id").value(1));
    }

    @Test
    @DisplayName("GET /api/v1/greetings returns empty list for unknown language")
    void listGreetings_unknownLanguage_returnsEmptyArray() throws Exception {
        createMvc().perform(get("/api/v1/greetings").param("language", "xx"))
                .andExpect(status().isOk())
                .andExpect(content().contentType("application/json"))
                .andExpect(content().json("[]"));
    }

    @Test
    @DisplayName("GET /api/v1/greetings/1 returns single greeting")
    void getGreetingById_returns200() throws Exception {
        createMvc().perform(get("/api/v1/greetings/1"))
                .andExpect(status().isOk())
                .andExpect(content().contentType("application/json"))
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.message").value("Hello, Spring!"))
                .andExpect(jsonPath("$.language").value("en"));
    }

    @Test
    @DisplayName("GET /api/v1/greetings/99 returns 404 with problem+json")
    void getGreetingById_notFound_returns404() throws Exception {
        createMvc().perform(get("/api/v1/greetings/99"))
                .andExpect(status().isNotFound())
                .andExpect(content().contentType("application/problem+json"))
                .andExpect(jsonPath("$.type").value("about:blank"))
                .andExpect(jsonPath("$.title").value("Not Found"))
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.detail").value("Greeting 99 not found"))
                .andExpect(jsonPath("$.instance").value("/api/v1/greetings/99"));
    }

    @Test
    @DisplayName("GET /api/v1/greetings/abc returns 400 with problem+json for non-numeric id")
    void getGreetingById_nonNumericId_returns400() throws Exception {
        createMvc().perform(get("/api/v1/greetings/abc"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentType("application/problem+json"))
                .andExpect(jsonPath("$.type").exists())
                .andExpect(jsonPath("$.title").exists())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    @DisplayName("POST /api/v1/greetings returns 405 Method Not Allowed")
    void postGreetings_returns405() throws Exception {
        createMvc().perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                .post("/api/v1/greetings"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(content().contentType("application/problem+json"))
                .andExpect(jsonPath("$.title").value("Method Not Allowed"));
    }

    @Test
    @DisplayName("PUT /api/v1/greetings/1 returns 405 Method Not Allowed")
    void putGreetingsById_returns405() throws Exception {
        createMvc().perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                .put("/api/v1/greetings/1"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(content().contentType("application/problem+json"))
                .andExpect(jsonPath("$.title").value("Method Not Allowed"));
    }
}
