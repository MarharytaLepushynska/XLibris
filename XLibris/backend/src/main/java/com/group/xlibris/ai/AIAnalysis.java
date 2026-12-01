package com.group.xlibris.ai;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.UUID;

@Getter
@Setter
@AllArgsConstructor
@Entity
@Table(name = "ai_analyses")
public class AIAnalysis {

    protected AIAnalysis() {}

    @Id
    private UUID id;

    @Column(nullable = false)
    private String fileName;

    @Column(nullable = false)
    private String contentType;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String structuredResult;

    @Column(nullable = false)
    private Long processingTimeMs;
}