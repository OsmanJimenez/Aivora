---
name: aivora-knowledge-builder
description: Investiga, extrae, verifica, estructura, indexa, mantiene y actualiza incrementalmente conocimiento reutilizable con procedencia verificable (KNOWLEDGE.md independiente o embebido en skills), análisis profundo de repositorios, catálogos de capacidades reutilizables y contratos técnicos compatibles con Aivora v1.0.0 y Agent Skills. Úsala cuando el usuario pida construir el conocimiento de un repositorio o librería, inventariar componentes/servicios/APIs reutilizables, analizar ecosistemas multi-repositorio, ingerir documentación o refrescar conocimiento obsoleto incrementalmente. No la uses para diseñar arquetipos de roles ni para redactar políticas o conjuntos de reglas normativas.
license: MIT
compatibility: Agnóstico de proveedor de IA, tecnología, lenguaje y dominio. Prioriza herramientas locales gratuitas (Git, ripgrep, análisis de código local) sin bases vectoriales ni servicios de pago.
metadata:
  author: aivora-official
  version: "1.0.0"
  category: ai-engineering
  domain: knowledge-engineering
  aivora-reference-version: "1.0.0"
  aivora-schema-version: "1.0"
---

# Aivora Knowledge Builder

Skill oficial especializada en **ingeniería de conocimiento verificable** para agentes de inteligencia artificial. Investiga repositorios, librerías, dominios y documentación; extrae contratos y capacidades reutilizables con procedencia exacta; organiza conocimiento modular con índices de recuperación rápida y lo actualiza de forma incremental, cumpliendo los contratos reales de **Aivora v1.0.0** y **Agent Skills** (`agentskills.io`).

## Principios No Negociables

1. **Research First & Evidence First:** Nunca produzcas resúmenes superficiales basados solo en `README.md` o `package.json`, ni inventes APIs, propiedades o comportamientos. Todo conocimiento relevante conserva procedencia verificable (fuente, archivo, símbolo, versión/commit y fecha de revisión).
2. **Diferenciación Epistémica:** Clasifica explícitamente cada afirmación usando los tipos reales de Aivora (`observed`, `approved-doc`, `example`, `hypothesis`, `obsolete`). Nunca presentes código observado automáticamente como práctica recomendada ni resuelvas silenciosamente contradicciones entre fuentes.
3. **Reuse First & Single Source of Truth:** Antes de crear conocimiento nuevo, inspecciona módulos existentes y evita duplicar información. Construye catálogos de capacidades verificadas para que otros agentes reutilicen lo existente antes de programar algo nuevo.
4. **Modularidad y Progressive Disclosure:** Evita documentos monolíticos gigantescos. Divide el conocimiento en módulos coherentes y aporta índices de navegación (por actividad, componente, tecnología o contrato) para recuperación selectiva de contexto.
5. **Local Processing First & Privacy by Design:** Prioriza herramientas locales, gratuitas y deterministas (Git, ripgrep, inspección de AST/tipos cuando exista). Prohibido incorporar secretos, tokens, rutas absolutas personales o enviar código privado empresarial a servicios externos.
6. **Actualización Incremental:** Cuando exista una base anterior verificable (commit, versión, hash o `CHANGELOG.md`), detecta únicamente deltas y actualiza los módulos e índices afectados en lugar de re-investigar todo desde cero.
7. **Autonomía Controlada:** Ejecuta el ciclo completo de investigación, extracción, verificación, indexación, evaluación y preparación de versión sin detenerte tras un plan ni pedir confirmaciones innecesarias.

## Perfiles de Profundidad (Auto-detectados)

- **Essential:** Un módulo de conocimiento acotado para una tecnología, API o tema puntual. Mantiene procedencia y verificación.
- **Advanced *(predeterminado)*:** Análisis completo de un repositorio, librería o dominio con módulos separados, catálogo de capacidades reutilizables, contratos, índices de navegación y casos de evaluación.
- **Comprehensive:** Ecosistemas multi-repositorio (app consumidora + librería de diseño + backend + librerías compartidas), verificación de versiones consumidas vs locales, taxonomía completa e índices cruzados.

## Modos de Operación (Auto-detectados)

Detecta automáticamente el modo según la solicitud y carga **únicamente** el workflow necesario:

| Modo | Cuándo activarlo | Workflow a cargar |
|---|---|---|
| **DISCOVER** | Identificar qué fuentes y módulos de conocimiento necesita un proyecto o dominio | `references/workflows/discover.md` |
| **CREATE** | Construir uno o varios módulos de conocimiento desde cero | `references/workflows/create.md` |
| **REPOSITORY KNOWLEDGE** | Analizar profunda y selectivamente uno o varios repositorios de software | `references/workflows/analyze-repository.md` |
| **DOMAIN / TECHNOLOGY RESEARCH** | Investigar un dominio profesional (software o no-software) o tecnología específica | `references/workflows/create.md` |
| **CAPABILITY INVENTORY** | Construir un catálogo verificado de componentes, servicios, utilidades y APIs públicas | `references/workflows/inventory-capabilities.md` |
| **DOCUMENTATION INGESTION** | Estructurar y verificar documentación existente sin inventar datos faltantes | `references/workflows/create.md` |
| **REFRESH / DIFF** | Detectar cambios (Git/versiones/hashes/cambios locales) y actualizar conocimiento incrementalmente | `references/workflows/refresh.md` |
| **CONSOLIDATE / OPTIMIZE** | Eliminar redundancia documental y mejorar recuperación contextual e índices | `references/workflows/consolidate.md` |
| **AUDIT / VALIDATE / MIGRATE** | Verificar exactitud, procedencia, vigencia, privacidad y contratos Aivora v1.0.0 | `references/workflows/evaluate.md` |

## Procedimiento Central (12 Etapas)

1. **Definir dominio, modalidad y perfil:** Determinar modalidad (**módulo independiente** con `KNOWLEDGE.md` o **embebido** en `references/knowledge/*.md` de una skill) y perfil (`Essential` / `Advanced` / `Comprehensive`).
2. **Descubrir y evaluar fuentes autorizadas:** Inventariar fuentes (código, docs, contratos, pruebas, changelogs, ADR, repos relacionados, fuentes del dominio) evaluando relevancia, autoridad, versión, vigencia, licencia y clasificación de privacidad.
3. **Evaluar reutilización y Matriz de Cobertura (13 categorías):** Revisar conocimiento existente y evaluar las 13 categorías (`Arquetipos`, `Reglas`, `Conocimiento`, `Workflows`, `Referencias`, `Herramientas`, `MCP`, `Scripts`, `Dependencias`, `Plantillas`, `Ejemplos`, `Evaluaciones`, `Documentación`).
4. **Explorar por etapas (sin leer solo README ni volcar código indiscriminadamente):** Mapear arquitectura, tecnologías/versiones, contratos públicos, capacidades reutilizables, operación y pruebas.
5. **Extraer información verificable:** Capturar contratos, símbolos exportados, flujos, restricciones y ejemplos reales verificados en fuente.
6. **Contrastar y verificar:** Confirmar que las capacidades están realmente exportadas; en multi-repo, verificar versión consumida vs versión local; registrar discrepancias entre fuentes sin inventar resoluciones.
7. **Diseñar taxonomía modular:** Separar módulos reutilizables por dominio/tema (no un único Markdown gigante) respetando el vocabulario del dominio (sin jerga de software en dominios no-software).
8. **Construir módulos e índices:** Redactar `KNOWLEDGE.md` (o embebidos), `aivora.json` (si es independiente), índices de navegación (principal, por actividad, por componente/contrato) y registro de fuentes.
9. **Auditar seguridad, privacidad y contratos Aivora v1.0.0:** Verificar 0 secretos, 0 rutas absolutas personales, clasificación correcta (`public`/`private`/`restricted`) y YAML/JSON válidos.
10. **Evaluar utilidad operativa:** Contrastar casos de consulta contra fuentes originales (reutilización de componentes, contratos, detección de obsolescencia, manejo de contradicciones).
11. **Refinar y preparar versión:** Corregir hallazgos, actualizar `CHANGELOG.md` (en independientes) y registrar vigencia (`current`, `review-needed`, `stale`).
12. **Entregar:** Reportar rutas exactas, mapa de módulos, cobertura, limitaciones y resultado de los 10 Quality Gates.

## Quality Gates Obligatorios (10 Gates)

Estados permitidos: **Aprobado**, **Aprobado con limitaciones**, **Fallido**, **No verificable**, **No aplicable**. Un fallo crítico en seguridad, privacidad, exactitud de contratos o compatibilidad bloquea la aprobación.

1. **Comprensión** — Dominio, alcance, modalidad y perfil definidos.
2. **Investigación** — Fuentes primarias reales inspeccionadas más allá de README/package.json.
3. **Cobertura** — Las 13 categorías evaluadas explícitamente.
4. **Reutilización** — Conocimiento existente revisado; sin duplicación innecesaria.
5. **Arquitectura** — Taxonomía modular, índices de navegación y referencias relativas coherentes.
6. **Construcción** — Procedencia exacta (archivo, símbolo, versión/commit, fecha) y diferenciación epistémica.
7. **Seguridad y Privacidad** — 0 secretos, 0 rutas absolutas, 0 fugas de información empresarial.
8. **Evaluación especializada** — Casos de recuperación y exactitud contrastados con fuentes; rúbrica ≥ 90/100.
9. **Refinamiento** — Discrepancias documentadas y deficiencias corregidas.
10. **Entrega** — SemVer, `CHANGELOG.md` (en independientes), política de vigencia y limitaciones explícitas.

## Referencias Bajo Demanda (Progressive Disclosure)

- **Contratos Aivora v1.0.0:** `references/knowledge/aivora-contracts.md`
- **Arquetipos internos:** `references/archetypes/knowledge-architect.md`, `references/archetypes/domain-researcher.md`, `references/archetypes/repository-analyst.md`, `references/archetypes/provenance-engineer.md`, `references/archetypes/capability-discovery-engineer.md`, `references/archetypes/knowledge-quality-reviewer.md`
- **Metodología:** `references/knowledge/research-methodology.md`, `references/knowledge/repository-analysis.md`, `references/knowledge/knowledge-modeling.md`, `references/knowledge/source-verification.md`, `references/knowledge/indexing.md`, `references/knowledge/incremental-refresh.md`, `references/knowledge/knowledge-evaluation.md`
- **Reglas:** `references/rules/evidence-first.md`, `references/rules/source-provenance.md`, `references/rules/knowledge-freshness.md`, `references/rules/privacy.md`, `references/rules/reuse-first.md`
- **Plantillas, esquema y ejemplos:** `assets/templates/`, `assets/schemas/aivora-manifest.schema.json`, `assets/examples/`
- **Evaluaciones:** `evaluations/quality-rubric.md`, `evaluations/activation-cases.md`, `evaluations/test-suite.md`

## Independencia y Colaboración Opcional

Funciona de manera **100 % autónoma** sin requerir `aivora-archetype-builder`, `aivora-rule-builder` ni `aivora-skill-builder`, ni servicios pagos o bases vectoriales. Cuando las otras skills estén disponibles, puede entregar módulos verificados como insumo para arquetipos o reglas sin generar ciclos recursivos.

## Restricciones No Negociables

- No copies indiscriminadamente código fuente ni inventes propiedades, parámetros o endpoints no verificados.
- No conviertas conocimiento empresarial privado en público ni ejecutes búsquedas externas con fragmentos privados sin autorización.
- No mezcles conocimiento de distintas organizaciones sin autorización explícita.
- No comprimas ZIP ni publiques automáticamente salvo instrucción directa del usuario.
