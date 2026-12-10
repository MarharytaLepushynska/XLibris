package com.group.xlibris.security.config;

import com.group.xlibris.security.BlockedAccountFilter;
import com.group.xlibris.user.UserService;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.web.access.ExceptionTranslationFilter;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import tools.jackson.databind.ObjectMapper;
import com.group.xlibris.security.error.ProblemDetailAccessDeniedHandler;
import com.group.xlibris.security.error.ProblemDetailAuthenticationEntryPoint;
import com.group.xlibris.security.jwt.JwtAuthenticationFilter;
import com.group.xlibris.security.jwt.JwtLoginFilter;
import com.group.xlibris.security.jwt.JwtService;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration(proxyBeanMethods = false)
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfiguration {

    @Bean
    @Order(1)
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            AuthenticationManager authenticationManager,
            JwtService jwtService,
            ObjectMapper objectMapper,
            JwtAuthenticationFilter jwtAuthenticationFilter,
            AuthenticationEntryPoint authEntryPoint,
            ProblemDetailAuthenticationEntryPoint authenticationEntryPoint,
            ProblemDetailAccessDeniedHandler accessDeniedHandler,
            UserService userService) {

        JwtLoginFilter jwtLoginFilter = new JwtLoginFilter(
                authenticationManager,
                jwtService,
                objectMapper,
                authEntryPoint
        );

        var paths = PathPatternRequestMatcher.withDefaults();
        var blockedAccountFilter = new BlockedAccountFilter(userService,
                new OrRequestMatcher(
                        paths.matcher(HttpMethod.GET, "/api/v1/books"),
                        paths.matcher(HttpMethod.GET, "/api/users/me/status")
                )
        );

        return http
                .securityMatcher("/api/**")
                .csrf(AbstractHttpConfigurer::disable)
                .cors(Customizer.withDefaults())
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint(authenticationEntryPoint)
                        .accessDeniedHandler(accessDeniedHandler))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.POST, "/api/users").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/login").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/ai/book-recognition")
                        .hasRole("USER")

                        .requestMatchers(HttpMethod.POST, "/api/v1/books")
                        .hasRole("USER")
                        .requestMatchers(HttpMethod.PUT, "/api/v1/books/*")
                        .hasRole("USER")
                        .requestMatchers(HttpMethod.DELETE, "/api/v1/books/*")
                        .hasRole("USER")

                        .requestMatchers(HttpMethod.POST,
                                "/api/v1/authors",
                                "/api/v1/genres")
                        .hasRole("USER")
                        .requestMatchers(HttpMethod.PUT,
                                "/api/v1/authors/*",
                                "/api/v1/genres/*")
                        .hasRole("USER")
                        .requestMatchers(HttpMethod.DELETE,
                                "/api/v1/authors/*",
                                "/api/v1/genres/*")
                        .hasRole("USER")

                        .requestMatchers("/api/users/*/admin")
                        .hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/users")
                        .hasAnyRole("MODERATOR", "ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/users/*")
                        .hasRole("ADMIN")

                        .requestMatchers(HttpMethod.POST, "/api/loans/*/reports")
                        .hasRole("USER")
                        .requestMatchers(HttpMethod.PATCH, "/api/reports/*")
                        .hasRole("USER")
                        .requestMatchers(HttpMethod.GET, "/api/reports/mine")
                        .hasRole("USER")
                        .requestMatchers(HttpMethod.GET,
                                "/api/reports",
                                "/api/reports/*",
                                "/api/loans/*/reports")
                        .hasAnyRole("MODERATOR", "ADMIN")
                        .requestMatchers(HttpMethod.PATCH,
                                "/api/reports/*/review",
                                "/api/reports/*/resolution")
                        .hasRole("MODERATOR")
                        .requestMatchers(HttpMethod.DELETE, "/api/reports/*")
                        .hasRole("ADMIN")


                        .requestMatchers(HttpMethod.PATCH, "/api/users/*/status")
                        .hasAnyRole("ADMIN", "MODERATOR")

                        .requestMatchers(HttpMethod.GET, "/api/users", "/api/users/moderation")
                        .hasAnyRole("MODERATOR", "ADMIN")

                        .requestMatchers(HttpMethod.GET, "/api/book-requests/mine")
                        .hasRole("USER")
                        .requestMatchers(HttpMethod.PATCH, "/api/book-requests/*")
                        .hasRole("USER")
                        .requestMatchers(HttpMethod.POST, "/api/book-requests/*")
                        .hasRole("USER")

                        .requestMatchers(HttpMethod.GET, "/api/loans/mine")
                        .hasRole("USER")
                        .requestMatchers(HttpMethod.PATCH, "/api/loans/*/return")
                        .hasRole("USER")
                        .requestMatchers(HttpMethod.GET, "/api/loans", "/api/loans/overdue")
                        .hasAnyRole("MODERATOR", "ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/loans")
                        .hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/loans/*")
                        .hasRole("ADMIN")

                        .anyRequest().authenticated())

                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterAt(jwtLoginFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterAfter(blockedAccountFilter, ExceptionTranslationFilter.class)
                .build();
    }

    @Bean
    public FilterRegistrationBean<JwtAuthenticationFilter> jwtAuthenticationFilterRegistration(JwtAuthenticationFilter filter) {
        var registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration authenticationConfiguration) {
        return authenticationConfiguration.getAuthenticationManager();
    }
}