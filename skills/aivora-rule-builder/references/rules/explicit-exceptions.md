---
name: explicit-exceptions
description: Regla obligatoria que regula la documentación formal de excepciones legítimas, prohíbe excepciones inventadas o auto-autorizadas y preserva intacta la regla base.
version: 1.0.0
enforcement: mandatory
authority: aivora-rule-builder
scope: skill
appliesWhen:
  - Redacción o revisión de excepciones en cualquier regla
exceptions:
  - Ninguna
---

# Regla: Gestión Explícita de Excepciones

## Mandato (RFC 2119)

1. El agente **NO DEBE** (`MUST NOT`) inventar excepciones ni autorizarse a sí mismo para omitir una política obligatoria.
2. Toda excepción legítima documentada **DEBE** (`MUST`) indicar: regla afectada, justificación, alcance exacto, autoridad aprobadora, condiciones, restricciones y vigencia cuando corresponda.
3. Una excepción **NO DEBE** (`MUST NOT`) eliminar ni modificar retrospectivamente la regla original.
