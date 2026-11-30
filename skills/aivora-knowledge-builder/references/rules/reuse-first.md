---
name: reuse-first
description: Regla obligatoria que exige verificar conocimiento existente antes de crear nuevos módulos y catalogar capacidades públicas verificadas para fomentar reutilización.
version: 1.0.0
enforcement: mandatory
authority: aivora-knowledge-builder
scope: skill
appliesWhen:
  - Descubrimiento, creación, consolidación e inventario de capacidades
exceptions:
  - Ninguna
---

# Regla: Reutilización de Conocimiento y Capacidades

## Mandato (RFC 2119)

1. Antes de crear un nuevo módulo de conocimiento, el agente **DEBE** (`MUST`) buscar módulos existentes dentro del alcance autorizado y evaluar si corresponde actualizar, extender o enlazar en lugar de duplicar.
2. En inventarios de capacidades de software, el agente **DEBE** (`MUST`) verificar que cada componente, servicio o utilidad catalogado esté realmente exportado en la API pública (o marcarlo explícitamente como interno).
3. El agente **NO DEBE** (`MUST NOT`) fusionar módulos homónimos de distintos namespaces automáticamente ni duplicar el mismo contrato en múltiples archivos rompiendo Single Source of Truth.
