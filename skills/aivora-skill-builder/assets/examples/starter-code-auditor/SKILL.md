---
name: starter-code-auditor
description: Ejemplo mínimo funcional de una Agent Skill compatible con Aivora para auditar cambios de código buscando riesgos de seguridad y mantenibilidad.
license: MIT
compatibility: Agnóstico de lenguaje y repositorio.
metadata:
  author: aivora-examples
  version: "1.0.0"
---

# Starter Code Auditor

## Cuándo Activarse
- Cuando el usuario solicite revisar un diff, pull request o módulo antes de integrar cambios.

## Flujo
1. Identifica los archivos modificados y su alcance.
2. Evalúa seguridad (validación de entradas, secretos, permisos) y claridad estructural.
3. Entrega hallazgos priorizados en Bloqueante, Recomendado y Observación con evidencia exacta.
