---
name: refresh-knowledge
description: Workflow de actualización incremental (REFRESH / DIFF) para detectar archivos añadidos, modificados o eliminados, cambios de contratos y obsolescencia sin re-investigar todo desde cero.
version: 1.0.0
---

# Workflow: REFRESH / DIFF — Actualización Incremental del Conocimiento

## Referencias a Cargar

- `references/archetypes/provenance-engineer.md`, `references/knowledge/incremental-refresh.md`
- `references/rules/knowledge-freshness.md`, `references/rules/source-provenance.md`
- Plantilla: `assets/templates/incremental-refresh.template.md`

## Pasos Operativos (17 Pasos Verificados)

1. Identificar versión anterior del módulo (`KNOWLEDGE.md`, `aivora.json`).
2. Leer `CHANGELOG.md` para comprender la evolución previa.
3. Identificar fuentes anteriores registradas.
4. Recuperar commits, versiones o hashes conocidos como línea base.
5. Detectar archivos añadidos (`git diff --name-status <base>..HEAD` + `git status --short` para cambios locales autorizados).
6. Detectar archivos modificados.
7. Detectar archivos eliminados.
8. Detectar cambios de contratos (firmas, endpoints, tipos, esquemas, versiones de dependencias).
9. Identificar nuevas capacidades públicas exportadas.
10. Identificar capacidades retiradas o renombradas.
11. Determinar exactamente qué módulos de conocimiento se ven afectados (no tocar módulos sin cambios).
12. Actualizar únicamente los módulos pertinentes, marcando lo eliminado como `obsolete` / retirado (conservando nota histórica si aporta valor).
13. Revisar que todas las referencias relativas y símbolos sigan existiendo.
14. Actualizar índices de navegación (principal, por actividad, por componente/contrato).
15. Evaluar y actualizar `freshness` (`current` / `review-needed` / `stale`), `commit`, `dependencyVersion` y `reviewedAt`.
16. Validar contratos Aivora, privacidad y casos de evaluación (especialmente detección de obsolescencia).
17. Incrementar SemVer, actualizar `CHANGELOG.md` y preparar la nueva versión.

> Si no existe línea base verificable anterior, establece una nueva línea base completa y documenta explícitamente esa limitación.
