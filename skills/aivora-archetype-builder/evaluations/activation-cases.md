# Casos de Evaluación de Activación — Aivora Archetype Builder

Estos escenarios evalúan cuándo **debe** y cuándo **no debe** activarse `aivora-archetype-builder`, evitando colisiones con `aivora-knowledge-builder`, `aivora-rule-builder` y `aivora-skill-builder`.

> Nota: Diferencia siempre **activación esperada** (diseño de descripción) de **activación observada** (prueba real en un cliente específico).

## Casos donde SÍ Debe Activarse

| ID | Tipo | Solicitud del Usuario | Modo Esperado |
|---|---|---|---|
| ACT-01 | Explícita | "Usa Aivora Archetype Builder para crear un arquetipo de arquitecto frontend para este proyecto." | `CREATE` |
| ACT-02 | Implícita | "Crea los arquetipos necesarios para desarrollar este proyecto." | `DISCOVER` → `CREATE TEAM` |
| ACT-03 | Variante de redacción | "Define un equipo de especialistas con sus responsabilidades y límites para auditar nuestro curso universitario." | `CREATE TEAM` |
| ACT-04 | Especialización | "Especializa `software-architect` en un rol de arquitecto de microfrontends sin perder procedencia." | `SPECIALIZE` |
| ACT-05 | Incompleta pero comprensible | "Necesito un rol de QA que sepa cuándo rechazar un PR en este repo." | `CREATE` |
| ACT-06 | Mantenimiento | "Actualiza este arquetipo para cubrir accesibilidad WCAG 2.2 AA y registra el cambio en el changelog." | `UPDATE` |
| ACT-07 | Evaluación | "Evalúa si este arquetipo respeta sus límites cuando le piden cambiar la base de datos." | `EVALUATE` |

## Casos donde NO Debe Activarse (Fuera de Alcance)

| ID | Solicitud del Usuario | Skill Correcta / Acción |
|---|---|---|
| NO-01 | "Construye el conocimiento completo y el catálogo de componentes reutilizables de esta librería." | `aivora-knowledge-builder` |
| NO-02 | "Extrae y clasifica todas las reglas, políticas de autoridad y conflictos de este repositorio." | `aivora-rule-builder` |
| NO-03 | "Crea una Agent Skill completa para automatizar despliegues en Cloudflare Workers." | `aivora-skill-builder` |
| NO-04 | "Arregla el bug de login en `auth.service.ts`." | Tarea directa de desarrollo (ninguna skill builder) |
