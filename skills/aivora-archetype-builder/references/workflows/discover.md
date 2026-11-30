---
name: discover-archetypes
description: Workflow para identificar qué especialistas necesita un proyecto o dominio y evaluar arquetipos existentes reutilizables antes de construir nuevos recursos.
version: 1.0.0
---

# Workflow: DISCOVER / REUSE — Descubrimiento y Reutilización de Arquetipos

Usa este workflow cuando el usuario pida identificar qué roles o especialistas necesita un proyecto/dominio o evaluar qué arquetipos existentes pueden reutilizarse.

## Entradas y Referencias Necesarias

- Cargar: `references/archetypes/competency-researcher.md`, `references/archetypes/specialization-engineer.md`, `references/knowledge/competency-modeling.md`.

## Pasos Operativos

1. **Inspeccionar el contexto autorizado:**
   - Si es un proyecto de software: revisar estructura, manifiestos, frameworks, arquitectura, reglas (`AGENTS.md`, linters, CI), documentación y herramientas/MCP.
   - Si es otro dominio (educación, finanzas, diseño, investigación, gestión): revisar artefactos primarios, normativas, entregables y criterios de evaluación del dominio.
2. **Mapear áreas de responsabilidad reales:** Identificar disciplinas efectivamente necesarias sin imponer listas fijas de software a otros dominios.
3. **Buscar arquetipos existentes en el alcance autorizado:** Comparar `namespace/slug`, versión, disciplina, responsabilidades, conocimiento y reglas asociadas.
4. **Construir la Matriz de Responsabilidades:** Clasificar cada especialista en:
   - `Indispensable` / `Recomendado` / `Opcional`.
   - Decisión de reutilización: `Reutilizar`, `Especializar`, `Extender`, `Extraer`, `Adaptar` o `Crear nuevo`.
   - Señalar explícitamente `Responsabilidades sin cobertura` y `Responsabilidades duplicadas`.
5. **Evaluar Matriz de Cobertura (13 categorías):** Indicar qué conocimiento, reglas, herramientas y evaluaciones requerirá cada especialista.
6. **Entregar o encadenar:** Si el usuario solo pidió descubrir, entrega el mapa y recomendaciones. Si pidió construir los arquetipos del proyecto, encadena inmediatamente a `references/workflows/create.md` o `references/workflows/create-team.md` sin detenerte a pedir permiso innecesario.
