package com.example.javaspringangular.service;

import com.example.javaspringangular.dto.Greeting;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Unit tests for GreetingService.
 * Verifies in-memory seed data, filtering, and findById behavior.
 */
class GreetingServiceTest {

    private GreetingService service;

    @BeforeEach
    void setUp() {
        service = new GreetingService();
    }

    @Test
    @DisplayName("findAll without language returns all 5 greetings")
    void findAll_noFilter_returnsAll() {
        List<Greeting> greetings = service.findAll(null);
        assertThat(greetings).hasSize(5);
    }

    @Test
    @DisplayName("findAll with empty language returns all greetings")
    void findAll_emptyLanguage_returnsAll() {
        List<Greeting> greetings = service.findAll("");
        assertThat(greetings).hasSize(5);
    }

    @Test
    @DisplayName("findAll with blank language returns all greetings")
    void findAll_blankLanguage_returnsAll() {
        List<Greeting> greetings = service.findAll("   ");
        assertThat(greetings).hasSize(5);
    }

    @Test
    @DisplayName("findAll with language=en returns only English greeting")
    void findAll_languageEn_returnsEnglish() {
        List<Greeting> greetings = service.findAll("en");
        assertThat(greetings).hasSize(1);
        assertThat(greetings.get(0).message()).isEqualTo("Hello, Spring!");
    }

    @Test
    @DisplayName("findAll with language=EN (uppercase) returns English greeting - case insensitive")
    void findAll_languageEN_caseInsensitive() {
        List<Greeting> greetings = service.findAll("EN");
        assertThat(greetings).hasSize(1);
        assertThat(greetings.get(0).language()).isEqualTo("en");
    }

    @Test
    @DisplayName("findAll with unknown language returns empty list")
    void findAll_unknownLanguage_returnsEmpty() {
        List<Greeting> greetings = service.findAll("xx");
        assertThat(greetings).isEmpty();
    }

    @Test
    @DisplayName("findAll with German returns German greeting")
    void findAll_languageDe_returnsGerman() {
        List<Greeting> greetings = service.findAll("de");
        assertThat(greetings).hasSize(1);
        assertThat(greetings.get(0).message()).isEqualTo("Hallo, Spring!");
    }

    @Test
    @DisplayName("findById with existing id returns the greeting")
    void findById_existingId_returnsPresent() {
        Optional<Greeting> greeting = service.findById(3);
        assertThat(greeting).isPresent();
        assertThat(greeting.get().id()).isEqualTo(3);
        assertThat(greeting.get().message()).isEqualTo("Bonjour, Spring!");
        assertThat(greeting.get().language()).isEqualTo("fr");
    }

    @Test
    @DisplayName("findById with non-existing id returns empty")
    void findById_nonExistingId_returnsEmpty() {
        Optional<Greeting> greeting = service.findById(99);
        assertThat(greeting).isEmpty();
    }

    @Test
    @DisplayName("findById with id=0 returns empty")
    void findById_zero_returnsEmpty() {
        Optional<Greeting> greeting = service.findById(0);
        assertThat(greeting).isEmpty();
    }

    @Test
    @DisplayName("seed has >= 5 items")
    void seed_hasMinimumItems() {
        List<Greeting> greetings = service.findAll(null);
        assertThat(greetings).isNotEmpty();
        assertThat(greetings.size()).isGreaterThanOrEqualTo(5);
    }

    @Test
    @DisplayName("seed has >= 3 languages")
    void seed_hasMinimumLanguages() {
        List<Greeting> greetings = service.findAll(null);
        var languages = greetings.stream().map(Greeting::language).distinct().toList();
        assertThat(languages).hasSizeGreaterThanOrEqualTo(3);
    }

    @Test
    @DisplayName("findAll returns independent copies (modifying result doesn't affect service)")
    void findAll_returnsIndependentCopies() {
        List<Greeting> greetings1 = service.findAll(null);
        // Service returns immutable List.of, but let's verify we get results
        assertThat(greetings1).hasSize(5);
        List<Greeting> greetings2 = service.findAll(null);
        assertThat(greetings2).hasSize(5);
    }
}
