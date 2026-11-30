---
name: aivora-contracts-knowledge
description: Contratos verificados de Aivora v1.0.0 para conocimiento independiente (KNOWLEDGE.md), embebido (references/knowledge/*.md), campos de metadatos soportados, procedencia, vigencia y límites de seguridad.
version: 1.0.0
kind: approved-doc
source: "@aivora/contracts & apps/local-api/src/services/resource-engine.service.ts"
dependencyVersion: "1.0.0"
reviewedAt: "2026-11-30"
confidence: high
freshness: current
---

# Contratos Reales de Aivora v1.0.0 para Conocimiento

Este documento refleja exclusivamente los contratos **verificados en Aivora v1.0.0** (`packages/contracts/src/models.ts` y `apps/local-api/src/services/resource-engine.service.ts`).

## 1. Modalidades Soportadas

### A. Conocimiento Independiente (`KNOWLEDGE.md`)
```text
<slug>/
  KNOWLEDGE.md           # Archivo principal reconocido por Aivora (tipo: knowledge)
  README.md              # Recomendado
  CHANGELOG.md           # Recomendado (Keep a Changelog + SemVer)
  aivora.json            # Opcional (recomendado para dependencies, tags, classification y syncPolicy)
  references/            # Submódulos, catálogos, contratos, glosarios, índices
```
Si se entregan varios módulos independientes, genera **un directorio raíz válido por cada módulo**.

### B. Conocimiento Embebido (`references/knowledge/*.md`)
Dentro de una Agent Skill (`SKILL.md`), todo `.md` bajo `references/knowledge/` es clasificado automáticamente como `embeddedType: 'knowledge'`. Su historial se registra en el `CHANGELOG.md` de la skill propietaria.

## 2. Campos de Frontmatter YAML Reconocidos en `KNOWLEDGE.md`

| Campo | Tipo | Uso en Aivora v1.0.0 |
|---|---|---|
| `name` | `string` | Slug: `^[a-z0-9]+(?:-[a-z0-9]+)*$` (1–64 chars). |
| `description` | `string` | Resumen del dominio, alcance y utilidad del módulo. |
| `version` | `string` | SemVer (`MAJOR.MINOR.PATCH`). |
| `kind` | `enum` | `observed` \| `approved-doc` \| `example` \| `hypothesis` \| `obsolete` (mapeado a `knowledgeKind`). |
| `source` | `string` | Identificador o nombre de la fuente primaria. |
| `repository` | `string` | Repositorio origen (relativo o identificador sin credenciales). |
| `commit` | `string` | Hash corto o completo del commit verificado. |
| `dependencyVersion` | `string` | Versión exacta o rango de la librería/tecnología analizada. |
| `reviewedAt` | `string` | Fecha ISO de revisión (`YYYY-MM-DD`). |
| `confidence` | `enum` | `high` \| `medium` \| `low`. |
| `freshness` | `enum` | `current` \| `review-needed` \| `stale`. |
| `license` | `string` | Identificador SPDX (ej. `MIT`). |
| `author` | `string` | Autor o equipo responsable. |

## 3. Limitaciones Verificadas de Aivora v1.0.0

- `freshness` soporta únicamente `current`, `review-needed` y `stale`. Estados complementarios (como *sustituido* o *no accesible*) se documentan en una sección Markdown `## Vigencia y Política de Actualización`.
- Una organización `local-only` siempre prevalece sobre `distribution.syncPolicy` en `aivora.json`.
- Aivora escanea secretos y bloquea rutas absolutas, `..`, symlinks y nombres reservados de Windows (máx. 15 MB comprimido, 30 MB descomprimido, 500 archivos).
