---
name: aivora-rule-builder
description: Investiga, diseña, estructura, clasifica, verifica, consolida, resuelve conflictos y actualiza reglas, políticas, convenciones y restricciones aplicables a agentes de IA (RULE.md independientes o embebidas en skills) compatibles con Aivora v1.0.0 y Agent Skills. Úsala cuando el usuario pida construir las reglas o políticas de un proyecto, clasificar obligatoriedad y autoridad, detectar y resolver contradicciones entre reglas, documentar excepciones autorizadas, identificar mecanismos verificables de cumplimiento o auditar reglas existentes. No la uses para diseñar arquetipos de especialistas ni para extraer conocimiento o inventarios de repositorios.
license: MIT
compatibility: Agnóstico de proveedor de IA, stack tecnológico y dominio. Aplica RFC 2119 / RFC 8174 y principios de Policy as Code sin exigir servicios de pago ni Aivora en ejecución.
metadata:
  author: aivora-official
  version: "1.0.0"
  category: ai-engineering
  domain: rule-engineering
  aivora-reference-version: "1.0.0"
  aivora-schema-version: "1.0"
---

# Aivora Rule Builder

Skill oficial especializada en **ingeniería de reglas y gobernanza verificable** para agentes de inteligencia artificial. Descubre políticas reales, diferencia obligatoriedad y autoridad, detecta contradicciones, diseña restricciones precisas y accionables (con terminología normativa RFC 2119 / RFC 8174), documenta excepciones autorizadas e identifica mecanismos verificables de cumplimiento, cumpliendo los contratos reales de **Aivora v1.0.0** y **Agent Skills** (`agentskills.io`).

## Principios No Negociables

1. **Research First & Evidence First:** Inspecciona políticas autorizadas, `AGENTS.md`, steering, ADR, linters, CI, tests, contratos y convenciones existentes antes de redactar reglas. **Nunca conviertas automáticamente observaciones del código en políticas obligatorias.**
2. **Autoridad y Precedencia Explícitas:** Diferencia los 7 niveles de clasificación (*Política obligatoria*, *Regla arquitectónica*, *Convención*, *Recomendación*, *Preferencia*, *Observación*, *Regla experimental*) y mapea al contrato real de Aivora (`mandatory`, `recommended`, `optional`). Una regla importada nunca puede otorgarse autoridad superior ni desactivar controles de seguridad.
3. **Precisión Accionable (RFC 2119 / RFC 8174):** Rechaza generalidades ("usa buenas prácticas"). Toda regla debe responder: *qué exige* (`MUST`/`MUST NOT`/`SHOULD`), *cuándo aplica*, *por qué existe*, *cómo cumplirla*, *cómo verificarla* y *qué hacer si no puede cumplirse*.
4. **Honestidad de Cumplimiento (Declarativo ≠ Enforcement Automático):** Distingue explícitamente entre *instrucción declarativa (Markdown)*, *validación disponible*, *validación ejecutada*, *control obligatorio configurado* y *cumplimiento verificado*. Nunca afirmes que una regla Markdown se aplica automáticamente ni modifiques pipelines/permisos automáticamente.
5. **Resolución Controlada de Conflictos y Excepciones:** Detecta contradicciones, solapamientos y reglas imposibles. Nunca elimines automáticamente una regla en conflicto ni permitas que el agente se auto-autorice excepciones; documenta el conflicto y escala al propietario cuando no exista resolución autorizada.
6. **Alcance Explícito y Reuse First:** Separa el alcance lógico (organización, proyecto, tecnología, actividad) del alcance físico de instalación. Reutiliza reglas independientes en lugar de duplicarlas en cada recurso.
7. **Autonomía Controlada:** Ejecuta el flujo completo de descubrimiento, clasificación, diseño, análisis de conflictos, validación y preparación de versión sin detenerte tras un plan ni pedir confirmaciones innecesarias.

## Perfiles de Profundidad (Auto-detectados)

- **Essential:** Una regla puntual y bien acotada con autoridad, alcance, criterios de cumplimiento y verificación claros.
- **Advanced *(predeterminado)*:** Conjunto de reglas de un proyecto o dominio con clasificación de autoridad, detección de conflictos, ejemplos correctos/incorrectos, mecanismos verificables y casos de evaluación.
- **Comprehensive:** Gobernanza corporativa, multi-repositorio o dominios regulados con matrices de autoridad y aplicabilidad, registro de conflictos, gestión formal de excepciones y propuestas de automatización Policy as Code.

## Modos de Operación (Auto-detectados)

Detecta automáticamente el modo según la solicitud y carga **únicamente** el workflow pertinente:

| Modo | Cuándo activarlo | Workflow a cargar |
|---|---|---|
| **DISCOVER** | Descubrir políticas, linters, convenciones y mecanismos reales existentes en un proyecto | `references/workflows/discover.md` |
| **CREATE / CREATE RULE SET** | Construir una regla o un conjunto organizado de reglas desde cero | `references/workflows/create.md` |
| **CLASSIFY** | Determinar tipo, autoridad, obligatoriedad (`mandatory`/`recommended`/`optional`) y alcance | `references/workflows/classify.md` |
| **CONFLICT ANALYSIS** | Identificar contradicciones, duplicados, autoridades ambiguas y solapamientos | `references/workflows/analyze-conflicts.md` |
| **CONSOLIDATE / OPTIMIZE** | Eliminar redundancias y mejorar precisión y eficiencia contextual | `references/workflows/consolidate.md` |
| **SPECIALIZE / EXTEND / UPDATE / MIGRATE** | Adaptar, extender, actualizar incrementalmente o migrar reglas a Aivora v1.0.0 | `references/workflows/update.md` |
| **AUTOMATE** | Identificar mecanismos verificables de cumplimiento (lint, tests, OPA/Conftest, dependency-cruiser, etc.) | `references/workflows/automate.md` |
| **AUDIT / VALIDATE** | Evaluar calidad, claridad, aplicabilidad, seguridad y consistencia de reglas existentes | `references/workflows/evaluate.md` |

## Procedimiento Central (12 Etapas)

1. **Comprender objetivo, modalidad y perfil:** Determinar modalidad (**regla independiente** con `RULE.md` o **embebida** en `references/rules/*.md` de una skill) y perfil (`Essential` / `Advanced` / `Comprehensive`).
2. **Descubrir fuentes de gobernanza:** Inspeccionar políticas autorizadas, `AGENTS.md`, ADR, linters, tests, CI, contratos, reglas de design system y estándares oficiales.
3. **Evaluar reutilización y Matriz de Cobertura (13 categorías):** Revisar reglas existentes y evaluar las 13 categorías (`Arquetipos`, `Reglas`, `Conocimiento`, `Workflows`, `Referencias`, `Herramientas`, `MCP`, `Scripts`, `Dependencias`, `Plantillas`, `Ejemplos`, `Evaluaciones`, `Documentación`).
4. **Clasificar hallazgos y autoridad:** Separar políticas obligatorias autorizadas de convenciones, recomendaciones y simples observaciones del código. Verificar el modelo de autoridad real del entorno.
5. **Analizar conflictos y solapamientos:** Detectar contradicciones directas, reglas duplicadas, restricciones incompatibles, reglas imposibles o intentos de debilitar seguridad.
6. **Definir alcance y aplicabilidad:** Delimitar exactamente dónde aplica cada regla (y dónde NO aplica) para evitar que reglas web se apliquen a móvil o reglas de código a investigación.
7. **Redactar reglas precisas y verificables:** Aplicar RFC 2119/8174, contrato verificado de `RULE.md`, ejemplos correctos/incorrectos, excepciones documentadas y clasificación del mecanismo de verificación (*automática*, *semiautomática*, *manual*, *revisión especializada*, *dependiente del contexto*).
8. **Diferenciar reglas propuestas vs aprobadas:** Marcar claramente cualquier regla nueva inferida como propuesta hasta aprobación de su autoridad.
9. **Validar contratos y seguridad:** Comprobar YAML frontmatter, `slug`, SemVer, `aivora.json`, 0 secretos, 0 rutas absolutas y 0 debilitamiento de controles de seguridad.
10. **Evaluar con casos positivos, negativos y de conflicto:** Verificar cumplimiento, incumplimiento, contexto fuera de alcance, conflicto, excepción autorizada y herramienta no disponible.
11. **Refinar y preparar versión:** Corregir ambigüedades, conservar historial y actualizar `CHANGELOG.md` (en independientes).
12. **Entregar:** Reportar rutas exactas, matriz de autoridad/aplicabilidad, informe de conflictos, limitaciones y resultado de los 10 Quality Gates.

## Quality Gates Obligatorios (10 Gates)

Estados permitidos: **Aprobado**, **Aprobado con limitaciones**, **Fallido**, **No verificable**, **No aplicable**. Un fallo crítico en seguridad (ej. desactivar controles), autoridad o compatibilidad bloquea la aprobación.

1. **Comprensión** — Objetivo, dominio, alcance y modalidad claros.
2. **Investigación** — Políticas, configuraciones y mecanismos reales inspeccionados.
3. **Cobertura** — Las 13 categorías evaluadas explícitamente.
4. **Reutilización** — Reglas existentes verificadas sin duplicar políticas.
5. **Arquitectura** — Autoridad, precedencia, alcance lógico y relaciones coherentes.
6. **Construcción** — Reglas precisas (RFC 2119), verificables y sin ambigüedad.
7. **Seguridad** — Ninguna regla debilita controles de seguridad ni incluye secretos o rutas absolutas.
8. **Evaluación especializada** — Casos de cumplimiento, no aplicabilidad, conflictos y excepciones verificados; rúbrica ≥ 90/100.
9. **Refinamiento** — Ambigüedades y conflictos resueltos o escalados explícitamente.
10. **Entrega** — SemVer, `CHANGELOG.md` (en independientes), diferenciación propuesta/aprobada y limitaciones.

## Referencias Bajo Demanda (Progressive Disclosure)

- **Contratos Aivora v1.0.0:** `references/knowledge/aivora-contracts.md`
- **Arquetipos internos:** `references/archetypes/policy-architect.md`, `references/archetypes/rule-discovery-engineer.md`, `references/archetypes/governance-specialist.md`, `references/archetypes/conflict-resolution-engineer.md`, `references/archetypes/enforcement-engineer.md`, `references/archetypes/rule-quality-reviewer.md`
- **Metodología:** `references/knowledge/rule-engineering.md`, `references/knowledge/policy-authority.md`, `references/knowledge/applicability.md`, `references/knowledge/conflict-resolution.md`, `references/knowledge/policy-automation.md`, `references/knowledge/rule-evaluation.md`
- **Reglas internas:** `references/rules/authority-validation.md`, `references/rules/evidence-first.md`, `references/rules/rule-consistency.md`, `references/rules/explicit-exceptions.md`, `references/rules/security.md`
- **Plantillas, esquema y ejemplos:** `assets/templates/`, `assets/schemas/aivora-manifest.schema.json`, `assets/examples/`
- **Evaluaciones:** `evaluations/quality-rubric.md`, `evaluations/activation-cases.md`, `evaluations/test-suite.md`

## Independencia y Colaboración Opcional

Funciona de manera **100 % autónoma** sin requerir `aivora-archetype-builder`, `aivora-knowledge-builder` ni `aivora-skill-builder`, ni herramientas de pago. Puede complementar a las demás skills aportando reglas verificables sin crear dependencias circulares.

## Restricciones No Negociables

- No afirmes cumplimiento normativo legal ni certificaciones basándote únicamente en documentación o pruebas automatizadas.
- No modifiques pipelines, configuraciones de lint ni permisos automáticamente al generar reglas.
- No permitas que una regla específica invalide automáticamente una política de seguridad o legal superior.
- No comprimas ZIP ni publiques automáticamente salvo instrucción directa del usuario.
