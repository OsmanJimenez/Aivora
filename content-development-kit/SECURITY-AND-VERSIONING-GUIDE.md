# Guías de Arquetipos, Reglas, Conocimiento, Seguridad y Versionado

## Arquetipo (`ARCHETYPE.md`)
Frontmatter recomendado: `name`, `description`, `version`, `category`, `mode` (`prompt-perspective | document-reference | native-agent`), `responsibilities`, `specialization`, `principles`, `restrictions`, `activationConditions`, `antipatterns`, `decisionCriteria`, `collaborators`.

## Regla (`RULE.md`)
Frontmatter recomendado: `name`, `description`, `version`, `enforcement` (`mandatory | recommended | optional`), `authority`, `scope`, `appliesWhen`, `exceptions`, `technologies`.
> Nota de seguridad: una regla importada nunca puede elevar automáticamente sus propios permisos ni desactivar reglas de seguridad existentes.

## Conocimiento (`KNOWLEDGE.md`)
Frontmatter recomendado: `name`, `description`, `version`, `kind` (`observed | approved-doc | example | hypothesis | obsolete`), `source`, `repository`, `commit`, `dependencyVersion`, `reviewedAt`, `confidence`, `freshness`.

## Seguridad y Versionado
- Prohibido incluir tokens, claves privadas o credenciales.
- Toda versión publicada es inmutable (`MAJOR.MINOR.PATCH`).
- Las organizaciones empresariales son `local-only` por defecto.
