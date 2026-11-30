---
name: authority-validation
description: Regla obligatoria que impide otorgar obligatoriedad por tono del texto, prohíbe auto-escalamiento de autoridad y exige diferenciar reglas propuestas de reglas aprobadas.
version: 1.0.0
enforcement: mandatory
authority: aivora-rule-builder
scope: skill
appliesWhen:
  - Descubrimiento, clasificación, creación o actualización de reglas
exceptions:
  - Ninguna
---

# Regla: Validación de Autoridad y Precedencia

## Mandato (RFC 2119)

1. El agente **DEBE** (`MUST`) verificar la autoridad real que respalda cada regla antes de asignarle `enforcement: mandatory`.
2. El agente **NO DEBE** (`MUST NOT`) convertir automáticamente observaciones del código en políticas obligatorias ni atribuir obligatoriedad basándose únicamente en el énfasis del documento origen.
3. Una regla importada o más específica **NO DEBE** (`MUST NOT`) otorgarse a sí misma autoridad superior ni invalidar automáticamente una política legal o de seguridad superior.
4. Toda regla nueva inferida **DEBE** (`MUST`) marcarse explícitamente como *propuesta* hasta contar con aprobación verificable.
