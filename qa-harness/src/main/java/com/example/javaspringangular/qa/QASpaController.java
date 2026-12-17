package com.example.javaspringangular.qa;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Set;

/** Test-only transparent forwarding filter. No copied production assets. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class QASpaController extends OncePerRequestFilter {
    private static final Set<String> HOP_HEADERS = Set.of("connection", "keep-alive", "transfer-encoding",
            "content-length", "content-encoding", "host");
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private final String origin;

    public QASpaController(@Value("${qa.production.api-url:http://localhost:9091}") String origin) {
        this.origin = origin;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = request.getRequestURI();
        if (path.startsWith("/qa/") || path.equals("/api/v1/greetings")) {
            chain.doFilter(request, response);
            return;
        }
        try {
            String target = origin + path + (request.getQueryString() == null ? "" : "?" + request.getQueryString());
            HttpRequest upstreamRequest = HttpRequest.newBuilder(URI.create(target)).timeout(Duration.ofSeconds(15))
                    .method(request.getMethod(), HttpRequest.BodyPublishers.noBody()).build();
            HttpResponse<byte[]> upstream = client.send(upstreamRequest, HttpResponse.BodyHandlers.ofByteArray());
            response.setStatus(upstream.statusCode());
            upstream.headers().map().forEach((name, values) -> {
                if (!HOP_HEADERS.contains(name.toLowerCase())) values.forEach(value -> response.addHeader(name, value));
            });
            response.getOutputStream().write(upstream.body());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            response.sendError(502, "Production JAR forwarding interrupted");
        } catch (Exception e) {
            response.sendError(502, "Production JAR unavailable: " + e.getMessage());
        }
    }
}
