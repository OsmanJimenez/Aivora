# Aivora — Arquitectura y Diseño Técnico

## 1. Visión General
**Aivora** es una plataforma local-first, agnóstica de proveedores de IA y de tecnologías, para administrar el ciclo de vida completo de los cuatro recursos fundamentales de inteligencia de ingeniería:

1. **Skills** (`SKILL.md` — estándar abierto [Agent Skills](https://agentskills.io/specification))
2. **Arquetipos** (`ARCHETYPE.md` — perspectiva profesional, responsabilidades, criterios y restricciones)
3. **Reglas** (`RULE.md` — políticas, convenciones, obligatoriedad y alcance)
4. **Conocimiento** (`KNOWLEDGE.md` — documentación técnica contextual con procedencia y vigencia)

## 2. Arquitectura del Monorepo

```text
Aivora/
  packages/
    contracts/          # @aivora/contracts — Modelos, esquemas, validadores, contratos API, Prompt Compiler
  apps/
    local-api/          # @aivora/local-api — Runtime Node.js 24 + Hono + node:sqlite en 127.0.0.1:4316
    cloud-api/          # @aivora/cloud-api — Cloudflare Worker + Hono + D1 (capa gratuita USD 0)
    web/                # @aivora/web — Angular 22 + @osmanjimenez/atralume + PWA + GitHub Pages
  content-development-kit/  # Guías, JSON Schema, plantillas y ejemplos sintéticos exportables como ZIP
  documentation/            # Arquitectura, ADRs, matriz open source y bitácora de progreso
```

## 3. Separación de Responsabilidades

| Capa | Responsabilidades | Prohibiciones |
|---|---|---|
| **Backend Local (`apps/local-api`)** | Filesystem, ZIP seguro (`yauzl`/`yazl`), parsing Markdown/YAML, hashes SHA-256, SQLite (`node:sqlite`), detección de agentes, instalaciones seguras con staging/journal, copias de desarrollo, diffs, MCP Manager, Prompt Compiler, cliente de sincronización, servidor estático del SPA Angular en `:4316`. | Nunca exponerse fuera de `127.0.0.1`. Nunca ejecutar scripts/MCP no autorizados. |
| **Cloudflare Worker (`apps/cloud-api`)** | Autenticación del propietario (PBKDF2-SHA256 + JWT HS256), catálogo privado remoto, blobs content-addressable en D1, publicación atómica, sincronización incremental con cursores/conflictos. | Sin descompresión ZIP, sin acceso a rutas locales, sin inferencia IA, sin recursos `local-only`, sin servicios pagos. |
| **Frontend (`apps/web`)** | Interfaz Angular 22 con `@osmanjimenez/atralume`, Health Center, Marketplace, Fichas detalladas, Explorador de archivos, Asistente de importación/instalación, Proyectos, Agentes, MCP, Cambios locales y Comparador, Composer, Sincronización, CDK y Documentación. | Sin lógica de filesystem en navegador, sin almacenamiento de Markdown en `localStorage`. |

## 4. Directorio de Datos Independiente (`AivoraData`)
Ubicación configurable mediante `AIVORA_DATA_DIR`:
- **Windows:** `%LOCALAPPDATA%\AivoraData`
- **macOS:** `~/Library/Application Support/AivoraData`
- **Linux:** `~/.local/share/AivoraData`

Estructura:
- `database/aivora.sqlite` (WAL, FK activas, migraciones versionadas)
- `objects/` (Content-Addressable Storage por SHA-256)
- `versions/<resourceId>/<version>/` (snapshots inmutables)
- `workspaces/<workingCopyId>/` (copias editables de desarrollo)
- `staging/` (extracción e instalación temporal aislada)
- `backups/` (respaldos previos a operaciones críticas)
- `logs/` (logs operativos estructurados)

## 5. Modelo de Amenazas y Seguridad Local
- **Loopback estricto:** `127.0.0.1:4316`.
- **Protección DNS Rebinding / CSRF:** Validación estricta de `Host` y `Origin` en middleware de Hono.
- **Importación ZIP segura:** Streaming con `yauzl`, bloqueo de ZIP Slip (`..`), rutas absolutas, symlinks, nombres reservados de Windows (`CON`, `PRN`, `AUX`, `NUL`, `COM1..9`, `LPT1..9`), colisiones case-insensitive, límites reales de bytes extraídos y cantidad de archivos, detección heurística de secretos antes de importar/publicar.
- **Aislamiento de organizaciones:** Las organizaciones empresariales nacen `local-only`; sus recursos nunca entran al Outbox remoto ni pueden instalarse globalmente si están restringidos.
