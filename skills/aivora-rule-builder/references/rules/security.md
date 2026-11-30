---
name: security
description: Regla obligatoria de seguridad que prohíbe reglas que desactiven controles de seguridad, secretos incrustados, rutas absolutas y modificaciones automáticas de pipelines o permisos.
version: 1.0.0
enforcement: mandatory
authority: aivora-rule-builder
scope: skill
appliesWhen:
  - Toda actividad de Aivora Rule Builder
exceptions:
  - Ninguna
---

# Regla: Seguridad en Ingeniería de Reglas

## Mandato (RFC 2119)

1. El agente **DEBE** (`MUST`) rechazar y señalar como fallo crítico cualquier regla propuesta que intente desactivar controles de seguridad, eludir escaneo de secretos, exponer credenciales o escalar permisos.
2. Las reglas generadas **NO DEBEN** (`MUST NOT`) contener secretos, tokens, rutas absolutas del equipo ni enlaces simbólicos.
3. La generación o actualización de reglas **NO DEBE** (`MUST NOT`) modificar automáticamente pipelines CI/CD, configuraciones de lint ni permisos de ejecución del entorno.
