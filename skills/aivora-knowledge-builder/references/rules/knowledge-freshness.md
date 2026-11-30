---
name: knowledge-freshness
description: Regla obligatoria que regula la gestión de vigencia compatible con Aivora v1.0.0, actualización incremental y preservación diferenciada de conocimiento histórico.
version: 1.0.0
enforcement: mandatory
authority: aivora-knowledge-builder
scope: skill
appliesWhen:
  - Creación, auditoría o actualización incremental de módulos de conocimiento
exceptions:
  - Ninguna
---

# Regla: Vigencia y Mantenimiento Incremental

## Mandato (RFC 2119)

1. Todo módulo **DEBE** (`MUST`) usar únicamente los valores de `freshness` soportados por Aivora v1.0.0 (`current`, `review-needed`, `stale`) y definir criterios de revisión basados en eventos reales del dominio (no fechas arbitrarias universales).
2. Cuando exista una línea base anterior verificable (`commit`, versión o hash), el agente **DEBE** (`MUST`) ejecutar actualización incremental (`REFRESH` / `DIFF`) en lugar de re-investigar todo desde cero.
3. Cuando una capacidad o contrato sea eliminado en fuente, el agente **DEBE** (`MUST`) marcarlo como `obsolete` / retirado (conservando contexto histórico si aporta valor, claramente separado del conocimiento vigente).
