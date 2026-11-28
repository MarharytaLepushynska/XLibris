package com.group.xlibris.audit;

import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;

@Aspect
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class AuditAspect {
    private static final Logger log  = LoggerFactory.getLogger(AuditAspect.class);

    private final AuditLogService auditLogService;
    private final ObjectMapper objectMapper;

    public AuditAspect(AuditLogService auditLogService, ObjectMapper objectMapper) {
        this.auditLogService = auditLogService;
        this.objectMapper = objectMapper;
    }

    @Around(value = "@annotation(auditAction)", argNames = "joinPoint,auditAction")
    public Object makeAudit(ProceedingJoinPoint joinPoint, AuditAction auditAction) throws Throwable {
        Instant timeStamp = Instant.now();
        String actorName = takeActor();
        String action = auditAction.value();
        String methodName = joinPoint.getSignature().toShortString();
        String arguments = toJson(joinPoint.getArgs(), methodName);

        Object result = null;
        String exception = null;
        try {
            result = joinPoint.proceed();
            return result;
        } catch (Throwable ex) {
            exception = ex.getClass().getName();
            throw ex;
        } finally {
            try {
                auditLogService.register(
                        action,
                        actorName,
                        methodName,
                        arguments,
                        toJson(result, methodName),
                        exception,
                        timeStamp
                );
            } catch (RuntimeException ex) {
                log.error("Exception while saving audit for action {}", action, ex);
            }
        }
    }

    private String takeActor() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated() || authentication instanceof AnonymousAuthenticationToken) {
            return null;
        }
        return authentication.getName();
    }

    private String toJson(Object value, String methodName) {
        if (value == null) {
            return null;
        }

        try {
            return objectMapper.writeValueAsString(value);
        } catch (RuntimeException exception) {
            log.warn("Exception while serializing audit data for {}", methodName, exception);
            return null;
        }
    }
}
