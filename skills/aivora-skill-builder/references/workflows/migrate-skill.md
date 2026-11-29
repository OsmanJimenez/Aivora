# Workflow: MIGRATE — Adaptar una Skill Externa a Aivora

Usa este flujo cuando el usuario quiera traer una skill externa (de otro repositorio o herramienta) a las convenciones de Aivora sin perder su funcionamiento original.

## Pasos
1. **Auditar primero:** Ejecuta los pasos de `references/workflows/validate-skill.md` para conocer brechas exactas.
2. **Preservar compatibilidad externa:** No rompas instrucciones ni rutas internas que los agentes externos ya esperan.
3. **Normalizar `SKILL.md`:** Asegura frontmatter YAML válido (`name`, `description`, `license`, `compatibility`, `metadata.version`) sin introducir campos incompatibles con `agentskills.io`.
4. **Añadir convenciones Aivora (opcionales pero recomendadas):**
   - Crea `CHANGELOG.md` documentando la versión migrada y su procedencia.
   - Crea `aivora.json` si necesitas declarar `dependencies`, `displayName`, `tags` o `distribution`.
   - Organiza documentos nuevos en `references/{archetypes,rules,knowledge,workflows}/` cuando mejore el descubrimiento en Aivora.
5. **Sanear portabilidad y seguridad:** Reemplaza rutas absolutas por relativas, elimina cualquier secreto o dato privado y documenta dependencias de herramientas específicas en `compatibility`.
6. **Revalidar y entregar:** Ejecuta ambas checklists de validación y resume qué se adaptó y qué se conservó intacto.
