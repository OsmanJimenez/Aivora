---
name: discover-rules
description: Workflow para descubrir políticas existentes, AGENTS.md, linters, tests, CI, ADR y convenciones reales del proyecto diferenciando controles activos de observaciones.
version: 1.0.0
---

# Workflow: DISCOVER — Descubrimiento de Reglas y Controles Existentes

## Referencias a Cargar

- `references/archetypes/rule-discovery-engineer.md`, `references/knowledge/policy-authority.md`

## Pasos Operativos

1. **Inspeccionar fuentes de gobernanza autorizadas:** Revisar `AGENTS.md`, steering, skills, reglas existentes, ADR, README, linters (ESLint/Stylelint/EditorConfig), `tsconfig`, tests, scripts de auditoría (`audit:*`), pipelines CI/CD, contratos y design systems (o normativas/políticas del dominio en proyectos no-software).
2. **Clasificar hallazgos por origen y enforcement real:** Registrar qué reglas tienen verificación automática activa, cuáles existen solo en Markdown y cuáles son simples patrones observados en código.
3. **Detectar duplicaciones y brechas:** Identificar qué reglas ya existen y pueden reutilizarse sin crear duplicados.
4. **Encadenar ejecución:** Si el usuario pidió construir las reglas del proyecto, continuar directamente con `references/workflows/classify.md` y `references/workflows/create.md`.
