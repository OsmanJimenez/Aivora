# Workflow: VALIDATE — Auditar Compatibilidad sin Modificar

Usa este flujo cuando el usuario pida evaluar una skill existente sin alterar sus archivos.

## Pasos
1. **Modo solo lectura:** No edites, crees ni elimines archivos del directorio auditado. No ejecutes scripts encontrados en `scripts/`.
2. **Validar contrato Agent Skills:** Verifica `SKILL.md`, sintaxis YAML válida, presencia de `name` (1–64 chars, regex `^[a-z0-9]+(?:-[a-z0-9]+)*$`, coincidencia con nombre de carpeta) y `description` (no vacío, ≤ 1024 chars).
3. **Validar compatibilidad Aivora v1.0.0:**
   - Si existe `aivora.json`, compruébalo contra `assets/schemas/aivora-manifest.schema.json`.
   - Comprueba consistencia de versión entre `SKILL.md`, `aivora.json` y `CHANGELOG.md`.
   - Comprueba rutas de `references/`, límites de archivos (< 500) y ausencia de nombres reservados de Windows o colisiones case-insensitive.
4. **Validar integridad de referencias:** Confirma que cada ruta relativa citada en `SKILL.md` y `references/` existe en disco.
5. **Validar seguridad y portabilidad:** Busca posibles secretos, rutas absolutas (`C:\`, `/Users/`), referencias exclusivas de un cliente sin justificar y archivos vacíos injustificados.
6. **Emitir informe estructurado:** Clasifica hallazgos en **Bloqueantes (errores)**, **Advertencias** y **Recomendaciones**, indicando archivo exacto y corrección sugerida.
