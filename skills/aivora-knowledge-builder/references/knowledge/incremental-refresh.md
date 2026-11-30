---
name: incremental-refresh
description: Procedimiento determinista de actualización incremental (REFRESH / DIFF) usando Git, hashes, versiones y cambios locales no commiteados para mantener el conocimiento vigente sin re-investigar desde cero.
version: 1.0.0
kind: approved-doc
source: "Aivora Incremental Knowledge Maintenance"
reviewedAt: "2026-11-30"
confidence: high
freshness: current
---

# Actualización Incremental del Conocimiento

## Estrategia Basada en Línea Base

Cuando un módulo de conocimiento ya existe y tiene línea base verificable (`commit`, `dependencyVersion`, `reviewedAt`, `CHANGELOG.md` o hashes de archivos):

1. **Recuperar línea base:** Leer `KNOWLEDGE.md`, `aivora.json`, `CHANGELOG.md` y el registro de fuentes del conocimiento anterior.
2. **Calcular deltas reales:**
   - Con Git disponible: `git diff --name-status <commit-base>..HEAD` + `git status --short` (para capturar modificaciones locales aún no registradas en Git cuando su inspección esté autorizada).
   - Sin Git: comparar versiones en manifiestos (`package.json`, lockfiles, OpenAPI) y hashes SHA-256 de archivos fuente clave.
3. **Clasificar impacto del delta:**
   - **Archivos añadidos:** ¿introducen nuevas capacidades públicas, contratos o módulos?
   - **Archivos modificados:** ¿alteran firmas, parámetros, endpoints, dependencias o comportamiento documentado?
   - **Archivos eliminados:** marcar inmediatamente las capacidades retiradas como `obsolete` / eliminadas y registrar su reemplazo si existe.
4. **Actualizar selectivamente:** Modificar solo los módulos e índices afectados; actualizar `commit`, `dependencyVersion`, `reviewedAt` y `freshness`.
5. **Fallback sin línea base:** Si no existe referencia previa verificable, ejecutar un análisis estructurado para establecer la nueva línea base y documentar esa limitación en `CHANGELOG.md`.
