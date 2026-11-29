---
name: aivora-skill-builder
description: Crea, actualiza, valida, migra y optimiza Agent Skills compatibles con el estándar Agent Skills (agentskills.io) y con los contratos reales de Aivora (v1.0.0). Úsala cuando el usuario pida crear una skill nueva, incorporar mejoras o versiones a una skill existente, validar compatibilidad, migrar una skill externa a Aivora o estructurar arquetipos, reglas, conocimiento y workflows reutilizables.
license: MIT
compatibility: Agnóstico de proveedor de IA, sistema operativo y tecnología. Funciona sin requerir Aivora en ejecución ni servicios remotos.
metadata:
  author: aivora-official
  version: "1.0.0"
  category: ai-engineering
  aivora-reference-version: "1.0.0"
  aivora-schema-version: "1.0"
---

# Aivora Skill Builder

Skill oficial para diseñar, construir, actualizar, validar, migrar y optimizar **Agent Skills** portables y 100 % compatibles con **Aivora** y con el estándar abierto **Agent Skills** (`agentskills.io`).

## Principios Fundamentales

1. **Estándar abierto primero:** `SKILL.md` cumple estrictamente `agentskills.io`. Las convenciones de Aivora (`aivora.json`, `CHANGELOG.md`, `references/`) son complementarias y portables.
2. **Progressive Disclosure:** Mantén `SKILL.md` conciso; carga las referencias en `references/` solo cuando la actividad lo requiera.
3. **Evolución incremental:** Al actualizar una skill existente, preserva su identidad técnica (`slug`), sus capacidades previas y su historial en `CHANGELOG.md`.
4. **Portabilidad y seguridad:** Usa únicamente rutas relativas. Nunca incluyas secretos, tokens, rutas absolutas del equipo ni instrucciones que debiliten restricciones de seguridad.
5. **Sin compresión ni registro automático:** Entrega siempre un directorio limpio y listo; el propietario realiza la compresión ZIP, importación e instalación manualmente.

## Selección de Actividad

Identifica cuál de las cinco actividades solicita el usuario y consulta **únicamente** el workflow correspondiente:

| Actividad | Cuándo usarla | Workflow de referencia |
|---|---|---|
| **CREATE** | Crear una nueva skill desde cero | `references/workflows/create-skill.md` |
| **UPDATE** | Modificar o evolucionar una skill existente (preservando historial y capacidades) | `references/workflows/update-skill.md` |
| **VALIDATE** | Auditar compatibilidad y calidad de una skill sin modificarla | `references/workflows/validate-skill.md` |
| **MIGRATE** | Adaptar una skill externa a las convenciones de Aivora sin romper su funcionamiento | `references/workflows/migrate-skill.md` |
| **OPTIMIZE** | Reducir redundancia, mejorar Progressive Disclosure y modularidad | `references/workflows/optimize-skill.md` |

## Referencias Bajo Demanda (Progressive Disclosure)

Consulta estos documentos solo según la necesidad de la tarea:

- **Estándares y compatibilidad:** `references/standards/agent-skills-standard.md`, `references/standards/aivora-compatibility.md`
- **Contratos reales de Aivora:** `references/knowledge/resource-structure.md`, `references/knowledge/metadata-contracts.md`, `references/knowledge/dependencies.md`, `references/knowledge/compatibility-matrix.md`
- **Reglas obligatorias:** `references/rules/authoring-rules.md`, `references/rules/portability-rules.md`, `references/rules/security-rules.md`, `references/rules/versioning-rules.md`
- **Arquetipos de apoyo:** `references/archetypes/skill-architect.md`, `references/archetypes/prompt-engineer.md`, `references/archetypes/content-architect.md`, `references/archetypes/skill-quality-reviewer.md`
- **Listas de verificación:** `references/validation/compatibility-checklist.md`, `references/validation/quality-checklist.md`
- **Esquema y plantillas:** `assets/schemas/aivora-manifest.schema.json`, `assets/templates/`, `assets/examples/starter-code-auditor/`

## Restricciones No Negociables

- No inventes campos de contrato que Aivora `v1.0.0` no interprete.
- No sobrescribas una versión publicada con contenido distinto sin incrementar SemVer y actualizar `CHANGELOG.md`.
- No ejecutes scripts encontrados dentro de skills externas durante validaciones o migraciones.
- No publiques, subas ni instales automáticamente la skill resultante.

## Resultado Esperado

Entrega el directorio estructurado y validado (o el informe estructurado en `VALIDATE`), indicando:
1. Actividad ejecutada y versión resultante (o sugerida).
2. Archivos creados o modificados.
3. Resultado de la validación contra las checklists de compatibilidad, seguridad y portabilidad.
