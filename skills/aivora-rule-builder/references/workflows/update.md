---
name: update-rules
description: Workflow de 15 pasos para actualizar, especializar, extender o migrar reglas existentes preservando identidad, autoridad, historial y compatibilidad con consumidores.
version: 1.0.0
---

# Workflow: UPDATE / SPECIALIZE / EXTEND / MIGRATE — Evolución Incremental de Reglas

## Referencias a Cargar

- `references/knowledge/aivora-contracts.md`, `references/rules/authority-validation.md`, `references/rules/rule-consistency.md`

## Pasos Operativos (15 Pasos Verificados)

1. Identificar versiones actuales (`RULE.md`, `aivora.json`).
2. Leer `CHANGELOG.md` para comprender el historial.
3. Investigar fuentes nuevas o cambios de política/tecnología.
4. Comparar políticas actuales frente a nuevas exigencias.
5. Identificar reglas obsoletas o retiradas.
6. Detectar nuevas restricciones (sin convertir automáticamente recomendaciones nuevas en políticas obligatorias).
7. Revisar y verificar autoridad de cada cambio.
8. Revisar alcance lógico y exclusiones.
9. Ejecutar detección de conflictos (`references/workflows/analyze-conflicts.md`).
10. Analizar impacto en skills, arquetipos y proyectos consumidores (detectando cambios incompatibles `MAJOR`).
11. Actualizar únicamente las reglas afectadas conservando `slug` e historial.
12. Verificar mecanismos de cumplimiento y nivel de madurez real.
13. Ejecutar evaluaciones (cumplimiento, no-aplicabilidad, excepciones, conflictos).
14. Actualizar `CHANGELOG.md` (en independientes) o el `CHANGELOG.md` de la skill propietaria (en embebidos).
15. Preparar la nueva versión SemVer asegurando consistencia exacta entre `RULE.md`, `aivora.json` y `CHANGELOG.md`.
