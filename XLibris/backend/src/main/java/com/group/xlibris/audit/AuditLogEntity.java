package com.group.xlibris.audit;

import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "audit_log")
public class AuditLogEntity {

    @Id
    private UUID id;

    @Column(nullable = false)
    private String action;

    @Column(name = "actor_name")
    private String actorName;

    @Column(name = "method_name", nullable = false)
    private String methodName;

    @Column(columnDefinition = "TEXT")
    private String arguments;

    @Column(columnDefinition = "TEXT")
    private String result;

    private String exception;

    @Column(nullable = false)
    private Instant timeStamp;

    protected AuditLogEntity() {
    }

    public AuditLogEntity(
            UUID id,
            String action,
            String actorName,
            String methodName,
            String arguments,
            String result,
            String exception,
            Instant timeStamp
    ) {
        this.id = id;
        this.action = action;
        this.actorName = actorName;
        this.methodName = methodName;
        this.arguments = arguments;
        this.result = result;
        this.exception = exception;
        this.timeStamp = timeStamp;
    }
}
