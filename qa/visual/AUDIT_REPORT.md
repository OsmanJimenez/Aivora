# Aivora — Reporte de Consolidación Visual, Atralume y Ciclo de Versiones

Fecha: 2026-11-29  
Runtime validado: `http://localhost:4316` (`@osmanjimenez/atralume@0.2.5`, Angular `22.2.4`, Node.js `v24.22.1`)

## 1. Diagnóstico de causas raíz

1. **Subaprovechamiento del catálogo real de Atralume:** Aivora consumía solo **8 de 63** entrypoints secundarios de `@osmanjimenez/atralume@0.2.5`, dejando sin usar `file-upload`, `checkbox`, `progress`, `tabs`, `stepper`, `table`, `dialog`, `popover`, etc.
2. **Falta de atributos de alcance y tokens de componente:** `index.html` no declaraba `data-atr-shape="rounded" data-atr-brand="indigo" class="atr-scope"`, y `styles.scss` intentaba sobrescribir un token inexistente (`--atr-sys-shape-corner-full`), haciendo que todos los botones `atrButton` se renderizaran como píldoras sobredimensionadas.
3. **Ausencia de registros centralizados de presentación:** Los enums técnicos (`integrity-verified`, `local-only`, `remote-authorized`, `global`, `personal`, `info`, `agent-skills`) y las identidades de agentes se renderizaban crudos y sin diferenciación visual.
4. **Ciclo de actualización de versiones oculto:** No existía una acción explícita `Cargar nueva versión` desde la ficha del recurso ni desde la pestaña Versiones, ni un asistente guiado de comparación, publicación local y actualización selectiva de instalaciones.

## 2. Matriz de aprovechamiento de Atralume (`@osmanjimenez/atralume@0.2.5`)

| Necesidad | Antes | Después | Clasificación |
|---|---|---|---|
| Carga de ZIP / Dropzone | `<input type="file">` nativo | `<atr-file-upload [dropZone]="true">` | Reutilización directa |
| Botones y proporciones | Píldoras sobredimensionadas | Tokens oficiales `--atr-comp-button-*` + `data-atr-shape="rounded"` | Configuración |
| Icon buttons y Tooltips | Inconsistentes / `<a atrIconButton>` roto | `button[atrIconButton]` + `atrTooltip` + `aria-label` | Corrección de integración |
| Selección múltiple | Checkboxes nativos | `input[type="checkbox"][atrCheckbox]` | Reutilización directa |
| Progreso real | Sin indicador | `<atr-progress-bar>` | Reutilización directa |
| Cabeceras de página | Divs distintos por vista | `<aiv-page-header>` compartido | Composición Aivora |
| Identidad de agentes | Badges azules idénticos | `<aiv-agent-tag>` + `agent-registry.ts` (5 marcas SVG locales) | Componente de negocio |
| Banners inline | Divs `.aiv-banner-*` | `<aiv-banner>` (Atralume 0.2.5 solo provee `snackbar`) | Composición Aivora |
| Terminología en español | Enums técnicos crudos | `core/presentation/labels.ts` centralizado | Composición Aivora |

## 3. Evidencias visuales Antes y Después (`qa/visual/`)

| Pantalla | Evidencia Inicial (Antes) | Evidencia Final (Después) | Resultado |
|---|---|---|---|
| Importar recurso | `before/before-import.png` | `after/after-import.png` | Corregida y validada (`atr-file-upload`, intención Nuevo vs Nueva versión) |
| Centro de Instalaciones (Claro) | `before/before-installations.png` | `after/after-installations.png` | Corregida y validada (agrupación por recurso, tabla, filtros, bulk ops) |
| Centro de Instalaciones (Oscuro) | — | `after/after-installations-dark.png` | Validada en tema oscuro con contraste AA |
| Organizaciones | `before/before-organizations.png` | `after/after-organizations.png` | Corregida y validada (lista primero + modal crear/editar) |
| Agentes de IA | `before/before-agents.png` | `after/after-agents.png` | Corregida y validada (identidad visual diferenciada + español) |
| Health Center | `before/before-health.png` | `after/after-health.png` | Corregida y validada (cabecera unificada + severidad en español) |
| Asistente Nueva Versión | — | `after/after-version-wizard.png` | Implementada y validada (4 pasos + ZIP/Dir/Copia de desarrollo) |

## 4. Pruebas automatizadas ejecutadas

- **Compilación completa (`npm run build`):** `contracts`, `local-api`, `web` (producción) y `cloud-api` — **0 errores**.
- **Quality Gate estático (`npm run audit:ui`):** `28` archivos verificados — **0 incumplimientos**.
- **Validación en navegador real (Playwright MCP):** **0 errores de consola**, **0 warnings**, **0 solicitudes fallidas** tras limpiar caché de Service Worker y deduplicar iconos built-in en `app.config.ts`.
- **Ciclo E2E de versiones (aislado + lectura real):**
  - Inspección real no destructiva sobre `Aivora Skill Builder`: `status: 200`, `identityStatus: "match"`, `+21` añadidos, `9` modificados, `0` eliminados, `17 → 35` recursos incluidos (`+18`), `CHANGELOG.md` detectado, `5` instalaciones detectadas, `0` alertas de secretos.
  - Ciclo sintético aislado: organización `enterprise` forzada `local-only`, bloqueo de conflicto inmutable (`HTTP 400`), publicación de `v1.1.0` preservando `v1.0.0`, diff verificado y limpieza completa sin dejar residuos.
