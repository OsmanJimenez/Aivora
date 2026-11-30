---
name: automate-rules
description: Workflow para mapear reglas declarativas a mecanismos verificables gratuitos (lint, tests, JSON Schema, dependency-cruiser, OPA/Conftest, Semgrep) sin modificar pipelines automáticamente.
version: 1.0.0
---

# Workflow: AUTOMATE — Identificación de Mecanismos Verificables de Cumplimiento

## Referencias a Cargar

- `references/archetypes/enforcement-engineer.md`, `references/knowledge/policy-automation.md`, `references/rules/security.md`

## Pasos Operativos

1. **Clasificar cada regla** en su mecanismo de verificación (`automática`, `semiautomática`, `manual`, `revisión especializada`, `dependiente del contexto`).
2. **Determinar nivel actual de madurez** (1: declarativa Markdown → 5: cumplimiento verificado).
3. **Identificar controles existentes en el proyecto:** Verificar qué ya cubren ESLint, Stylelint, `tsc`, tests, scripts `audit:*` o CI antes de proponer herramientas nuevas.
4. **Proponer automatización gratuita y proporcional (solo como propuesta):** Cuando aporte valor real, sugerir reglas concretas de OPA/Conftest, `dependency-cruiser`, JSON Schema, Semgrep o scripts deterministas sin modificar pipelines, linters ni permisos automáticamente.
