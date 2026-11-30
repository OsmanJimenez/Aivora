---
name: aivora-contracts-rules
description: Contratos verificados de Aivora v1.0.0 para reglas independientes (RULE.md), reglas embebidas (references/rules/*.md), campos de metadatos soportados, enforcement, scope y límites de importación.
version: 1.0.0
kind: approved-doc
source: "@aivora/contracts & apps/local-api/src/services/resource-engine.service.ts"
dependencyVersion: "1.0.0"
reviewedAt: "2026-11-30"
confidence: high
freshness: current
---

# Contratos Reales de Aivora v1.0.0 para Reglas

Refleja exclusivamente los contratos **verificados en Aivora v1.0.0** (`packages/contracts/src/models.ts` y `apps/local-api/src/services/resource-engine.service.ts`).

## 1. Modalidades Soportadas

### A. Regla Independiente (`RULE.md`)
```text
<slug>/
  RULE.md                # Archivo principal reconocido por Aivora (tipo: rule)
  README.md              # Recomendado
  CHANGELOG.md           # Recomendado (Keep a Changelog + SemVer)
  aivora.json            # Opcional (recomendado para dependencies, tags, classification y syncPolicy)
  references/            # Opcional (checklists, tablas de decisión, ejemplos)
```
Si se generan múltiples reglas independientes, entrega **un directorio raíz válido por cada regla**.

### B. Regla Embebida (`references/rules/*.md`)
Dentro de una Agent Skill (`SKILL.md`), todo `.md` bajo `references/rules/` se clasifica automáticamente como `embeddedType: 'rule'`. Su historial se documenta en el `CHANGELOG.md` de la skill propietaria.

## 2. Campos de Frontmatter YAML Reconocidos en `RULE.md`

| Campo | Tipo | Uso en Aivora v1.0.0 |
|---|---|---|
| `name` | `string` | Slug: `^[a-z0-9]+(?:-[a-z0-9]+)*$` (1–64 chars). |
| `description` | `string` | Propósito, alcance y obligatoriedad de la regla. |
| `version` | `string` | SemVer (`MAJOR.MINOR.PATCH`). |
| `enforcement` | `enum` | `mandatory` \| `recommended` \| `optional`. |
| `authority` | `string` | Entidad, órgano o documento autorizado que respalda la regla. |
| `scope` | `string` | Alcance lógico (`organization`, `workspace`, `project`, `repository`, `technology`, `module`, `activity`, `skill`, `archetype`, `tool`). |
| `appliesWhen` | `string[]` | Condiciones concretas en las que aplica la regla. |
| `exceptions` | `string[]` | Excepciones autorizadas documentadas. |
| `technologies` | `string[]` | Tecnologías o dominios a los que aplica (omitir en reglas agnósticas o dominios no-software). |
| `license` | `string` | Identificador SPDX (ej. `MIT`). |
| `author` | `string` | Autor o propietario. |

## 3. Limitaciones Verificadas de Aivora v1.0.0

- `enforcement` solo acepta `mandatory`, `recommended` y `optional`. La clasificación ampliada de 7 tipos (*política obligatoria*, *regla arquitectónica*, *convención*, *recomendación*, *preferencia*, *observación*, *experimental*) y el estado *propuesta vs aprobada* se documentan en secciones Markdown estructuradas sin inventar campos incompatibles.
- Aivora v1.0.0 no ejecuta automáticamente validadores ni modifica pipelines al importar una regla.
