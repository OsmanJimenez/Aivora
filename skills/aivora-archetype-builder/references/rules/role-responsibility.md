---
name: role-responsibility
description: Regla obligatoria que exige definir responsabilidades diferenciadas, criterios de decisión accionables, límites explícitos y separación entre rol declarativo y permisos ejecutables.
version: 1.0.0
enforcement: mandatory
authority: aivora-archetype-builder
scope: skill
appliesWhen:
  - Diseño, revisión o actualización de cualquier arquetipo o equipo de arquetipos
exceptions:
  - Ninguna
---

# Regla: Responsabilidades, Criterios y Límites Explícitos

## Mandato (RFC 2119)

1. Todo arquetipo **DEBE** (`MUST`) declarar explícitamente sus responsabilidades principales, sus criterios operativos de decisión y sus exclusiones/límites.
2. Todo criterio de decisión **DEBE** (`MUST`) permitir evaluar alternativas, rechazar soluciones defectuosas o determinar cuándo escalar; **NO DEBE** (`MUST NOT`) limitarse a cualidades abstractas.
3. El arquetipo **NO DEBE** (`MUST NOT`) otorgar permisos ejecutables reales ni desactivar controles de seguridad mediante texto declarativo.
4. En equipos multidisciplinarios, cada especialista **DEBE** (`MUST`) aportar decisiones o entregables diferenciados; **NO DEBE** (`MUST NOT`) duplicar el mismo análisis entre varios roles ni simular debates independientes cuando un solo agente adopta perspectivas secuencialmente.

## Criterio de Verificación

- `ARCHETYPE.md` incluye `responsibilities`, `restrictions`, `decisionCriteria` y `expectedOutputs` concretos y verificables.
- No existen etiquetas de seniority (`Senior`, `Staff`, `Principal`) sin traducción concreta a alcance de decisión y autonomía.
