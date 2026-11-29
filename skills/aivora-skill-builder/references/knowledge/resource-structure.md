# Estructura de Recursos Soportada por Aivora v1.0.0

## Archivos Principales Reconocidos
Aivora clasifica automáticamente un recurso según el archivo raíz presente:

| Tipo | Archivo raíz | Uso |
|---|---|---|
| `skill` | `SKILL.md` | Capacidad o procedimiento ejecutable por un agente (estándar Agent Skills) |
| `archetype` | `ARCHETYPE.md` | Perspectiva profesional independiente |
| `rule` | `RULE.md` | Política o convención independiente |
| `knowledge` | `KNOWLEDGE.md` | Módulo de conocimiento independiente |

## Skill Mínima vs Skill Completa
Una **skill mínima** válida en Aivora requiere únicamente:
```text
mi-skill/
  SKILL.md
```
Para skills creadas con **Aivora Skill Builder**, se recomienda incluir además `README.md` y `CHANGELOG.md`.

Una **skill completa** aprovecha las rutas de descubrimiento automático implementadas en `ResourceEngineService`:
```text
mi-skill/
  SKILL.md
  README.md
  CHANGELOG.md
  aivora.json                   # Opcional (JSON Schema 1.0)
  references/
    archetypes/*.md             # Clasificado automáticamente como embedded.archetype
    rules/*.md                  # Clasificado automáticamente como embedded.rule
    knowledge/*.md              # Clasificado automáticamente como embedded.knowledge
    workflows/*.md              # Clasificado automáticamente como embedded.workflow
  integrations/
    mcp.json                    # Descubierto en MCP Manager (requiere autorización)
  assets/                       # Plantillas, esquemas y ejemplos
  scripts/                      # Opcional; genera advertencia y nunca se auto-ejecuta
```
