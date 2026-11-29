# Matriz de Compatibilidad y Referencia de Versión

- **Skill:** `aivora-skill-builder` v1.0.0
- **Versión de Aivora usada como referencia:** `1.0.0`
- **Versión de esquema `aivora.json`:** `1.0`
- **Fecha de validación:** `2026-11-29`

## Rutas de Instalación de Agentes Soportadas por Aivora v1.0.0

| Cliente de IA | Alcance Proyecto | Alcance Global | Capacidades |
|---|---|---|---|
| **Kiro** | `{proyecto}/.kiro/skills/{slug}` | `~/.kiro/skills/{slug}` | `agent-skills`, `mcp`, `steering-rules` |
| **Codex CLI** | `{proyecto}/.codex/skills/{slug}` | `~/.codex/skills/{slug}` | `agent-skills`, `mcp`, `cli-execution` |
| **Gemini CLI** | `{proyecto}/.gemini/skills/{slug}` | `~/.gemini/skills/{slug}` | `agent-skills`, `mcp`, `context-files` |
| **Claude Code** | `{proyecto}/.claude/skills/{slug}` | `~/.claude/skills/{slug}` | `agent-skills`, `mcp`, `custom-agents` |

## Limitaciones Conocidas
- Las rutas de clientes de IA son administradas por los adaptadores de Aivora; una skill nunca debe asumir ni hardcodear esas rutas dentro de sus instrucciones.
- Las organizaciones empresariales o recursos `restricted` bloquean la instalación global por diseño.
- La versión de `aivora-skill-builder` evoluciona de forma independiente a la versión del software Aivora.
