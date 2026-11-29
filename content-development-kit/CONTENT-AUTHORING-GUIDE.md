# Aivora Content Authoring Guide

Este kit permite a cualquier persona o agente de IA (Kiro, Codex, Claude Code, Gemini CLI) crear recursos 100% compatibles con **Aivora** e importables directamente mediante ZIP, directorio local o archivo Markdown.

## Los 4 Tipos de Recursos Fundamentales

| Tipo | Archivo principal | Estándar | Propósito |
|---|---|---|---|
| **Skill** | `SKILL.md` | Agent Skills (`agentskills.io`) | Capacidad o procedimiento ejecutable por un agente. |
| **Arquetipo** | `ARCHETYPE.md` | Convención abierta Aivora | Perspectiva profesional, responsabilidades, criterios y restricciones. |
| **Regla** | `RULE.md` | Convención abierta Aivora | Restricciones, convenciones, obligatoriedad y alcance. |
| **Conocimiento** | `KNOWLEDGE.md` | Convención abierta Aivora | Documentación contextual reutilizable con procedencia y vigencia. |

## Manifiesto Complementario (`aivora.json`)
Es **opcional** (nunca obligatorio para importar una Agent Skill estándar). Permite declarar:
- `dependencies`: dependencias externas versionadas (`required`, `recommended`, `optional`, `compatible`, `related`).
- `embedded`: rutas relativas a recursos incluidos (`references/archetypes/`, `references/rules/`, `references/knowledge/`).
- `permissions` y `distribution` (`classification`, `syncPolicy`).

## Buenas Prácticas
1. Usa `name` en minúsculas con guiones (`^[a-z0-9]+(?:-[a-z0-9]+)*$`) coincidiendo con el nombre de la carpeta.
2. Nunca incrustes secretos, API keys ni rutas absolutas del equipo.
3. Aplica **Progressive Disclosure**: mantén el archivo principal conciso y deriva detalles extensos a `references/`.
4. Usa Semantic Versioning (`MAJOR.MINOR.PATCH`).
