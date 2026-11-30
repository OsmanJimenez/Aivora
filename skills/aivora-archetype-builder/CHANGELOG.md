# Changelog

Todos los cambios relevantes de **Aivora Archetype Builder** se documentan en este archivo.

El formato sigue los principios de [Keep a Changelog](https://keepachangelog.com/) y [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.0.0] - 2026-11-30

### Added

- Creación inicial de `aivora-archetype-builder` compatible con Agent Skills (`agentskills.io`) y Aivora `v1.0.0`.
- Orquestador `SKILL.md` con 12 modos de operación auto-detectados, perfiles de profundidad (`Essential`, `Advanced`, `Comprehensive`), procedimiento de 12 etapas, matriz de cobertura de 13 categorías y 10 Quality Gates.
- Manifiesto complementario `aivora.json` conforme al JSON Schema `1.0` de Aivora.
- Cinco arquetipos operativos internos (`references/archetypes/`): `role-architect`, `competency-researcher`, `specialization-engineer`, `collaboration-architect` y `archetype-quality-reviewer`.
- Seis módulos de conocimiento técnico (`references/knowledge/`), incluyendo el contrato verificado de Aivora `v1.0.0` (`aivora-contracts.md`), ingeniería de roles, modelado de competencias (SFIA/ESCO/O*NET como referentes), marcos de decisión, patrones de colaboración y evaluación de comportamiento.
- Cuatro reglas normativas (`references/rules/`): `research-first`, `role-responsibility`, `specialization` y `evaluation`.
- Seis workflows detallados (`references/workflows/`): `discover`, `create`, `create-team`, `specialize`, `update` y `evaluate`.
- Plantillas funcionales (`assets/templates/`), esquema `assets/schemas/aivora-manifest.schema.json` y ejemplos reales en ingeniería de software y dominio educativo (`assets/examples/`).
- Suite de evaluación (`evaluations/`): rúbrica de 100 puntos, casos de activación y pruebas funcionales obligatorias (Pruebas A–F, independencia, portabilidad y dominio no-software).
