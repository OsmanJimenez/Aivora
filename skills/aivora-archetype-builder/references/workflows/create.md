---
name: create-archetype
description: Workflow paso a paso para investigar, diseñar, construir, validar y evaluar un arquetipo operativo independiente (ARCHETYPE.md) o embebido (references/archetypes/*.md).
version: 1.0.0
---

# Workflow: CREATE — Construcción de un Arquetipo Operativo

Usa este workflow para construir un nuevo arquetipo especializado desde una solicitud sencilla o detallada.

## Referencias a Cargar

- `references/knowledge/aivora-contracts.md`
- `references/knowledge/role-engineering.md`
- `references/knowledge/decision-frameworks.md`
- `references/rules/research-first.md`, `references/rules/role-responsibility.md`
- Plantilla adecuada en `assets/templates/` (`archetype-minimal.template.md` o `archetype-advanced.template.md`).

## Pasos Operativos

1. **Determinar modalidad y perfil:**
   - **Independiente:** directorio `<slug>/` con `ARCHETYPE.md`, `README.md`, `CHANGELOG.md`, `aivora.json` (opcional si no hay dependencias/tags/distribución, recomendado en `Advanced`/`Comprehensive`).
   - **Embebido:** archivo `references/archetypes/<slug>.md` dentro de una skill existente.
   - Perfil automático: `Essential`, `Advanced` (default) o `Comprehensive`.
2. **Investigar antes de escribir (Gate 2):**
   - Inspeccionar proyecto/dominio y determinar: problema que resuelve, disciplina, nivel de responsabilidad traducido a decisiones reales, tecnologías/herramientas, entradas, entregables, errores frecuentes, conocimiento y reglas necesarias.
3. **Evaluar reutilización y Matriz de Cobertura (Gates 3 y 4):**
   - Verificar arquetipos existentes.
   - Evaluar las 13 categorías. Si el especialista requiere conocimiento técnico o reglas locales críticas para operar, crear o referenciar esos recursos complementarios de forma compatible sin esperar una segunda solicitud del usuario (manteniéndolos diferenciados de la identidad del arquetipo y sin copiar grandes bloques de conocimiento dentro de `ARCHETYPE.md`).
4. **Diseñar contrato y criterios de decisión (Gates 5 y 6):**
   - Definir frontmatter YAML válido conforme a `references/knowledge/aivora-contracts.md`.
   - Redactar al menos 4 criterios de decisión accionables (patrón `CUANDO → VERIFICA → DECIDE → DOCUMENTA/ESCALA`), límites/exclusiones nítidos, antipatrones verificables y procedimiento operativo.
5. **Validar determinísticamente y evaluar (Gates 7, 8 y 9):**
   - Comprobar `slug`, SemVer, rutas relativas, ausencia de secretos y cumplimiento de `assets/schemas/aivora-manifest.schema.json`.
   - Redactar o ejecutar casos de evaluación positivos y negativos (`assets/templates/behavior-evaluation.template.md`).
   - Corregir cualquier deficiencia detectada.
6. **Preparar versión y entregar (Gate 10):**
   - Completar `CHANGELOG.md` (si es independiente) con fecha real y resumen concreto.
   - Entregar rutas exactas, matriz de cobertura y estado de los 10 Quality Gates.
