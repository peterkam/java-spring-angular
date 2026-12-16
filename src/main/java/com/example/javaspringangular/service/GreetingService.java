package com.example.javaspringangular.service;

import com.example.javaspringangular.dto.Greeting;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

@Service
public class GreetingService {

    // Immutable seed data: ≥5 items, ≥3 languages
    private static final List<Greeting> SEED_DATA = List.of(
            new Greeting(1, "Hello, Spring!", "en", Instant.parse("2026-01-01T12:00:00Z")),
            new Greeting(2, "Hola, Spring!", "es", Instant.parse("2026-01-01T12:00:00Z")),
            new Greeting(3, "Bonjour, Spring!", "fr", Instant.parse("2026-01-01T12:00:00Z")),
            new Greeting(4, "Hallo, Spring!", "de", Instant.parse("2026-01-01T12:00:00Z")),
            new Greeting(5, "Ciao, Spring!", "it", Instant.parse("2026-01-01T12:00:00Z"))
    );

    /**
     * Returns all greetings, optionally filtered by language.
     * Filter is exact match, case-insensitive. Unknown language returns empty list.
     */
    public List<Greeting> findAll(String language) {
        if (language == null || language.isBlank()) {
            return new ArrayList<>(SEED_DATA);
        }
        String lower = language.toLowerCase();
        List<Greeting> result = new ArrayList<>();
        for (Greeting g : SEED_DATA) {
            if (g.language().equalsIgnoreCase(language)) {
                result.add(g);
            }
        }
        return result;
    }

    /**
     * Returns the greeting with the given ID, or empty if not found.
     */
    public Optional<Greeting> findById(long id) {
        return SEED_DATA.stream()
                .filter(g -> g.id() == id)
                .findFirst();
    }
}
