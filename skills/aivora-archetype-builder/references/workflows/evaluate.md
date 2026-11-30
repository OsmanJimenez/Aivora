---
name: evaluate-archetype
description: Workflow para auditar estructura, contratos Aivora v1.0.0, rigor de criterios de decisión y comportamiento ante casos positivos y negativos de un arquetipo o equipo.
version: 1.0.0
---

# Workflow: AUDIT / VALIDATE / EVALUATE — Auditoría y Evaluación de Arquetipos

Usa este workflow para auditar o evaluar un arquetipo existente (sin modificarlo en `VALIDATE`/`AUDIT`, o como cierre obligatorio de `CREATE`/`UPDATE`).

## Referencias a Cargar

- `references/archetypes/archetype-quality-reviewer.md`
- `references/knowledge/archetype-evaluation.md`
- `references/knowledge/aivora-contracts.md`
- `evaluations/quality-rubric.md`

## Pasos Operativos

1. **Validación estructural y de contratos (Determinista):**
   - Verificar archivo principal (`ARCHETYPE.md` o `references/archetypes/*.md`), frontmatter YAML válido, `slug` (`^[a-z0-9]+(?:-[a-z0-9]+)*$`), SemVer, `mode` válido (`prompt-perspective` | `document-reference` | `native-agent`), consistencia con `aivora.json` (si existe), rutas relativas válidas y ausencia de secretos.
2. **Auditoría de profundidad operativa:**
   - Comprobar que los criterios de decisión son accionables (no frases genéricas).
   - Verificar separación entre rol declarativo y permisos reales.
   - Comprobar que las etiquetas de seniority están traducidas a alcance real de decisión.
3. **Evaluación de comportamiento (Casos Positivos y Negativos):**
   - Ejecutar o documentar escenarios para: responsabilidad núcleo, solicitud fuera de alcance, regla contradictoria, información insuficiente, herramienta inexistente y decisión que requiere aprobación humana.
4. **Puntuación mediante rúbrica (100 puntos):**
   - Aplicar `evaluations/quality-rubric.md`. Objetivo orientativo ≥ 90 %.
   - Aplicar regla de veto: cualquier fallo crítico en seguridad, integridad o compatibilidad marca el resultado como `Fallido` independientemente del puntaje.
5. **Emitir informe transparente:** Diferenciar claramente qué se validó estáticamente, qué se probó en ejecución real y qué quedó como `No verificable`.
