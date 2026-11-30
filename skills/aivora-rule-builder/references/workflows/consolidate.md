---
name: consolidate-rules
description: Workflow para consolidar reglas redundantes en una única fuente de verdad reutilizable sin fusionar reglas con alcances o autoridades distintas.
version: 1.0.0
---

# Workflow: CONSOLIDATE / OPTIMIZE — Consolidación y Optimización de Reglas

## Referencias a Cargar

- `references/archetypes/policy-architect.md`, `references/rules/rule-consistency.md`

## Pasos Operativos

1. **Detectar duplicaciones reales:** Comparar alcance, autoridad y mandato (nunca fusionar solo por similitud de nombre).
2. **Consolidar en fuente única de verdad:** Mantener reglas compartidas como recursos independientes referenciables desde skills y arquetipos en lugar de copiarlas en todos los recursos.
3. **Eliminar ambigüedades y redundancia textual:** Reescribir frases largas o vagas en mandatos RFC 2119 claros y concisos.
4. **Conservar identidad e historial:** Documentar consolidaciones y deprecaciones en `CHANGELOG.md` sin sobrescribir versiones publicadas.
