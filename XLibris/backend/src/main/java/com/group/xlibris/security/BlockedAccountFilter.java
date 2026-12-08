package com.group.xlibris.security;

import org.springframework.security.access.AccessDeniedException;
import com.group.xlibris.user.AccountStatus;
import com.group.xlibris.user.UserService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

public class BlockedAccountFilter extends OncePerRequestFilter {
    private final UserService userService;
    private final RequestMatcher allowedForBlockedAccount;

    public BlockedAccountFilter(UserService userService, RequestMatcher allowedForBlockedAccount) {
        this.userService = userService;
        this.allowedForBlockedAccount = allowedForBlockedAccount;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain) throws ServletException, IOException {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();

        if (authentication != null && authentication.isAuthenticated()
                && !(authentication instanceof AnonymousAuthenticationToken)
                && !allowedForBlockedAccount.matches(request)
                && userService.getAccountStatus(authentication.getName()).status() == AccountStatus.BLOCKED) {
            throw new AccessDeniedException("Account is blocked");
        }

        filterChain.doFilter(request, response);
    }
}
