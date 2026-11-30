---
name: <slug-especializado>
description: Especialización de <slug-origen> enfocada en <subdominio o tecnología específica>.
version: 1.0.0
category: <categoria>
mode: prompt-perspective
license: MIT
author: <autor-o-equipo>
responsibilities:
  - <Responsabilidad heredada y acotada al subdominio>
  - <Nueva responsabilidad especializada 1>
specialization:
  - <Subdominio especializado>
restrictions:
  - Conserva todas las restricciones de seguridad y alcance de <slug-origen>
  - <Restricción adicional específica>
decisionCriteria:
  - "CUANDO <contexto especializado> -> VERIFICA <evidencia> -> DECIDE <criterio>"
expectedOutputs:
  - <Entregable especializado>
collaborators:
  - <slug-origen>
---

# Arquetipo Especializado: <Nombre Visible>

## Procedencia y Especialización
- **Arquetipo base:** `<slug-origen>` (`v<version-base>`)
- **Relación registrada en `aivora.json`:** `dependencies[].relationship = "related"` (Aivora v1.0.0 no ejecuta herencia funcional automática).
- **Responsabilidades heredadas:**
  - <Lista explícita de responsabilidades conservadas del origen>
- **Responsabilidades nuevas o especializadas:**
  - <Lista explícita de capacidades añadidas>
- **Restricciones añadidas:**
  - <Límites propios de esta especialización>
