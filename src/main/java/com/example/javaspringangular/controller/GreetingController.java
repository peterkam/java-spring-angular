package com.example.javaspringangular.controller;

import com.example.javaspringangular.dto.Greeting;
import com.example.javaspringangular.service.GreetingService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.NoSuchElementException;

@RestController
@RequestMapping("/api/v1/greetings")
public class GreetingController {

    private final GreetingService greetingService;

    public GreetingController(GreetingService greetingService) {
        this.greetingService = greetingService;
    }

    @GetMapping
    public ResponseEntity<List<Greeting>> listGreetings(@RequestParam(required = false) String language) {
        List<Greeting> greetings = greetingService.findAll(language);
        return ResponseEntity.ok(greetings);
    }

    @GetMapping("/{id}")
    public ResponseEntity<Greeting> getGreetingById(@PathVariable long id) {
        Greeting greeting = greetingService.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Greeting " + id + " not found"));
        return ResponseEntity.ok(greeting);
    }
}
