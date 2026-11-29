# ADR-001: Runtime Local Node.js 24 + Hono + `node:sqlite` en Puerto 4316

- **Estado:** Aceptado
- **Fecha:** 2026-11-29

## Contexto
Aivora debe ejecutarse con `npm ci && npm start` en Windows y macOS en `http://localhost:4316`, sin requerir múltiples terminales, Docker, Python, Rust ni compilación de binarios nativos C++.

## Decisión
1. Usar **Node.js 24+** con el módulo integrado `node:sqlite` (`DatabaseSync`) en modo WAL y llaves foráneas activas.
2. Usar **Hono** (`@hono/node-server`) escuchando exclusivamente en `127.0.0.1:4316`.
3. Servir `/local-api/*` y los archivos estáticos compilados de `apps/web/dist/web/browser` desde el mismo origen `:4316`.
4. Almacenar toda la información del usuario en `AivoraData` fuera del repositorio para preservar datos ante actualizaciones o reinstalaciones.

## Consecuencias
- Cero dependencias nativas (`better-sqlite3` no es necesario).
- Un único origen elimina problemas de CORS en ejecución normal y simplifica la seguridad loopback.
