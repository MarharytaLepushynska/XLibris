package com.group.xlibris.ai;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface AIAnalysisRepository extends JpaRepository<AIAnalysis, UUID> {
}