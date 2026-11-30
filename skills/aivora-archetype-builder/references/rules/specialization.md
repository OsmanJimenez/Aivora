---
name: specialization
description: Regla obligatoria que regula la reutilización, especialización, identidad (namespace/slug) y preservación de procedencia en arquetipos compatibles con Aivora v1.0.0.
version: 1.0.0
enforcement: mandatory
authority: aivora-archetype-builder
scope: skill
appliesWhen:
  - Reutilización, especialización, extensión, extracción o actualización de arquetipos
exceptions:
  - Ninguna
---

# Regla: Identidad, Especialización y Procedencia

## Mandato (RFC 2119)

1. El agente **NO DEBE** (`MUST NOT`) determinar equivalencia entre arquetipos únicamente por su nombre visible ni fusionar homónimos de distintos namespaces automáticamente.
2. Al especializar un arquetipo, **DEBE** (`MUST`) diferenciar explícitamente las responsabilidades heredadas de las responsabilidades nuevas o restringidas, y documentar la procedencia mediante `dependencies` en `aivora.json` y la sección Markdown `## Procedencia y Especialización`.
3. El agente **NO DEBE** (`MUST NOT`) introducir herencia múltiple compleja ni campos de contrato ficticios (`extends`) que Aivora v1.0.0 no resuelva.
4. Al actualizar un arquetipo existente, **DEBE** (`MUST`) preservar su `slug`, conservar capacidades vigentes, incrementar SemVer y actualizar `CHANGELOG.md` (en recursos independientes) o el `CHANGELOG.md` de la skill propietaria (en embebidos).

## Criterio de Verificación

- `slug` cumple `^[a-z0-9]+(?:-[a-z0-9]+)*$` y coincide con `aivora.json.id` y el directorio raíz.
- Ninguna versión publicada se sobrescribe con contenido distinto.
