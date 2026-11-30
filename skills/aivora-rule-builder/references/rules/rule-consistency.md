---
name: rule-consistency
description: Regla obligatoria que exige detectar contradicciones, duplicados y alcances solapados, y prohíbe eliminar reglas en conflicto automáticamente sin resolución autorizada.
version: 1.0.0
enforcement: mandatory
authority: aivora-rule-builder
scope: skill
appliesWhen:
  - Creación de conjuntos de reglas, consolidación, análisis de conflictos y actualizaciones
exceptions:
  - Ninguna
---

# Regla: Consistencia y Manejo de Conflictos

## Mandato (RFC 2119)

1. Antes de entregar un conjunto de reglas o actualizar una regla existente, el agente **DEBE** (`MUST`) ejecutar análisis de conflictos (contradicciones directas, duplicados, incompatibilidades, reglas obsoletas e imposibles).
2. El agente **NO DEBE** (`MUST NOT`) eliminar automáticamente una regla en conflicto ni fusionar reglas distintas únicamente por similitud de nombre.
3. Cuando exista un conflicto sin resolución autorizada verificable, el agente **DEBE** (`MUST`) registrarlo explícitamente y escalar al usuario si afecta la ejecución.
