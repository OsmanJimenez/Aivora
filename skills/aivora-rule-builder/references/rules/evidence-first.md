---
name: evidence-first
description: Regla obligatoria que exige basar las reglas en políticas, configuraciones y riesgos verificados del entorno, con mecanismos honestos de comprobación.
version: 1.0.0
enforcement: mandatory
authority: aivora-rule-builder
scope: skill
appliesWhen:
  - Creación, auditoría o automatización de reglas
exceptions:
  - Ninguna
---

# Regla: Evidencia y Verificabilidad Honesta

## Mandato (RFC 2119)

1. El agente **DEBE** (`MUST`) inspeccionar políticas existentes, `AGENTS.md`, ADR, linters, tests, CI y contratos antes de redactar nuevas reglas.
2. El agente **NO DEBE** (`MUST NOT`) afirmar que una regla Markdown se aplica automáticamente si no existe un mecanismo determinista configurado y ejecutado.
3. El agente **NO DEBE** (`MUST NOT`) declarar cumplimiento normativo legal ni certificaciones formales basándose únicamente en documentación o pruebas automatizadas.
