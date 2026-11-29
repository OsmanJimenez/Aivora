# Aivora — AI Resource Management & Intelligence Platform

Aivora es una plataforma **local-first**, **agnóstica de proveedores de IA** y **sincronizable** para administrar, versionar, relacionar, instalar, desarrollar y componer recursos de inteligencia artificial:

- **Skills** (`SKILL.md` — estándar [Agent Skills](https://agentskills.io/specification))
- **Arquetipos** (`ARCHETYPE.md`)
- **Reglas** (`RULE.md`)
- **Conocimiento** (`KNOWLEDGE.md`)

## Inicio rápido (ejecución local en puerto 4316)

Requisitos: **Node.js 24+** y **npm 11+**.

```bash
npm ci
npm start
```

Abrir en el navegador: **http://localhost:4316**

- `http://localhost:4316/` → Interfaz web Angular + Atralume
- `http://localhost:4316/local-api/` → Backend local Node.js + SQLite (`127.0.0.1:4316`)

Los datos del usuario se guardan fuera del repositorio en `%LOCALAPPDATA%\AivoraData` (Windows) o `~/Library/Application Support/AivoraData` (macOS), configurable con `AIVORA_DATA_DIR`.

## Arquitectura

- `packages/contracts`: Contratos compartidos, validadores, modelos y Prompt Compiler.
- `apps/local-api`: Runtime local Node.js 24 + Hono + `node:sqlite`, ZIP seguro, adaptadores de agentes (`kiro`, `codex`, `gemini`, `claude`), MCP Manager, copias de desarrollo, diffs y sincronización.
- `apps/web`: Frontend Angular 22 + `@osmanjimenez/atralume` + PWA.
- `apps/cloud-api`: Cloudflare Worker independiente + Hono + D1 (capa gratuita USD 0).
- `content-development-kit`: Guías, JSON Schema, plantillas y ejemplos sintéticos exportables.
