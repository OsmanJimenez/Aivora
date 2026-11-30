---
name: specialize-archetype
description: Workflow para especializar o extender un arquetipo existente preservando su identidad, documentando procedencia y diferenciando responsabilidades heredadas de las nuevas.
version: 1.0.0
---

# Workflow: SPECIALIZE / EXTEND — Especialización y Extensión de Arquetipos

Usa este workflow cuando el usuario pida especializar un arquetipo base en una subdisciplina (ej. `software-architect` → `frontend-architect` → `microfrontend-architect`) o extender uno existente con nuevas competencias.

## Referencias a Cargar

- `references/archetypes/specialization-engineer.md`
- `references/rules/specialization.md`
- `references/knowledge/aivora-contracts.md`
- `assets/templates/archetype-specialization.template.md`

## Pasos Operativos

1. **Inspeccionar el arquetipo origen:** Leer su `ARCHETYPE.md`, `aivora.json` y `CHANGELOG.md` (si existen) para registrar identidad (`namespace/slug`), versión, responsabilidades, restricciones y conocimiento asociado.
2. **Decidir SPECIALIZE vs EXTEND:**
   - **SPECIALIZE (nuevo recurso derivado):** Cuando nace una subdisciplina con identidad propia (`slug` distinto) que acota o profundiza un dominio específico.
   - **EXTEND (nueva versión del mismo recurso):** Cuando se amplían competencias del mismo rol conservando su `slug` e incrementando SemVer (`MINOR` si es compatible hacia atrás).
3. **Diferenciar responsabilidades:**
   - Listar explícitamente: **Responsabilidades conservadas/heredadas**, **Responsabilidades nuevas o especializadas** y **Restricciones adicionales**.
   - Evitar herencia múltiple compleja; si requiere apoyo de otra disciplina, declararla en `collaborators`.
4. **Registrar procedencia compatible con Aivora v1.0.0:**
   - En `aivora.json` del arquetipo especializado, declarar el arquetipo origen en `dependencies` con `relationship: "related"` o `"recommended"` y su versión.
   - En Markdown, incluir la sección `## Procedencia y Especialización` indicando origen, versión base y cambios. (Aivora v1.0.0 no implementa herencia funcional ejecutable).
5. **Validar y evaluar regresiones:** Comprobar que el arquetipo derivado no contradice las restricciones de seguridad del origen ni duplica innecesariamente bloques extensos de conocimiento.
