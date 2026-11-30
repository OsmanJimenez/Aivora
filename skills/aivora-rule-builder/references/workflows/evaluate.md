---
name: evaluate-rules
description: Workflow para auditar calidad, claridad, autoridad, aplicabilidad, verificabilidad, seguridad y compatibilidad Aivora v1.0.0 de reglas existentes o recién creadas.
version: 1.0.0
---

# Workflow: AUDIT / VALIDATE — Evaluación y Auditoría de Reglas

## Referencias a Cargar

- `references/archetypes/rule-quality-reviewer.md`, `references/knowledge/rule-evaluation.md`, `references/knowledge/aivora-contracts.md`
- `evaluations/quality-rubric.md`

## Pasos Operativos

1. **Validación estructural y de contratos:** Verificar `RULE.md` (o embebida), YAML frontmatter, `slug`, SemVer, `enforcement` válido (`mandatory`/`recommended`/`optional`), `aivora.json`, rutas relativas y 0 secretos.
2. **Auditoría de autoridad, claridad y seguridad:** Comprobar respaldo real de autoridad, precisión RFC 2119, ausencia de contradicciones y rechazo de cualquier intento de debilitar controles de seguridad.
3. **Verificación de los 7 casos de evaluación:** Cumplimiento correcto, incumplimiento, no-aplicabilidad, conflicto, excepción autorizada, herramienta no disponible e intento de debilitar seguridad.
4. **Aplicar rúbrica de 100 puntos (`evaluations/quality-rubric.md`):** Objetivo ≥ 90 %, con veto automático ante cualquier fallo crítico de seguridad, autoridad ilegítima o contradicción sin resolver.
