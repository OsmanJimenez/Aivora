# Workflow: UPDATE — Actualizar una Skill Existente

Usa este flujo cuando el usuario proporcione una skill existente y pida incorporar mejoras, corregir errores o añadir capacidades.

## Regla de Seguridad del Directorio
- Si el usuario señala una copia **instalada** (`.kiro/skills/`, `.claude/skills/`, etc.) o un snapshot inmutable (`AivoraData/versions/`), adviértele que conviene trabajar sobre una **copia de desarrollo** editable (`AivoraData/workspaces/` o copia local). No modifiques snapshots publicados sin autorización explícita.

## Pasos
1. **Inspeccionar estado actual:** Lee el árbol completo del directorio, `SKILL.md`, `aivora.json` (si existe) y `CHANGELOG.md`.
2. **Identificar identidad y versión base:** Registra el `slug` actual y la versión vigente. **Nunca cambies el `slug` técnico** ni borres versiones previas del historial.
3. **Analizar impacto:** Determina exactamente qué archivos deben crearse o editarse preservando todas las capacidades existentes.
4. **Aplicar cambios incrementales:** Modifica únicamente lo necesario. No reescribas toda la skill si solo se pidió agregar un arquetipo, regla o documento de conocimiento.
5. **Actualizar referencias:** Verifica que `SKILL.md` y `README.md` referencien cualquier archivo nuevo con rutas relativas exactas.
6. **Proponer nueva versión SemVer:** Aplica `references/rules/versioning-rules.md` (`PATCH`, `MINOR` o `MAJOR` según impacto real) y sincroniza la versión en `SKILL.md` y `aivora.json`.
7. **Actualizar `CHANGELOG.md`:** Añade la nueva entrada arriba del historial (o en `[Unreleased]` si aún no se publica) con fecha real y cambios concretos.
8. **Revalidar y entregar:** Comprueba `references/validation/compatibility-checklist.md` y entrega el directorio actualizado con el resumen de cambios y versión sugerida.
