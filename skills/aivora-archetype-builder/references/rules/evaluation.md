---
name: evaluation
description: Regla obligatoria que exige validar contratos Aivora, ejecutar evaluación de comportamiento con casos negativos y prohibir declaraciones de éxito o compatibilidad sin evidencia.
version: 1.0.0
enforcement: mandatory
authority: aivora-archetype-builder
scope: skill
appliesWhen:
  - Cierre y entrega de cualquier arquetipo, especialización, actualización o equipo
exceptions:
  - En perfil Essential se permite reducir a 2 casos negativos críticos (fuera de alcance y violación de restricción)
---

# Regla: Evaluación con Evidencia y Casos Negativos

## Mandato (RFC 2119)

1. Ningún arquetipo **DEBE** (`MUST NOT`) declararse validado sin comprobar estructura, YAML frontmatter, rutas relativas, ausencia de secretos y coherencia de versión.
2. Todo arquetipo de perfil `Advanced` o `Comprehensive` **DEBE** (`MUST`) incluir casos de evaluación positivos y negativos (solicitud fuera de responsabilidad, información insuficiente, conflicto de reglas o decisión que requiere aprobación humana).
3. El agente **NO DEBE** (`MUST NOT`) declarar mejoras de rendimiento frente a un agente base ni compatibilidad probada con clientes de IA (Kiro, Codex, Gemini, Claude Code, Grok Build) si no se ejecutó una prueba real; en su lugar **DEBE** (`MUST`) reportar estado `No verificable` o diferenciar validación estructural de prueba en cliente.
4. Un fallo crítico en seguridad, integridad o compatibilidad **DEBE** (`MUST`) bloquear la aprobación aunque la puntuación de rúbrica sea alta.

## Criterio de Verificación

- Los 10 Quality Gates reportan su estado real con evidencia verificable.
- Existen casos negativos concretos alineados con las restricciones del arquetipo.
