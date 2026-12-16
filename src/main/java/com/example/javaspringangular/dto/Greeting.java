package com.example.javaspringangular.dto;

import java.time.Instant;

public record Greeting(long id, String message, String language, Instant createdAt) {
}
