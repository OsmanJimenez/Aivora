# Dependencias y Relaciones en Aivora v1.0.0

## Recursos Incluidos vs Dependencias Externas

| Mecanismo | Cómo se declara | Cuándo usarlo |
|---|---|---|
| **Recurso incluido (`embedded`)** | Archivos en `references/{archetypes,rules,knowledge,workflows}/` | Contenido específico de la skill que evoluciona y se versiona junto con ella. |
| **Dependencia externa** | Arreglo `dependencies` en `aivora.json` | Arquetipos, reglas o conocimiento compartidos entre múltiples skills con versiones independientes. |

## Contrato Real de `dependencies` en `aivora.json`
```json
{
  "dependencies": [
    {
      "type": "archetype",
      "id": "software-architect",
      "version": "^1.0.0",
      "relationship": "required"
    },
    {
      "type": "rule",
      "id": "reuse-first",
      "version": "^1.0.0",
      "relationship": "recommended"
    }
  ]
}
```

### Valores Válidos
- `type`: `skill` | `archetype` | `rule` | `knowledge`
- `id`: slug válido (`^[a-z0-9]+(?:-[a-z0-9]+)*$`)
- `version`: rango SemVer (ej. `^1.0.0`, `~1.2.0`, `1.0.0`)
- `relationship`: `required` | `recommended` | `optional` | `compatible` | `related`

## Comportamiento Actual en Aivora v1.0.0
- Aivora busca la dependencia dentro de la organización activa o en organizaciones `global-library`.
- Construye automáticamente relaciones **directas** (*Dependencias salientes*) e **inversas** (*Utilizado por*).
- Si una dependencia `required` no existe en la biblioteca, Aivora muestra una advertencia en el Health Center y en el Asistente de Instalación.
- **Extensión futura:** La instalación transitiva automática todavía no está implementada; cada dependencia externa se importa/instala explícitamente.
