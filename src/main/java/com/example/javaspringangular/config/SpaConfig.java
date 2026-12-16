package com.example.javaspringangular.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * SPA static resource configuration.
 *
 * Registers {@code /**} to serve files from {@code classpath:/static/}
 * (Angular build output). Controller-based fallback in {@link SpaController}
 * handles client-side routing for extensionless paths.
 */
@Configuration
public class SpaConfig implements WebMvcConfigurer {

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/**")
                .addResourceLocations("classpath:/static/");
    }
}
