---
name: knowledge-modeling
description: Principios de arquitectura de información (Diátaxis, modularidad, taxonomías adaptativas y Single Source of Truth) para estructurar conocimiento reutilizable sin documentos monolíticos.
version: 1.0.0
kind: approved-doc
source: "Diátaxis Framework & Information Architecture"
reviewedAt: "2026-11-30"
confidence: high
freshness: current
---

# Modelado Modular del Conocimiento

## Principios de Diátaxis Aplicados a Conocimiento de Agentes

El marco **Diátaxis** (`diataxis.fr`) distingue cuatro propósitos documentales que conviene no mezclar indiscriminadamente:
1. **Referencia:** Datos precisos y verificables para consulta directa (catálogos de capacidades, contratos de API, tablas de configuración, esquemas). *Es el núcleo principal de los módulos de conocimiento.*
2. **Explicación:** Contexto arquitectónico y de diseño que explica *por qué* el sistema o dominio funciona así (límites de módulos, decisiones ADR, flujos entre repositorios).
3. **Guías prácticas (How-to):** Procedimientos concisos orientados a tareas concretas (cómo añadir un endpoint, cómo ejecutar migraciones, cómo componer un formulario).
4. **Ejemplos verificados:** Fragmentos mínimos extraídos de pruebas o código real (nunca volcado indiscriminado de archivos completos).

## Taxonomía Adaptativa (No Rígida)

- Para **proyectos de software** complejos, una partición útil suele incluir módulos como `architecture/`, `capabilities/`, `contracts/`, `integrations/`, `development/`, `testing/`, `security/`, `operations/`, `examples/`.
- Para **dominios no-software** (ej. normativa, educación, finanzas, ciencia), diseña la taxonomía con los conceptos reales de ese dominio (ej. `regulations/`, `procedures/`, `glossary/`, `decision-tables/`, `evidence/`).
- **Single Source of Truth:** Cada contrato o capacidad se documenta en un solo lugar; los demás módulos enlazan a esa ubicación relativa en lugar de copiarla.
