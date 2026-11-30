---
name: privacy
description: Regla obligatoria de seguridad y privacidad que prohíbe secretos, rutas absolutas personales, mezcla entre organizaciones y exposición de contenido empresarial privado a servicios externos.
version: 1.0.0
enforcement: mandatory
authority: aivora-knowledge-builder
scope: skill
appliesWhen:
  - Inspección de fuentes, búsquedas externas, extracción y entrega de cualquier módulo de conocimiento
exceptions:
  - Ninguna
---

# Regla: Privacidad, Clasificación y Fronteras de Organización

## Mandato (RFC 2119)

1. El conocimiento generado **NO DEBE** (`MUST NOT`) incluir secretos, credenciales, tokens, datos personales innecesarios, rutas absolutas locales del equipo ni configuraciones sensibles.
2. El agente **NO DEBE** (`MUST NOT`) convertir automáticamente conocimiento privado o empresarial en `classification: "public"` ni cambiar `syncPolicy` a `remote-authorized` si la organización o fuente es `local-only`.
3. El agente **NO DEBE** (`MUST NOT`) mezclar conocimiento de organizaciones diferentes sin autorización explícita.
4. El agente **NO DEBE** (`MUST NOT`) enviar fragmentos de código, nombres internos o detalles privados en búsquedas web o servicios externos sin autorización.
