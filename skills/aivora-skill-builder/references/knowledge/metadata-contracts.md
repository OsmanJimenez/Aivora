# Contratos de Metadatos y Precedencia (Aivora v1.0.0)

## Reglas de Identidad (`slug`)
- Expresión regular exacta en `@aivora/contracts`: `^[a-z0-9]+(?:-[a-z0-9]+)*$`
- Longitud: 1 a 64 caracteres.
- Debe coincidir con `name` en el frontmatter de `SKILL.md`, `id` en `aivora.json` (si existe) y el nombre del directorio raíz.

## Precedencia de Metadatos en Aivora v1.0.0
1. **Nombre técnico (`slug`):** Override del usuario > `frontmatter.name` > `aivora.json.id`.
2. **Nombre visible (`displayName`):** Override del usuario > `aivora.json.displayName` > capitalización automática del `slug`.
3. **Versión:** Override del usuario > `aivora.json.version` > `frontmatter.version` > `frontmatter.metadata.version` > `1.0.0`.
   - **Regla de consistencia:** Mantén exactamente la misma versión SemVer en `SKILL.md` (`metadata.version`), `aivora.json` (`version`) y el último bloque publicado de `CHANGELOG.md`.
4. **Política de sincronización (`syncPolicy`):** La política de la **organización** siempre prevalece. Si la organización es `local-only`, ningún `aivora.json` puede forzar `remote-authorized`.

## Límites Reales de Importación ZIP (`apps/local-api/src/config.ts`)
- Tamaño máximo comprimido: **15 MB**.
- Tamaño máximo descomprimido: **30 MB** (protección contra ZIP bombs).
- Cantidad máxima de archivos: **500 archivos**.
- Extensiones de texto/código soportadas sin advertencia binaria: `.md`, `.json`, `.yaml`, `.yml`, `.ts`, `.js`, `.mjs`, `.txt`.
- Bloqueados por seguridad: `..` (path traversal), rutas absolutas (`/` o `C:\`), enlaces simbólicos, nombres reservados de Windows (`CON`, `PRN`, `AUX`, `NUL`, `COM1..9`, `LPT1..9`) y colisiones por mayúsculas/minúsculas.
