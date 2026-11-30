# Changelog

Todos los cambios relevantes de **Aivora Rule Builder** se documentan en este archivo.

El formato sigue los principios de [Keep a Changelog](https://keepachangelog.com/) y [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.0.0] - 2026-11-30

### Added

- Creación inicial de `aivora-rule-builder` compatible con Agent Skills (`agentskills.io`) y Aivora `v1.0.0`.
- Orquestador `SKILL.md` con 14 modos de operación auto-detectados, perfiles de profundidad (`Essential`, `Advanced`, `Comprehensive`), procedimiento de 12 etapas, matriz de cobertura y 10 Quality Gates.
- Manifiesto `aivora.json` conforme al JSON Schema `1.0` de Aivora.
- Seis arquetipos internos (`references/archetypes/`): `policy-architect`, `rule-discovery-engineer`, `governance-specialist`, `conflict-resolution-engineer`, `enforcement-engineer` y `rule-quality-reviewer`.
- Siete módulos metodológicos (`references/knowledge/`), incluyendo contratos reales de Aivora `v1.0.0`, ingeniería de reglas RFC 2119/8174, autoridad y precedencia, aplicabilidad, resolución de conflictos, verificación/automatización (Policy as Code) y evaluación.
- Cinco reglas obligatorias (`references/rules/`): `authority-validation`, `evidence-first`, `rule-consistency`, `explicit-exceptions` y `security`.
- Ocho workflows operativos (`references/workflows/`): `discover`, `create`, `classify`, `analyze-conflicts`, `consolidate`, `automate`, `update` y `evaluate`.
- Plantillas funcionales (`assets/templates/`), esquema `assets/schemas/aivora-manifest.schema.json` y ejemplos reales (`assets/examples/`).
- Suite de evaluación (`evaluations/`): rúbrica de 100 puntos, casos de activación y pruebas obligatorias (Pruebas A–G, independencia, portabilidad y dominio no-software).
