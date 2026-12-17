package com.example.javaspringangular.qa;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * QA Harness Proxy — test-only application that serves the Angular build
 * and provides a test controller to simulate API states.
 *
 * NOT production code. This application is used exclusively for browser-state
 * QA testing (F-002).
 */
@SpringBootApplication
public class QAProxyApplication {

    public static void main(String[] args) {
        SpringApplication.run(QAProxyApplication.class, args);
    }
}
