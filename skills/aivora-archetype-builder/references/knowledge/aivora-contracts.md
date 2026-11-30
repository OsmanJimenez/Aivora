---
name: aivora-contracts-archetypes
description: Contratos verificados de Aivora v1.0.0 para arquetipos independientes (ARCHETYPE.md), arquetipos embebidos (references/archetypes/*.md), manifiesto aivora.json, identidades, namespaces y límites de importación.
version: 1.0.0
kind: approved-doc
source: "@aivora/contracts & apps/local-api/src/services/resource-engine.service.ts"
dependencyVersion: "1.0.0"
reviewedAt: "2026-11-30"
confidence: high
freshness: current
---

# Contratos Reales de Aivora v1.0.0 para Arquetipos

Este documento resume exclusivamente los contratos **verificados en el código fuente real de Aivora v1.0.0** (`packages/contracts/src/models.ts` y `apps/local-api/src/services/resource-engine.service.ts`).

## 1. Dos Modalidades Soportadas

### A. Arquetipo Independiente (`ARCHETYPE.md`)
Importable directamente en el Marketplace de Aivora como recurso de tipo `archetype`:
```text
<slug>/
  ARCHETYPE.md           # Obligatorio (archivo principal reconocido por Aivora)
  README.md              # Recomendado
  CHANGELOG.md           # Recomendado (Keep a Changelog + SemVer)
  aivora.json            # Opcional (JSON Schema 1.0; necesario para dependencies/distribution)
  references/            # Opcional (conocimiento/reglas/ejemplos de apoyo locales)
```
Si se generan varios arquetipos independientes, crea **un directorio raíz válido por cada arquetipo** (Aivora v1.0.0 no importa múltiples recursos independientes desde un único ZIP).

### B. Arquetipo Embebido en una Skill (`references/archetypes/*.md`)
Dentro de una Agent Skill (`SKILL.md`), todo archivo `.md` bajo `references/archetypes/` es clasificado automáticamente por `ResourceEngineService.classifyEmbeddedPath()` como recurso embebido de categoría `archetype`.
- Su historial vive en el `CHANGELOG.md` de la skill propietaria (no inventes un ciclo de publicación separado).
- Debe usar referencias relativas válidas desde la raíz de la skill.

## 2. Campos de Frontmatter YAML Reconocidos en `ARCHETYPE.md`

`ResourceMetadata` y `ResourceEngineService.inspectFiles()` reconocen los siguientes campos reales:

| Campo | Tipo | Uso en Aivora v1.0.0 |
|---|---|---|
| `name` | `string` | Slug técnico: `^[a-z0-9]+(?:-[a-z0-9]+)*$` (1–64 chars). Coincide con la carpeta. |
| `description` | `string` | Resumen claro de la especialidad y cuándo activarlo. |
| `version` | `string` | SemVer (`MAJOR.MINOR.PATCH`). Precedencia: override > `aivora.json.version` > `frontmatter.version` > `frontmatter.metadata.version` > `1.0.0`. |
| `category` | `string` | Categoría del arquetipo (ej. `architecture`, `frontend`, `education`). |
| `mode` | `enum` | `prompt-perspective` \| `document-reference` \| `native-agent` (mapeado a `archetypeMode`). |
| `license` | `string` | Identificador SPDX (ej. `MIT`). |
| `author` | `string` | Autor o equipo propietario. |
| `responsibilities` | `string[]` | Responsabilidades principales del especialista. |
| `specialization` | `string[]` | Subdisciplinas, dominios o tecnologías clave. |
| `principles` | `string[]` | Principios operativos que guían al especialista. |
| `restrictions` | `string[]` | Límites explícitos y exclusiones. |
| `activationConditions` | `string[]` | Situaciones en las que debe activarse. |
| `antipatterns` | `string[]` | Errores frecuentes que el especialista debe detectar y evitar. |
| `decisionCriteria` | `string[]` | Criterios operativos para evaluar alternativas y decidir. |
| `expectedOutputs` | `string[]` | Entregables concretos esperados. |
| `collaborators` | `string[]` | Slugs de especialistas complementarios. |

Cualquier dato adicional sin campo estructurado (por ejemplo, tabla de herencia de responsabilidades, matriz RACI o ejemplos de evaluación) debe documentarse en el cuerpo Markdown sin inventar campos incompatibles.

## 3. Identidad, Namespaces, Inmutabilidad y Seguridad

- **Identidad estable:** UUID + `(organization_id, namespace, type, slug)`. Dos arquetipos homónimos en namespaces distintos coexisten sin colisión.
- **Inmutabilidad:** Una versión publicada no puede sobrescribirse con contenido diferente (`manifest_hash` SHA-256). Incrementa SemVer para cada cambio.
- **Política de sincronización:** Si la organización es `local-only`, siempre prevalece sobre `distribution.syncPolicy` de `aivora.json`.
- **Límites de seguridad de importación:** Máx. 15 MB comprimido, 30 MB descomprimido, 500 archivos; prohibidos `..`, rutas absolutas, symlinks, nombres reservados de Windows y patrones de secretos (`PRIVATE KEY`, `AKIA...`, `ghp_...`, `sk-...`, asignaciones hardcodeadas).

## 4. Limitaciones Verificadas de Aivora v1.0.0

- No existe resolución automática de herencia entre arquetipos; documenta especializaciones mediante `dependencies` (`relationship: "related"` o `"recommended"`) en `aivora.json` y una sección `## Procedencia y Especialización` en Markdown.
- Las dependencias externas se registran y resuelven en relaciones, pero no se instalan transitivamente de forma automática.
