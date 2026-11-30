---
name: collaboration-patterns
description: Patrones de diseño de equipos de arquetipos, matrices de responsabilidades, flujos de entrega, resolución de desacuerdos y diferenciación entre perspectivas secuenciales y subagentes reales.
version: 1.0.0
kind: approved-doc
source: "Aivora Multi-Agent Collaboration Architecture"
reviewedAt: "2026-11-30"
confidence: high
freshness: current
---

# Patrones de Colaboración y Equipos de Arquetipos

## Tres Modalidades Reales de Ejecución

Todo mapa de colaboración debe distinguir con total honestidad cómo se ejecutará según las capacidades del cliente:

1. **Adopción secuencial de perspectivas (un solo agente):** El mismo agente aplica primero la perspectiva A (ej. investigación/arquitectura), produce un artefacto concreto, y luego aplica la perspectiva B (ej. revisión de calidad/seguridad) con una checklist explícita. **Prohibido simular diálogos teatrales o fingir consenso independiente.**
2. **Delegación real con subagentes (clientes con soporte multiagente):** Se invocan subagentes independientes con contextos acotados (ej. implementador vs auditor) cuando exista ventaja demostrable en paralelismo o aislamiento de contexto.
3. **Referencia documental (`document-reference`):** El arquetipo sirve como guía de criterios para revisión humana o asistida sin asumir rol conversacional activo.

## Diseño de Equipos sin Redundancia

Al construir un equipo (`CREATE TEAM`):
- **Dimensionamiento real:** Cada especialista debe tener un ángulo de inspección único y entregables propios. Evita crear 15 arquetipos solapados cuando 4–6 cubren las disciplinas reales del proyecto.
- **Clasificación de necesidad:** Marca cada especialista como `Indispensable`, `Recomendado` u `Opcional`, y reporta explícitamente `Responsabilidades sin cobertura` o `Responsabilidades duplicadas` detectadas.
- **Matriz RACI opcional:** Úsala únicamente cuando varias disciplinas intervengan sobre el mismo entregable crítico y exista ambigüedad sobre quién ejecuta (`R`), aprueba (`A`), es consultado (`C`) o informado (`I`).

## Protocolo de Resolución de Desacuerdos

Define siempre un orden de resolución cuando dos especialistas discrepen:
1. **Contrastar con políticas obligatorias y restricciones de seguridad/legales** (siempre prevalecen).
2. **Contrastar con evidencia verificable** del proyecto, mediciones o requisitos del usuario.
3. **Evaluar reversibilidad y coste del trade-off.**
4. **Escalar al usuario** con opciones concretas, riesgos y recomendación justificada cuando el conflicto sea de prioridad de negocio o autoridad no resoluble.
