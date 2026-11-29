package com.group.xlibris.security.config;

import org.springframework.boot.actuate.endpoint.SanitizingFunction;
import org.springframework.boot.security.autoconfigure.actuate.web.servlet.EndpointRequest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.web.SecurityFilterChain;

import java.util.regex.Pattern;

@Configuration
public class ActuatorSecurityConfiguration {

    @Bean
    @Order(0)
    public SecurityFilterChain actuatorSecurityFilterChain(HttpSecurity http) throws Exception {
        return http
                .securityMatcher(EndpointRequest.toAnyEndpoint())
                .csrf(AbstractHttpConfigurer::disable)
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(EndpointRequest.to("health", "info")).permitAll()
                        .requestMatchers(EndpointRequest.toAnyEndpoint()).hasRole("ADMIN")
                )
                .httpBasic(Customizer.withDefaults())
                .build();
    }

    @Bean
    public SanitizingFunction sensitiveDataSanitizingFunction() {
        Pattern sensitivePattern = Pattern.compile(
                ".*(password|secret|key|token|credential).*",
                Pattern.CASE_INSENSITIVE
        );
        return data -> sensitivePattern.matcher(data.getKey()).matches()
                ? data.withValue("******")
                : data;
    }
}
