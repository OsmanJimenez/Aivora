# Aivora

> **AI Resource Management & Intelligence Platform — Local-first, provider-agnostic y sincronizable.**

[![Live App](https://img.shields.io/badge/Demo-GitHub%20Pages-06B6D4?logo=githubpages&logoColor=white)](https://osmanjimenez.github.io/Aivora/)
[![Angular](https://img.shields.io/badge/Angular-22-dd0031?logo=angular)](https://angular.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-24%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-F38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com/)
[![Design System](https://img.shields.io/badge/Design%20System-Atralume-8B5CF6)](https://atralume.osmanjimenez.dev/)

**Aivora** es una plataforma integral para administrar, versionar, relacionar, instalar, desarrollar y componer recursos de inteligencia artificial sin quedar atado a un único proveedor o agente. Funciona en modo **local-first** (Node.js + SQLite) y ofrece sincronización opcional en la nube mediante **Cloudflare Workers + D1** con autenticación centralizada en **Identra**.

---

## Tabla de contenidos

- [Recursos gestionados](#recursos-gestionados)
- [Características principales](#características-principales)
- [Arquitectura del monorepo](#arquitectura-del-monorepo)
- [Stack tecnológico](#stack-tecnológico)
- [Inicio rápido local](#inicio-rápido-local)
- [Scripts disponibles](#scripts-disponibles)
- [Despliegue y modo Cloud (USD 0)](#despliegue-y-modo-cloud-usd-0)
- [Documentación](#documentación)
- [Autor](#autor)

---

## Recursos gestionados

| Recurso | Archivo estándar | Propósito |
| --- | --- | --- |
| **Agent Skills** | `SKILL.md` | Capacidades reutilizables alineadas con la especificación [Agent Skills](https://agentskills.io/specification). |
| **Arquetipos** | `ARCHETYPE.md` | Plantillas de arquitectura y comportamiento para proyectos y agentes. |
| **Reglas** | `RULE.md` | Restricciones, estándares de código y políticas operativas. |
| **Conocimiento** | `KNOWLEDGE.md` | Contexto técnico estructurado y referencias reutilizables. |

---

## Características principales

- **Marketplace y catálogo unificado:** explora, filtra, versiona y relaciona skills, arquetipos, reglas y paquetes de conocimiento.
- **Prompt Compiler y Composer:** compone instrucciones estructuradas combinando múltiples recursos del catálogo en un solo flujo reproducible.
- **Adaptadores multi-agente:** integración y despliegue local hacia entornos de agentes (`kiro`, `codex`, `gemini`, `claude`) y gestión de servidores **MCP** (*MCP Manager*).
- **Flujo de desarrollo seguro:** copias de desarrollo aisladas, comparación de diferencias (*diffs*), empaquetado ZIP seguro y diagnósticos en el **Health Center**.
- **Persistencia local-first fuera del repositorio:** almacena los datos de usuario en `%LOCALAPPDATA%\AivoraData` (Windows) o `~/Library/Application Support/AivoraData` (macOS), personalizable mediante `AIVORA_DATA_DIR`.
- **Modo Web + Cloud Sync:** en navegador público opera autenticado con **Identra** (JWT Ed25519 vía JWKS) contra `aivora-api.osmanjimenez.dev`.

---

## Arquitectura del monorepo

```text
Aivora/
├── packages/
│   └── contracts/              # @aivora/contracts: modelos, validadores y Prompt Compiler
├── apps/
│   ├── local-api/              # Runtime local Node.js 24 + Hono + node:sqlite + adaptadores/MCP
│   ├── web/                    # Frontend Angular 22 + @osmanjimenez/atralume + PWA
│   └── cloud-api/              # Cloudflare Worker + Hono + D1 (capa gratuita)
├── content-development-kit/    # Guías, JSON Schema, plantillas y ejemplos exportables
├── documentation/              # Documentación técnica y de diseño
├── scripts/                    # Orquestación local, auditoría UI y pruebas de sincronización
└── .github/workflows/          # CI/CD: deploy-api.yml y deploy-pages.yml
```

---

## Stack tecnológico

| Capa | Tecnologías |
| --- | --- |
| **Frontend** | Angular 22, TypeScript 6, `@osmanjimenez/atralume`, Taiga UI 5, Marked, DOMPurify, PWA |
| **Runtime Local** | Node.js 24+, Hono, `node:sqlite` |
| **Cloud API** | Cloudflare Workers, Hono, Cloudflare D1 (SQLite), Identra (JWT Ed25519 / JWKS) |
| **Contratos y CDK** | TypeScript Workspaces, JSON Schema, Agent Skills spec |

---

## Inicio rápido local

### Prerrequisitos

- **Node.js** `>= 24.0.0`
- **npm** `>= 11.0.0`

### Instalación y arranque

```bash
git clone https://github.com/OsmanJimenez/Aivora.git
cd Aivora
npm ci
npm start
```

Una vez iniciado, abre **[http://localhost:4316](http://localhost:4316)**:

- `http://localhost:4316/` — Interfaz web Angular + Atralume
- `http://localhost:4316/local-api/` — Backend local Node.js + SQLite (`127.0.0.1:4316`)

---

## Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `npm start` | Inicia la aplicación local completa en el puerto `4316` |
| `npm run dev` | Modo desarrollo local con recarga |
| `npm run build` | Compila contratos, API local, frontend web y verifica Cloud API |
| `npm run build:web:pages` | Genera el build estático del frontend para GitHub Pages |
| `npm run typecheck` | Verificación estricta de tipos en todos los workspaces |
| `npm run audit:ui` | Ejecuta la auditoría automatizada de interfaz |
| `npm run test:sync` | Ejecuta pruebas de persistencia y sincronización |
| `npm run db:migrate:local` | Aplica migraciones D1 en entorno local |
| `npm run db:migrate:remote` | Aplica migraciones D1 en producción |

---

## Despliegue y modo Cloud (USD 0)

Aivora está diseñado para operar al **100 % en capas gratuitas**:

- **Frontend estático:** desplegado en GitHub Pages (`https://osmanjimenez.github.io/Aivora/`) mediante `.github/workflows/deploy-pages.yml`.
- **Cloud API:** Cloudflare Worker + D1 (`https://aivora-api.osmanjimenez.dev`) mediante `.github/workflows/deploy-api.yml`, protegido con validación JWT asimétrica de **Identra**.

---

## Documentación

- [Persistencia y almacenamiento](PERSISTENCE.md)
- [Content Development Kit (CDK)](content-development-kit/)
- [Documentación técnica](documentation/)

---

## Autor

**Osman Armando Jiménez Cortés**  
[Portafolio](https://osmanjimenez.com/) · [GitHub](https://github.com/OsmanJimenez)
