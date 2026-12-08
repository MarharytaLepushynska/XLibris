package com.group.xlibris.security.config;

import com.group.xlibris.security.BlockedAccountFilter;
import com.group.xlibris.user.AccountStatus;
import com.group.xlibris.user.UserService;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.ExceptionTranslationFilter;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;

@Configuration
public class WebSecurityConfiguration {
    private static final String BOOKS_PATH = "/books";

    @Bean
    @Order(2)
    public SecurityFilterChain webFilterChain(HttpSecurity http, UserService userService) throws Exception {
        var paths = PathPatternRequestMatcher.withDefaults();

        var blockedAccountFilter = new BlockedAccountFilter(
                userService,
                new OrRequestMatcher(
                        paths.matcher(HttpMethod.GET, BOOKS_PATH),
                        paths.matcher(HttpMethod.GET, "/css/**"),
                        paths.matcher(HttpMethod.GET, "/js/**"),
                        paths.matcher(HttpMethod.GET, "/images/**")
                )
        );

        return http
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(
                                "/login",
                                "/css/**",
                                "/js/**",
                                "/images/**",
                                "/error"
                        ).permitAll()
                        .requestMatchers("/user").hasRole("USER")
                        .requestMatchers("/moderator").hasRole("MODERATOR")
                        .requestMatchers("/admin").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET,  "/books/new").hasRole("USER")
                        .requestMatchers(HttpMethod.POST, BOOKS_PATH).hasRole("USER")
                        .requestMatchers(HttpMethod.POST, "/books/recognize")
                        .hasRole("USER")
                        .requestMatchers("/books/*/edit").hasRole("USER")
                        .anyRequest().authenticated())
                .formLogin(form -> form
                        .loginPage("/login")
                        .successHandler((request, response, authentication) -> {
                            if (userService.getAccountStatus(authentication.getName()).status() == AccountStatus.BLOCKED) {
                                response.sendRedirect(request.getContextPath() + BOOKS_PATH);
                                return;
                            }
                            var authorities = authentication.getAuthorities();

                            if (authorities.stream().anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"))) {
                                response.sendRedirect("/admin");
                            } else if (authorities.stream().anyMatch(a -> a.getAuthority().equals("ROLE_MODERATOR"))) {
                                response.sendRedirect("/moderator");
                            } else if (authorities.stream().anyMatch(a -> a.getAuthority().equals("ROLE_USER"))) {
                                response.sendRedirect("/user");
                            } else {
                                response.sendRedirect("/");
                            }
                        })
                )
                .logout(logout -> logout
                        .logoutSuccessUrl("/login?logout"))
                .addFilterAfter(blockedAccountFilter, ExceptionTranslationFilter.class)
                .build();
    }
}