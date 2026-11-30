# Changelog

Todos los cambios relevantes de **Aivora Knowledge Builder** se documentan en este archivo.

El formato sigue los principios de [Keep a Changelog](https://keepachangelog.com/) y [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.0.0] - 2026-11-30

### Added

- Creación inicial de `aivora-knowledge-builder` compatible con Agent Skills (`agentskills.io`) y Aivora `v1.0.0`.
- Orquestador `SKILL.md` con 14 modos de operación auto-detectados, perfiles de profundidad (`Essential`, `Advanced`, `Comprehensive`), procedimiento de 12 etapas, matriz de cobertura y 10 Quality Gates.
- Manifiesto `aivora.json` conforme al JSON Schema `1.0` de Aivora.
- Seis arquetipos internos (`references/archetypes/`): `knowledge-architect`, `domain-researcher`, `repository-analyst`, `provenance-engineer`, `capability-discovery-engineer` y `knowledge-quality-reviewer`.
- Ocho módulos metodológicos (`references/knowledge/`), incluyendo contratos reales de Aivora `v1.0.0`, análisis de repositorios y ecosistemas multi-repo, modelado modular (Diátaxis), procedencia, indexación contextual, actualización incremental y evaluación.
- Cinco reglas obligatorias (`references/rules/`): `evidence-first`, `source-provenance`, `knowledge-freshness`, `privacy` y `reuse-first`.
- Siete workflows operativos (`references/workflows/`): `discover`, `create`, `analyze-repository`, `inventory-capabilities`, `refresh`, `consolidate` y `evaluate`.
- Plantillas funcionales (`assets/templates/`), esquema `assets/schemas/aivora-manifest.schema.json` y ejemplos reales (`assets/examples/`).
- Suite de evaluación (`evaluations/`): rúbrica de 100 puntos, casos de activación y pruebas obligatorias (Pruebas A–G, independencia, portabilidad y dominio no-software).
