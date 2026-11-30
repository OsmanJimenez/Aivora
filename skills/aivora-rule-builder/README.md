# Aivora Rule Builder

**Aivora Rule Builder** (`aivora-rule-builder`) es la Agent Skill oficial de Aivora especializada en investigar, diseñar, clasificar, verificar, consolidar, resolver conflictos y mantener **reglas, políticas, convenciones y restricciones verificables** para agentes de IA.

## ¿Qué problemas resuelve?

- Evita listas genéricas de "buenas prácticas" ambiguas que no permiten decidir si una acción cumple o incumple.
- Impide convertir automáticamente observaciones incidentales del código en políticas obligatorias o permitir que una regla importada debilite controles de seguridad.
- Detecta contradicciones, reglas duplicadas, alcances solapados y excepciones no autorizadas.
- Diferencia con rigor entre instrucciones declarativas Markdown y mecanismos verificables de cumplimiento (lint, tests, Policy as Code).

## Cómo importarla en Aivora

1. Comprime `aivora-rule-builder/` en un ZIP o impórtala desde directorio local en Aivora (`http://localhost:4316`).
2. Revisa la previsualización de recursos embebidos (6 arquetipos, 5 reglas, 7 módulos de conocimiento y 8 workflows).
3. Confirma la importación e instálala en los proyectos o agentes autorizados.

## Ejemplos de solicitudes

- **Conjunto de reglas para un proyecto:**
  > "Construye todas las reglas necesarias para trabajar correctamente sobre este proyecto."
- **Análisis de conflictos:**
  > "Analiza estas reglas y detecta contradicciones, duplicados y conflictos de autoridad."
- **Regla verificable:**
  > "Diseña una regla verificable que impida dependencias circulares y define cómo comprobar su cumplimiento."
- **Dominio fuera de software:**
  > "Formaliza las reglas de aprobación y excepciones para publicaciones académicas o compras institucionales."

## Estructura del Directorio

- `SKILL.md`: Orquestador conciso con principios, 14 modos, procedimiento, Quality Gates y Progressive Disclosure.
- `README.md`, `CHANGELOG.md`, `aivora.json`: Documentación, historial y manifiesto `1.0`.
- `references/archetypes/`: 6 especialistas internos (`policy-architect`, `rule-discovery-engineer`, `governance-specialist`, `conflict-resolution-engineer`, `enforcement-engineer`, `rule-quality-reviewer`).
- `references/knowledge/`: Contratos reales de Aivora v1.0.0, ingeniería de reglas (RFC 2119/8174), autoridad y precedencia, aplicabilidad y alcance, resolución de conflictos, automatización/verificación (OPA, Conftest, dependency-cruiser, linters) y evaluación.
- `references/rules/`: 5 reglas normativas (`authority-validation`, `evidence-first`, `rule-consistency`, `explicit-exceptions`, `security`).
- `references/workflows/`: 8 workflows operativos (`discover`, `create`, `classify`, `analyze-conflicts`, `consolidate`, `automate`, `update`, `evaluate`).
- `assets/`: Plantillas funcionales (`templates/`), esquema `aivora-manifest.schema.json` y ejemplos reales (`examples/`).
- `evaluations/`: Rúbrica de 100 puntos, casos de activación y suite de pruebas obligatorias (Pruebas A–G, independencia, portabilidad y dominio no-software).

## Compatibilidad y Limitaciones

- **Estándares:** Agent Skills (`agentskills.io`), RFC 2119 / RFC 8174 y Aivora `v1.0.0`.
- **Limitación verificada de Aivora v1.0.0:** `ResourceMetadata.enforcement` acepta únicamente `mandatory`, `recommended` y `optional`. La taxonomía extendida de 7 tipos (incluyendo *regla arquitectónica*, *convención*, *preferencia*, *observación* y *experimental*) y el estado *propuesta vs aprobada* se documentan de forma estructurada en el cuerpo Markdown de `RULE.md`.
