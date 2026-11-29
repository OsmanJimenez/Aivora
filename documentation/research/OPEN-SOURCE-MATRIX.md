# Matriz de Investigación Open Source y Reutilización

| Solución | Funcionalidad estudiada | Licencia | Decisión | Justificación |
|---|---|---|---|---|
| **Agent Skills (`agentskills.io`)** | Contrato `SKILL.md`, frontmatter YAML, Progressive Disclosure, `references/`, `scripts/`, `assets/` | Open Spec | **Reutilización directa** | Estándar abierto base para todas las skills de Aivora sin lock-in propietario. |
| **`vercel-labs/skills`** | Registro de rutas de agentes (`kiro`, `codex`, `claude`, `gemini`, `.agents/skills`), instalación por proyecto y global | MIT | **Reutilización de patrón** | Se encapsula detrás de `AgentAdapter` propio para evitar telemetría, auditorías externas y llamadas de red no autorizadas. |
| **`xingkongliang/skills-manager`** | Biblioteca centralizada, importación ZIP, copias administradas, detección de cambios, registro de proyectos | MIT | **Reutilización de patrón** | Modelo conceptual adoptado dentro del monolito modular Node.js + SQLite sin acoplar frameworks. |
| **`Hccake/skill-deck`** | UX de descubrimiento, asistente de instalación paso a paso, previsualización de rutas y estados | MIT | **Reutilización de patrón** | Referencia principal para el Marketplace y el Asistente de Instalación en Atralume. |
| **`microsoft/apm`** | Resolución de dependencias, manifiestos, hashes SHA-256, propiedad de archivos, configuraciones MCP | MIT | **Reutilización de patrón** | Patrones de file ownership, detección de divergencias e instalaciones reproducibles. |
| **`openclaw/clawhub`** | Catálogo privado, versiones inmutables, changelog, procedencia | MIT | **Reutilización de patrón** | SemVer inmutable e historial de versiones en SQLite y D1. |
| **`node:sqlite` (Node 24)** | Persistencia SQLite local | MIT (Node.js) | **Reutilización directa** | Nativo en Node `v24.22.1`, cero compilación nativa C++ en Windows/macOS. |
| **`hono`** | Router HTTP ligero para `local-api` y `cloud-api` | MIT | **Reutilización directa** | Unifica el stack entre Node.js local y Cloudflare Workers. |
| **`yauzl` / `yazl`** | Lectura y escritura streaming de archivos ZIP | MIT | **Reutilización directa** | Permite validación incremental entrada por entrada contra ZIP Slip y ZIP bombs. |
| **`yaml` / `semver` / `diff`** | Parsing YAML seguro, Semantic Versioning y comparación de archivos | ISC / BSD | **Reutilización directa** | Estándares maduros y sin dependencias nativas. |
| **`@osmanjimenez/atralume`** | Design System oficial + Taiga UI 5 | Privado/Autorizado | **Reutilización directa** | 65 entry points standalone + theming por atributos `data-atr-theme`, sin requerir modificaciones iniciales. |
| **Patrones de `Trazena`** | Auth PBKDF2 + JWT HS256, Worker D1, Outbox/Sync incremental, PWA, GitHub Actions | Propio | **Reutilización de patrón** | Replicado de forma independiente sin compartir infraestructura, secretos ni bases de datos. |
