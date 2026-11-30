---
name: repository-analysis
description: Guía para analizar repositorios de cualquier tecnología y ecosistemas multi-repositorio utilizando herramientas locales gratuitas y deterministas (Git, ripgrep, inspección de contratos y AST).
version: 1.0.0
kind: approved-doc
source: "Code Intelligence & Multi-Repository Analysis Practices"
reviewedAt: "2026-11-30"
confidence: high
freshness: current
---

# Análisis Avanzado de Repositorios y Ecosistemas Multi-Repo

## Seis Planos de Inspección (Agnósticos de Tecnología)

1. **Arquitectura:** Estructura de carpetas, paquetes/módulos, capas, límites de dependencia, puntos de entrada y relaciones entre repositorios.
2. **Tecnologías y Versiones:** Lenguajes, frameworks, runtimes, librerías clave, configuraciones de compilación/lint y restricciones de compatibilidad reales.
3. **Contratos:** APIs públicas, endpoints HTTP/RPC, OpenAPI/AsyncAPI, interfaces/tipos, eventos, esquemas JSON/SQL, entradas, salidas y errores.
4. **Capacidades Reutilizables:** Componentes, servicios, pipes, directivas, hooks, validadores, utilidades y módulos realmente exportados.
5. **Operación:** Comandos de desarrollo, build, testing, migraciones, pipelines CI/CD, despliegue y recuperación.
6. **Calidad y Riesgos:** Convenciones observadas (`observed`), estrategia de pruebas, patrones reales, antipatrones detectados y restricciones técnicas.

## Adaptación a Herramientas Locales Gratuitas

Prioriza herramientas locales y deterministas según lo disponible en el entorno (ninguna es dependencia obligatoria):
- **Git:** historial, commits base, `git diff --name-status` para actualizaciones incrementales.
- **ripgrep / búsqueda estructural:** localización rápida de exports, símbolos, rutas y configuraciones.
- **Herramientas específicas del ecosistema (cuando estén instaladas):** TypeScript Compiler API / `ts-morph` / TypeDoc (TS/JS), Tree-sitter (multi-lenguaje), Universal Ctags, OpenAPI/AsyncAPI specs, pruebas unitarias como fuente de ejemplos reales.
- **Prohibido:** exigir bases vectoriales, embeddings o APIs de pago.

## Ecosistemas Multi-Repositorio

Cuando un proyecto consume librerías, design systems, backends o microfrontends de otros repositorios:
- Mapea explícitamente: **consumidor → proveedor**, **versión declarada/consumida en el consumidor**, **versión actual en el repo proveedor** (nunca asumas que coinciden), **contratos compartidos** y **puntos de extensión**.
- Respeta estrictamente las fronteras de organización: nunca mezcles conocimiento de distintas organizaciones sin autorización.
