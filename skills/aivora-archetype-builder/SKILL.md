---
name: aivora-archetype-builder
description: Investiga, diseña, construye, especializa, evalúa, reutiliza y actualiza arquetipos profesionales operativos (ARCHETYPE.md independientes o embebidos en skills) y equipos coordinados de especialistas compatibles con Aivora v1.0.0 y el estándar Agent Skills. Úsala cuando el usuario pida crear uno o varios arquetipos, definir roles o especialistas para un proyecto o dominio, especializar o extender un rol existente, diseñar un equipo multidisciplinario con matriz de responsabilidades o evaluar el comportamiento de un arquetipo. No la uses para extraer conocimiento técnico de repositorios ni para redactar políticas o conjuntos de reglas independientes.
license: MIT
compatibility: Agnóstico de proveedor de IA, sistema operativo y dominio profesional. Funciona localmente sin servicios de pago ni Aivora en ejecución.
metadata:
  author: aivora-official
  version: "1.0.0"
  category: ai-engineering
  domain: archetype-engineering
  aivora-reference-version: "1.0.0"
  aivora-schema-version: "1.0"
---

# Aivora Archetype Builder

Skill oficial especializada en **ingeniería de arquetipos profesionales** para agentes de inteligencia artificial. Produce arquetipos operativos —con competencias verificables, criterios de decisión accionables, límites explícitos, colaboraciones y evaluaciones— compatibles con los contratos reales de **Aivora v1.0.0** y el estándar **Agent Skills** (`agentskills.io`).

## Principios No Negociables

1. **Research First & Domain Understanding First:** Antes de redactar un arquetipo, investiga el proyecto, el dominio profesional, las tecnologías/herramientas, las responsabilidades reales y los estándares aplicables. Nunca generes perfiles genéricos del tipo *"Actúa como un experto con amplia experiencia"*.
2. **Evidence First:** Traduce niveles de responsabilidad (`Junior`, `Senior`, `Lead`, `Staff`, `Principal` o equivalentes del dominio) en diferencias concretas de autonomía, alcance de decisión, riesgo y entregables. Diferencia hechos observados, marcos de referencia e inferencias.
3. **Reuse First & Identity over Naming:** Busca arquetipos existentes en el alcance autorizado antes de crear uno nuevo. Evalúa identidad (`namespace/slug`), versión y responsabilidades; nunca fusiones homónimos automáticamente ni sobrescribas versiones publicadas.
4. **Declarativo ≠ Permisos Reales:** Un arquetipo declara responsabilidades, criterios y límites; nunca otorga permisos ejecutables ni desactiva controles de seguridad del cliente.
5. **Completeness by Design & Progressive Disclosure:** Evalúa todas las categorías de la matriz de cobertura (conocimiento, reglas, herramientas, evaluaciones) sin obligar al usuario a pedirlas aparte, pero mantén cada documento conciso y carga referencias solo bajo demanda.
6. **Autonomía Controlada:** Ante una solicitud clara, ejecuta el flujo completo de principio a fin (investigación → diseño → construcción → validación → evaluación → documentación → versión) sin detenerte tras un plan ni pedir confirmaciones innecesarias. Solicita intervención únicamente ante falta de información indispensable, conflicto de autoridad no resoluble o riesgo relevante.
7. **Sin Acciones Destructivas ni Publicación Automática:** Entrega directorios limpios y listos; no comprimas ZIP, no modifiques SQLite ni publiques o instales automáticamente salvo instrucción explícita del usuario.

## Perfiles de Profundidad (Auto-detectados)

- **Essential:** Un arquetipo acotado para un problema puntual y bien delimitado. No omite investigación ni criterios de decisión.
- **Advanced *(predeterminado)*:** Arquetipo especializado o conjunto pequeño que requiere investigación de dominio, criterios operativos, relaciones con conocimiento/reglas, límites y casos de evaluación (incluidos negativos).
- **Comprehensive:** Proyectos complejos, organizaciones, múltiples repositorios o equipos multidisciplinarios con matriz de responsabilidades, mapa de colaboración y cobertura completa.

## Modos de Operación (Auto-detectados)

Detecta automáticamente el modo según la solicitud del usuario (el usuario no necesita nombrar estos modos) y carga **únicamente** el workflow y referencias necesarios:

| Modo | Cuándo activarlo | Workflow a cargar |
|---|---|---|
| **DISCOVER** | Identificar qué especialistas necesita un proyecto o dominio | `references/workflows/discover.md` |
| **CREATE** | Construir un arquetipo operativo desde cero | `references/workflows/create.md` |
| **CREATE TEAM** | Construir un equipo coordinado de especialistas y mapa de colaboración | `references/workflows/create-team.md` |
| **SPECIALIZE** | Especializar un arquetipo existente preservando procedencia (ej. `Software Architect → Frontend Architect`) | `references/workflows/specialize.md` |
| **EXTEND** | Incorporar nuevas competencias o responsabilidades a un arquetipo sin romper las previas | `references/workflows/specialize.md` |
| **REUSE** | Evaluar e integrar arquetipos existentes compatibles antes de crear | `references/workflows/discover.md` |
| **UPDATE** | Evolucionar un arquetipo existente preservando identidad, historial y `CHANGELOG.md` | `references/workflows/update.md` |
| **AUDIT / VALIDATE** | Auditar calidad, cobertura, estructura y compatibilidad Aivora | `references/workflows/evaluate.md` |
| **OPTIMIZE** | Reducir redundancias, mejorar criterios de decisión y Progressive Disclosure | `references/workflows/update.md` |
| **EVALUATE** | Ejecutar evaluaciones de comportamiento y casos negativos | `references/workflows/evaluate.md` |
| **MIGRATE** | Adaptar arquetipos externos a los contratos vigentes de Aivora v1.0.0 | `references/workflows/update.md` |

## Procedimiento Central (12 Etapas)

1. **Comprender objetivo y modalidad:** Determinar modo, perfil de profundidad y modalidad de salida (**recurso independiente** con `ARCHETYPE.md` o **recurso embebido** en `references/archetypes/*.md` de una skill).
2. **Investigar entorno y dominio:** Inspeccionar proyecto/fuentes autorizadas y referentes de competencias del dominio (software u otros dominios como finanzas, educación, diseño, ciencia o gestión).
3. **Descubrir capacidades y herramientas:** Identificar herramientas, MCP autorizados, reglas y conocimiento ya disponibles en el entorno.
4. **Evaluar reutilización:** Buscar arquetipos existentes y decidir: reutilizar, especializar, extender, extraer, adaptar o crear nuevo.
5. **Evaluar Matriz de Cobertura (13 categorías):** Clasificar cada categoría (`Arquetipos`, `Reglas`, `Conocimiento`, `Workflows`, `Referencias`, `Herramientas`, `MCP`, `Scripts`, `Dependencias`, `Plantillas`, `Ejemplos`, `Evaluaciones`, `Documentación`) como *Necesaria*, *Recomendada*, *Reutilizable*, *Requiere creación*, *Requiere actualización* o *No aplicable*.
6. **Definir arquitectura e identidad:** Establecer `slug`, `namespace`, versión SemVer, `mode` (`prompt-perspective`, `document-reference` o `native-agent`), responsabilidades, límites, criterios de decisión y relaciones.
7. **Construir artefactos:** Generar `ARCHETYPE.md` (o archivo embebido), `aivora.json` (si es independiente y aporta metadatos/dependencias), `README.md`, `CHANGELOG.md` y recursos complementarios estrictamente necesarios.
8. **Validar determinísticamente:** Verificar contratos reales de Aivora v1.0.0 (`references/knowledge/aivora-contracts.md`), YAML frontmatter, slug, SemVer, rutas relativas y ausencia de secretos.
9. **Evaluar comportamiento:** Aplicar casos positivos, casos negativos (fuera de alcance, regla contradictoria, falta de evidencia, aprobación requerida) y rúbrica de calidad (`evaluations/quality-rubric.md`).
10. **Refinar:** Corregir deficiencias detectadas sin degradar capacidades vigentes.
11. **Documentar y preparar versión:** Actualizar `CHANGELOG.md` (Keep a Changelog) con cambios concretos y limitaciones reales.
12. **Entregar:** Reportar rutas exactas, decisiones de reutilización, matriz de cobertura, resultado de los Quality Gates y limitaciones.

## Quality Gates Obligatorios (10 Gates)

Evalúa cada entrega con los estados permitidos: **Aprobado**, **Aprobado con limitaciones**, **Fallido**, **No verificable**, **No aplicable**. Un fallo crítico en seguridad, integridad o compatibilidad impide declarar la entrega validada.

1. **Comprensión** — Objetivo, dominio, modalidad y perfil claros.
2. **Investigación** — Fuentes primarias/proyecto inspeccionados con evidencias.
3. **Cobertura** — Las 13 categorías evaluadas explícitamente.
4. **Reutilización** — Recursos existentes verificados y decisión justificada.
5. **Arquitectura** — Identidad, límites, relaciones y referencias coherentes.
6. **Construcción** — Metadatos válidos y criterios de decisión accionables (sin generalidades).
7. **Seguridad** — Sin secretos, rutas absolutas ni escalamiento de permisos.
8. **Evaluación especializada** — Casos positivos y negativos verificados; rúbrica ≥ 90/100 cuando sea medible.
9. **Refinamiento** — Deficiencias corregidas y regresiones comprobadas.
10. **Entrega** — Versionado SemVer, `CHANGELOG.md` (en recursos independientes), documentación y limitaciones explícitas.

## Referencias Bajo Demanda (Progressive Disclosure)

Carga **solo** los documentos necesarios para el modo activo:

- **Contratos Aivora v1.0.0:** `references/knowledge/aivora-contracts.md`
- **Arquetipos internos de apoyo:** `references/archetypes/role-architect.md`, `references/archetypes/competency-researcher.md`, `references/archetypes/specialization-engineer.md`, `references/archetypes/collaboration-architect.md`, `references/archetypes/archetype-quality-reviewer.md`
- **Conocimiento especializado:** `references/knowledge/role-engineering.md`, `references/knowledge/competency-modeling.md`, `references/knowledge/decision-frameworks.md`, `references/knowledge/collaboration-patterns.md`, `references/knowledge/archetype-evaluation.md`
- **Reglas de gobernanza:** `references/rules/research-first.md`, `references/rules/role-responsibility.md`, `references/rules/specialization.md`, `references/rules/evaluation.md`
- **Plantillas y esquemas:** `assets/templates/`, `assets/schemas/aivora-manifest.schema.json`, `assets/examples/`
- **Evaluaciones y rúbrica:** `evaluations/quality-rubric.md`, `evaluations/activation-cases.md`, `evaluations/test-suite.md`

## Independencia y Colaboración Opcional

Esta skill funciona de manera **100 % autónoma** sin requerir `aivora-knowledge-builder`, `aivora-rule-builder` ni `aivora-skill-builder`. Si el entorno dispone de esas skills complementarias:
- Puede delegar la extracción profunda de conocimiento de repositorio a `aivora-knowledge-builder` y la formalización de políticas complejas a `aivora-rule-builder`, entregando el alcance y validando que las referencias devueltas sean relativas y compatibles.
- Nunca entra en llamadas recursivas ni bloquea la entrega si las otras skills no están instaladas: genera localmente el conocimiento o reglas esenciales que el arquetipo necesita para operar.

## Restricciones No Negociables

- No inventes campos de contrato incompatibles con Aivora v1.0.0; documenta en Markdown cualquier metadato sin representación estructurada.
- No simules debate, consenso ni revisión independiente entre múltiples agentes cuando solo un agente adopte perspectivas secuencialmente.
- No declares mejoras de calidad o compatibilidad con clientes no probados sin evidencia verificable.
- Si generas múltiples arquetipos independientes, entrega un directorio raíz válido (`<slug>/ARCHETYPE.md`) por cada recurso.
