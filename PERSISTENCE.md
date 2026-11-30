# PERSISTENCE.md — Aivora Local-First ZIP Synchronization & Data Integrity

## 1. Defecto Histórico y Causa Raíz (Windows vs. macOS)

Durante las pruebas multidispositivo entre Windows y macOS con una biblioteca inicialmente vacía en macOS, Aivora reportó descargas exitosas sin materializar archivos ni registros locales en SQLite.

### Causas raíz verificadas en código
1. **Transferencia exclusiva de metadatos (Protocolo v1):** `sync-client.service.ts` enviaba únicamente metadatos JSON al Worker remoto y `/api/sync/pull` devolvía `versions: []` y `hasMore: false` hardcodeados sin transferir archivos ni paquetes ZIP.
2. **Pull sin persistencia local:** `runManualSync()` agregaba entradas a `downloadedItems` sin invocar `ResourceEngineService.importResource()`, sin escribir en SQLite y sin materializar archivos en el filesystem local.
3. **Avance prematuro de cursor y falsos éxitos:** `syncLastSequence` se actualizaba y la sesión se marcaba como `completed` sin verificar persistencia ni integridad.
4. **Inconsistencia de campos:** `sync-client.service.ts` leía `display_name` cuando el Worker devolvía `displayName`.
5. **Exposición de token en diagnóstico:** `/local-api/sync/status` y `/local-api/auth/session` serializaban el objeto completo de sesión incluyendo el `token` de acceso de Identra.
6. **Por qué Windows ocultó el defecto:** En Windows los recursos ya existían previamente en SQLite y en el filesystem local, por lo que las verificaciones superficiales (HTTP 200, conteo de recursos locales previos, mensaje de sesión completada) confundieron disponibilidad local con respaldo remoto recuperable.

---

## 2. Arquitectura Corregida (Protocolo v2 — Local-First ZIP)

- **Procesamiento exclusivamente local:** Todo análisis de Markdown/YAML/JSON, validación de contratos, clasificación de embebidos, descompresión segura, resolución de dependencias, instalación, persistencia SQLite y logs detallados se ejecutan **únicamente** en el runtime local Node.js (`:4316`).
- **Cloudflare mínimo (Workers Free + D1 Free + Identra):** El Worker remoto únicamente autentica/autoriza vía Identra JWKS, valida tamaño comprimido, hash SHA-256 binario, cuota, concurrencia optimista y almacena/distribuye el paquete ZIP binario (`BLOB` en `resource_archives`). **Nunca** descomprime ZIPs, **nunca** analiza skills ni almacena logs detallados en D1.
- **Latest Remote Version Only:** Cada recurso independiente conserva una **única versión vigente** en `resource_archives`. Al publicar una nueva versión SemVer, el reemplazo se ejecuta consistentemente mediante `D1.batch()` sin borrar antes la versión anterior.
- **Guardia de protocolo:** Los endpoints v1 (`/api/sync/push`, `/api/sync/pull`) devuelven `426 PROTOCOL_UPGRADE_REQUIRED` para impedir que clientes antiguos sobrescriban ZIPs válidos o publiquen metadatos sin paquete.

---

## 3. Política de Límites y Mediciones Reales

### Límites validados frente a Cloudflare D1 Free Tier (500 MB DB / 2 MB max BLOB)

| Restricción | Límite configurado (`SYNC_LIMITS`) |
|---|---:|
| ZIP comprimido por recurso | 1.000.000 bytes (1 MB) |
| Contenido total descomprimido | 20.000.000 bytes (20 MB) |
| Archivo individual descomprimido | 5.000.000 bytes (5 MB) |
| Archivos por paquete | 1.000 |
| Versiones remotas activas por recurso | 1 |
| Presupuesto acumulado de ZIP en D1 | 400.000.000 bytes (400 MB; alertas 70 % / 85 % / 95 %) |

Si un recurso supera el límite remoto, sigue siendo 100 % utilizable localmente y se marca como bloqueado por tamaño (`ARCHIVE_TOO_LARGE`) sin dañar respaldos previos.

### Mediciones reales sobre las skills oficiales del repositorio

| Skill | Archivos | Tamaño original | ZIP comprimido | Ratio | Tiempo compresión | Dentro límite 1 MB |
|---|---:|---:|---:|---:|---:|:---:|
| `aivora-archetype-builder` | 37 | 90.943 B | 48.836 B | 0.537 | 15 ms | Sí |
| `aivora-knowledge-builder` | 43 | 80.053 B | 46.922 B | 0.586 | 7 ms | Sí |
| `aivora-rule-builder` | 41 | 72.869 B | 42.486 B | 0.583 | 8 ms | Sí |
| `aivora-skill-builder` | 36 | 43.616 B | 28.706 B | 0.658 | 5 ms | Sí |
| **Total (4 skills oficiales)** | **157** | **287.481 B** | **166.950 B** | **0.581** | **35 ms** | **Sí (~41.7 KB prom.)** |

---

## 4. Modelo de Recuperación, Reconciliación y Observabilidad

- **Reutilización del importador:** Pull y recuperación reutilizan `ResourceEngineService.importResource()` preservando el `resourceId` remoto y usando `skipOutbox: true` para evitar ciclos Push-Pull.
- **Matriz de consistencia independiente:** Cada recurso evalúa por separado `(SQLite local, Filesystem local, ZIP remoto)` diferenciando `backed_up`, `local_only_unbacked` (escenario Windows), `local_incomplete_recoverable`, `local_incomplete_unbacked`, `remote_available_for_download`, `remote_metadata_only` (escenario macOS -> `REMOTE_ARCHIVE_MISSING`), `unregistered_local_files` y `requires_reconciliation`.
- **Observabilidad local:** `ObservabilityService` registra eventos estructurados con `correlationId`, `sessionId`, `operationId`, etapa, duración, bytes y `errorCode` accionable en SQLite local + archivos JSONL rotados (retención por defecto: 30 días, presupuesto 100 MB, sanitización estricta sin tokens).
- **Respaldo complementario Git:** Git continúa siendo el respaldo recomendado para código fuente e historial largo; la nube de Aivora conserva exclusivamente el ZIP vigente de cada recurso autorizado y no promete recuperación de versiones históricas eliminadas.

---

## 5. Pruebas Ejecutadas (`npm run test:sync`)

Suite anti-falsos-positivos (`scripts/test-sync-persistence.mjs`) ejecutada sobre dos instancias completamente aisladas (SQLite y filesystem separados):

1. Cero exposición de tokens en `getStatus()`, `getSanitizedAuthSession()` y logs estructurados.
2. Bloqueo de protocolo v1 con `426 PROTOCOL_UPGRADE_REQUIRED`.
3. Reproducción del escenario macOS (`REMOTE_ARCHIVE_MISSING`): 0 descargados, cursor retenido, sesión `requires_reconciliation`.
4. **Cold Start** y **Warm Start** completos (Instancia A → ZIP binario → Instancia B vacía) con 100 % de paridad de archivos, hashes SHA-256, `CHANGELOG.md` y cero ciclos Push-Pull.
5. **SQLite sin archivos:** detección `local_incomplete_recoverable` y recuperación completa desde ZIP remoto.
6. **Archivos sin SQLite:** detección de huérfanos y reconciliación preservando UUID.
7. **Reemplazo de versión (`1.0.0` → `1.1.0`):** 1 sola fila activa en `resource_archives` mientras se preserva `1.0.0` localmente.
8. **Límite de tamaño (> 1 MB):** rechazo `ARCHIVE_TOO_LARGE` manteniendo disponibilidad local.
9. **Observabilidad:** trazas estructuradas con códigos de error accionables y 0 fugas de secretos.

> **Nota multiplataforma:** Las pruebas automatizadas y de navegador en esta sesión se ejecutaron en Windows (`win32`); para macOS (`darwin`) la misma suite `npm run test:sync` es reproducible directamente sin dependencias de plataforma.
