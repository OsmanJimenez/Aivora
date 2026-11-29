# Guía de Autoría de Skills (`SKILL.md`)

Aivora respeta el estándar abierto **Agent Skills** (`https://agentskills.io/specification`).

## Frontmatter obligatorio
```yaml
---
name: feature-builder
description: Construye funcionalidades completas de extremo a extremo siguiendo arquitectura modular y criterios verificables.
license: MIT
compatibility: Agnóstico de tecnología; requiere acceso de lectura y escritura al repositorio.
metadata:
  author: aivora-community
  version: "1.0.0"
---
```

## Estructura recomendada
```text
mi-skill/
  SKILL.md
  README.md
  CHANGELOG.md
  aivora.json               # Opcional
  references/
    archetypes/
    rules/
    knowledge/
    workflows/
  scripts/
  assets/
  integrations/
    mcp.json                # Opcional
```
