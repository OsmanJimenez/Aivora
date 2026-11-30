# AGENTS.md — Aivora

## 1. Regla obligatoria de costo USD 0 (Solo capas gratuitas)
- **PROHIBIDO** utilizar, habilitar, actualizar o contratar servicios de pago en cualquier proveedor.
- Cloudflare: únicamente **Workers Free** + **D1 Free**. Hosting complementario: **GitHub Pages** gratuito.

## 2. Arquitectura de Identidad, Namespaces, Versionado y Escalabilidad
- **Identidad estable:** Nunca identificar recursos únicamente por su nombre visible. Usar UUID permanente + `(organization_id, namespace, type, slug)`.
- **Namespaces y homónimos:** Permitir coexistencia de recursos homónimos en namespaces distintos sin colisiones ni fusiones automáticas.
- **Inmutabilidad y duplicados:** Detectar duplicados determinísticamente mediante SHA-256 (`manifest_hash`), respetando aislamiento entre organizaciones. Nunca sobrescribir una versión publicada con contenido distinto.
- **Ciclo de versiones:** Conservar siempre las versiones históricas, permitir cargar nuevas versiones desde la ficha del recurso (`Cargar nueva versión`), detectar actualizaciones desde `/import`, y permitir actualización selectiva y restauración por instalación sin sincronización remota implícita.
- **Extracción y procedencia:** Al extraer recursos embebidos (arquetipos, reglas, conocimiento) como independientes, conservar procedencia completa (`derived_from_json`) y nunca ampliar permisos ni políticas de sincronización automáticamente.
- **Escalabilidad:** Diseñar tablas, listados y fichas para cientos/miles de recursos (búsqueda, filtros, agrupación por recurso/agente/alcance, selección múltiple y operaciones masivas).

## 3. Design System (`@osmanjimenez/atralume`), Composición y Quality Gate Permanente
- **Atralume** (`@osmanjimenez/atralume`) es el sistema de diseño oficial y obligatorio. Antes de crear cualquier control visual, consultar el catálogo real de sus 63 entrypoints (`file-upload`, `button`, `icon-button`, `badge`, `checkbox`, `progress`, `empty-state`, `tooltip`, `copy-button`, `tabs`, `dialog`, `table`, `stepper`, etc.).
- **Atributos globales obligatorios:** Mantener `<html lang="es" data-atr-theme="system" data-atr-shape="rounded" data-atr-brand="indigo" class="atr-scope">` y calibrar proporciones mediante tokens oficiales `--atr-comp-*` en `apps/web/src/styles.scss` (nunca hacks de overrides sobre sombras o píldoras).
- **Componentes compartidos obligatorios:**
  - Cabeceras: `<aiv-page-header>` (`apps/web/src/app/shared/page-header.component.ts`).
  - Identidad de agentes: `<aiv-agent-tag>` respaldado por `apps/web/src/app/core/presentation/agent-registry.ts` (Kiro, Codex, Gemini, Claude, Grok Build con iconos locales SVG y tokens propios separados de estados semánticos).
  - Banners y alertas inline: `<aiv-banner>` (`apps/web/src/app/shared/banner.component.ts`).
  - Carga de archivos: `<atr-file-upload>` de `@osmanjimenez/atralume/file-upload` (**prohibido** `<input type="file">` nativo sin integración).
- **Idioma y terminología:** Toda etiqueta de estado o enum técnico (`integrity-verified`, `local-only`, `remote-authorized`, `global`, `personal`, etc.) debe traducirse mediante `apps/web/src/app/core/presentation/labels.ts`.
- **Iconografía:** Registrar todos los iconos SVG inline en `apps/web/src/app/core/icons/aivora-icons.ts` con `provideAtralumeIcons([...ATRALUME_BUILTIN_ICONS, ...AIVORA_ICONS])` y usar `<atr-icon name="..." size="small" />`.
- **Icon buttons y Tooltips:** Usar `atrIconButton` para acciones secundarias compactas **siempre** acompañados de `atrTooltip`, `tooltipId` y `aria-label`. Mantener texto visible en acciones principales.
- **Motion System y Accesibilidad:** Usar únicamente tokens `--aiv-motion-*` y `--aiv-ease-standard`, respetar `@media (prefers-reduced-motion: reduce)` y apuntar a WCAG 2.2 AA en temas claro y oscuro.

## 4. Definition of Done (Validación Estática + Navegador Real)
- **La compilación (`npm run build`) es necesaria, pero NO suficiente.**
- Todo cambio visual o funcional en `apps/web` debe cumplir antes de cerrarse:
  1. `npm run build` exitoso sin errores.
  2. `npm run audit:ui` con **0 incumplimientos** (verifica ausencia de `<input type="file">` nativos, enums crudos en plantillas y `atrIconButton` sin `aria-label`).
  3. Validación en navegador real sobre `http://localhost:4316` mediante **Playwright MCP**:
     - Inspeccionar visualmente las capturas (claro y oscuro) y guardar evidencias en `qa/visual/`.
     - Confirmar **0 errores de consola** y **0 solicitudes HTTP >= 400**.
     - Confirmar ausencia de overflow horizontal injustificado, iconos rotos o botones desproporcionados.
     - Verificar que el Service Worker no sirva una compilación anterior en caché durante pruebas locales.

## 5. Reglas Permanentes de Sincronización Local-First ZIP y Observabilidad
- **Procesamiento exclusivamente local:** Todo análisis de recursos, compresión/descompresión ZIP, validación de contratos, persistencia SQLite, materialización en filesystem y logs detallados ocurren únicamente en Node.js local (`:4316`).
- **Cloudflare mínimo (Workers Free + D1 Free + Identra):** El Worker remoto únicamente autentica/autoriza, valida tamaño/hash binario/cuota/revisión y almacena/distribuye el **único ZIP vigente** por recurso autorizado (`Latest Remote Version Only`). Prohibido descomprimir ZIPs, analizar skills o almacenar logs detallados en D1.
- **Sin falsos éxitos ni exposición de tokens:** Nunca confundir disponibilidad local con respaldo remoto, ni recepción de metadatos con descarga, ni descarga con materialización. Los cursores avanzan únicamente tras aplicación durable y verificación de integridad. Ningún endpoint de estado, sesión o log puede exponer tokens ni secretos.
- **Quality Gate permanente de persistencia:** Toda modificación de sincronización debe ejecutar `npm run test:sync` (Cold Start aislado desde entorno vacío, Warm Start, Metadata Only, recuperación SQLite/filesystem, reemplazo de versión, límites, seguridad y observabilidad).

