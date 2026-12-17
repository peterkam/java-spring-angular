package com.example.javaspringangular.qa;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.web.client.RestClient;

/**
 * QA Harness Proxy — test-only application that forwards to the production JAR
 * and intercepts the production API for state simulation.
 *
 * NOT production code. This application is used exclusively for browser-state
 * QA testing (F-002).
 *
 * Architecture:
 *   - Production JAR runs on port 9091, serving its own static assets
 *   - QA proxy runs on port 9090, forwarding non-API requests to the production JAR
 *   - Intercepts /api/v1/greetings and replaces the response based on test state
 *   - Adds configurable loading delay for loading→rows observation
 */
@SpringBootApplication
public class QAProxyApplication {

    public static void main(String[] args) {
        SpringApplication.run(QAProxyApplication.class, args);
    }

    @Bean
    public RestClient restClient() {
        return RestClient.create();
    }
}
