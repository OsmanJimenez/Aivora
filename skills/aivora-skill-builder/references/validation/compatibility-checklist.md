# Checklist de Compatibilidad (Agent Skills + Aivora v1.0.0)

- [ ] Existe `SKILL.md` en la raíz del directorio de la skill.
- [ ] El frontmatter YAML está delimitado por `---` y se parsea sin errores.
- [ ] `name` cumple `^[a-z0-9]+(?:-[a-z0-9]+)*$` (1–64 caracteres) y coincide con el nombre del directorio.
- [ ] `description` no está vacío (≤ 1024 caracteres) e indica qué hace y cuándo usar la skill.
- [ ] Si existe `aivora.json`, cumple `assets/schemas/aivora-manifest.schema.json` (`schemaVersion: "1.0"`, `type: "skill"`, `id` igual a `name`).
- [ ] La versión SemVer es consistente entre `SKILL.md` (`metadata.version`), `aivora.json` (`version`) y `CHANGELOG.md`.
- [ ] Todas las dependencias declaradas en `aivora.json` tienen `type`, `id`, `version` y `relationship` válidos.
- [ ] Los recursos incluidos están en rutas reconocidas por Aivora (`references/archetypes/`, `references/rules/`, `references/knowledge/`, `references/workflows/`, `integrations/mcp.json`).
- [ ] No hay rutas absolutas, path traversal (`..`), enlaces simbólicos, nombres reservados de Windows ni colisiones por mayúsculas/minúsculas.
- [ ] El paquete tiene menos de 500 archivos y pesa menos de 15 MB comprimido / 30 MB descomprimido.
