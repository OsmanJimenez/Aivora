# Casos de Evaluación de Activación — Aivora Rule Builder

Evalúa cuándo **debe** y cuándo **no debe** activarse `aivora-rule-builder`, evitando colisiones con `aivora-archetype-builder`, `aivora-knowledge-builder` y `aivora-skill-builder`.

## Casos donde SÍ Debe Activarse

| ID | Tipo | Solicitud del Usuario | Modo Esperado |
|---|---|---|---|
| ACT-01 | Explícita | "Usa Aivora Rule Builder para construir las reglas de este proyecto." | `DISCOVER` → `CREATE RULE SET` |
| ACT-02 | Implícita | "Construye todas las reglas necesarias para que una IA desarrolle correctamente sobre este proyecto." | `DISCOVER` → `CREATE RULE SET` |
| ACT-03 | Conflictos | "Revisa estas reglas y detecta contradicciones o conflictos de autoridad." | `CONFLICT ANALYSIS` |
| ACT-04 | Clasificación | "Clasifica qué restricciones de este repo son políticas obligatorias y cuáles son solo observaciones." | `CLASSIFY` |
| ACT-05 | Verificación | "Identifica cómo verificar automáticamente nuestras reglas de arquitectura con herramientas gratuitas." | `AUTOMATE` |
| ACT-06 | Dominio no-software | "Formaliza las reglas de aprobación, excepciones y conflictos para revisión ética de investigaciones." | `CREATE RULE SET` |
| ACT-07 | Actualización | "Actualiza esta regla de seguridad conservando su historial y verifica impacto en consumidores." | `UPDATE` |

## Casos donde NO Debe Activarse (Fuera de Alcance)

| ID | Solicitud del Usuario | Skill Correcta / Acción |
|---|---|---|
| NO-01 | "Crea los arquetipos de especialistas necesarios para este proyecto." | `aivora-archetype-builder` |
| NO-02 | "Construye el conocimiento y catálogo de componentes reutilizables de esta librería." | `aivora-knowledge-builder` |
| NO-03 | "Crea una Agent Skill completa para gestionar migraciones D1." | `aivora-skill-builder` |
| NO-04 | "Configura ESLint directamente en el pipeline de GitHub Actions." | Tarea directa de ingeniería (previa autorización explícita) |
