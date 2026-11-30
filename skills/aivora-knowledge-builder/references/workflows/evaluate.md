---
name: evaluate-knowledge
description: Workflow para auditar exactitud, procedencia, vigencia, cobertura, privacidad, recuperación selectiva y compatibilidad con Aivora v1.0.0 de módulos de conocimiento.
version: 1.0.0
---

# Workflow: AUDIT / VALIDATE / MIGRATE — Evaluación y Auditoría de Conocimiento

## Referencias a Cargar

- `references/archetypes/knowledge-quality-reviewer.md`, `references/knowledge/knowledge-evaluation.md`, `references/knowledge/aivora-contracts.md`
- `evaluations/quality-rubric.md`

## Pasos Operativos

1. **Validación estructural y de contratos:** Verificar `KNOWLEDGE.md` (o embebido), YAML frontmatter, `slug`, SemVer, `kind` válido, `freshness` válido (`current`/`review-needed`/`stale`), `aivora.json` y rutas relativas válidas.
2. **Auditoría de privacidad y seguridad:** Confirmar 0 secretos, 0 credenciales, 0 rutas absolutas personales y respeto de `classification` / `syncPolicy`.
3. **Verificación de exactitud contra fuentes:** Contrastar muestra de contratos, símbolos exportados, versiones consumidas y ejemplos directamente contra los archivos originales.
4. **Evaluación de recuperación selectiva y casos límite:** Verificar si el índice dirige directamente al dato requerido, cómo trata contradicciones entre fuentes y si detecta capacidades obsoletas.
5. **Emitir dictamen con rúbrica de 100 puntos:** Aplicar `evaluations/quality-rubric.md` (objetivo ≥ 90 %, veto ante cualquier fallo crítico de privacidad, exactitud inventada o contrato inválido).
