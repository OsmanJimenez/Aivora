---
name: reuse-first
description: Política obligatoria que exige investigar y reutilizar componentes, contratos y estándares existentes antes de crear implementaciones nuevas.
version: 1.0.0
enforcement: mandatory
authority: engineering-governance
scope: workspace
license: MIT
author: aivora-examples
appliesWhen:
  - Creación de componentes visuales
  - Incorporación de nuevas dependencias
  - Diseño de módulos compartidos
exceptions:
  - Cuando ninguna solución existente cumpla requisitos de seguridad, licencia o plataforma
technologies:
  - TypeScript
  - Angular
  - Node.js
---

# Regla: Reuse First

## Mandato
Antes de escribir código nuevo o añadir una dependencia:

1. **Inspecciona el Design System y los paquetes compartidos** existentes en el workspace.
2. **Prioriza APIs nativas** de la plataforma (ej. `node:sqlite`, Web Crypto, `fetch`) cuando sean suficientes.
3. **Documenta la justificación** si es indispensable construir una implementación propia.

## Criterio de Cumplimiento
No se aceptarán duplicaciones de componentes visuales, validadores ni modelos de dominio ya resueltos.
