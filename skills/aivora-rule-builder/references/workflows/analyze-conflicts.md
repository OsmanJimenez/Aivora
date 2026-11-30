---
name: analyze-conflicts
description: Workflow para detectar los 9 tipos de conflictos entre reglas, evaluar autoridad y alcance, aplicar resolución autorizada o escalar al propietario sin borrar reglas silenciosamente.
version: 1.0.0
---

# Workflow: CONFLICT ANALYSIS — Detección y Resolución de Conflictos

## Referencias a Cargar

- `references/archetypes/conflict-resolution-engineer.md`, `references/knowledge/conflict-resolution.md`, `references/rules/rule-consistency.md`, `references/rules/security.md`
- Plantilla: `assets/templates/conflict-registry.template.md`

## Pasos Operativos

1. **Cruzar todas las reglas activas del alcance:** Evaluar contradicciones directas, duplicados, restricciones incompatibles, autoridades ambiguas, reglas obsoletas, excepciones contradictorias, reglas imposibles, dependencias inexistentes y alcances solapados.
2. **Evaluar seguridad primero:** Cualquier regla que intente debilitar o desactivar controles de seguridad se marca como `Conflicto Crítico de Seguridad (Rechazado)`.
3. **Contrastar alcance y autoridad:** Confirmar si las reglas aplican al mismo contexto y qué autoridad prevalece según el modelo real del entorno.
4. **Emitir Registro de Conflictos:** Documentar cada conflicto sin eliminar automáticamente ninguna regla; aplicar resolución autorizada si existe o escalar al usuario con opciones concretas.
