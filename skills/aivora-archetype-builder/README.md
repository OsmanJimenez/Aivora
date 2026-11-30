# Aivora Archetype Builder

**Aivora Archetype Builder** (`aivora-archetype-builder`) es la Agent Skill oficial de Aivora especializada en investigar, diseñar, construir, especializar, evaluar, reutilizar y actualizar **arquetipos profesionales operativos** y **equipos coordinados de especialistas** para agentes de IA.

## ¿Qué problemas resuelve?

- Evita arquetipos superficiales ("Actúa como un experto senior") sin criterios reales de decisión ni límites claros.
- Traduce disciplinas profesionales (de software o de cualquier otro dominio: finanzas, educación, diseño, ciencia, gestión) en competencias, responsabilidades, entregables, antipatrones y casos de evaluación verificables.
- Garantiza compatibilidad estricta con los contratos reales de **Aivora v1.0.0** (`ARCHETYPE.md` independiente o `references/archetypes/*.md` embebido) y el estándar **Agent Skills** (`agentskills.io`).
- Permite diseñar equipos multidisciplinarios con matrices de responsabilidades y mapas de colaboración sin redundancia artificial ni simulación falsa de debates.

## Cómo importarla en Aivora

1. Comprime la carpeta `aivora-archetype-builder/` en un archivo ZIP (`aivora-archetype-builder-1.0.0.zip`) o impórtala desde directorio local.
2. En Aivora (`http://localhost:4316`), abre **Importar / Crear** y selecciona tu organización.
3. Revisa la previsualización: Aivora detectará automáticamente los arquetipos, reglas, conocimiento y workflows embebidos.
4. Confirma la importación e instálala en los agentes o proyectos autorizados.

## Ejemplos de solicitudes

- **Equipo para un proyecto:**
  > "Crea los arquetipos necesarios para desarrollar este proyecto."
- **Especialista avanzado:**
  > "Crea un arquetipo de arquitecto frontend para este proyecto."
- **Especialización con procedencia:**
  > "Especializa el arquetipo `software-architect` en un `microfrontend-architect` preservando su procedencia."
- **Dominio fuera de software:**
  > "Diseña un equipo de arquetipos para auditar materiales educativos universitarios."
- **Actualización incremental:**
  > "Actualiza este arquetipo incorporando accesibilidad WCAG 2.2 AA y actualiza su CHANGELOG.md."

## Estructura del Directorio

- `SKILL.md`: Orquestador conciso con principios, modos, procedimiento, Quality Gates y Progressive Disclosure.
- `README.md`: Guía de uso, compatibilidad y mantenimiento.
- `CHANGELOG.md`: Historial de versiones (Keep a Changelog + SemVer).
- `aivora.json`: Manifiesto complementario compatible con JSON Schema `1.0`.
- `references/archetypes/`: 5 especialistas internos (`role-architect`, `competency-researcher`, `specialization-engineer`, `collaboration-architect`, `archetype-quality-reviewer`).
- `references/knowledge/`: Metodología de ingeniería de roles, competencias, marcos de decisión, colaboración, evaluación y contratos reales de Aivora v1.0.0.
- `references/rules/`: Reglas de investigación previa, responsabilidad/límites, especialización y evaluación.
- `references/workflows/`: Procedimientos operativos para `discover`, `create`, `create-team`, `specialize`, `update` y `evaluate`.
- `assets/`: Plantillas reutilizables (`templates/`), esquema oficial (`schemas/aivora-manifest.schema.json`) y ejemplos reales en software y dominio educativo (`examples/`).
- `evaluations/`: Rúbrica de 100 puntos, casos de activación y suite de pruebas obligatorias.

## Compatibilidad y Limitaciones

- **Estándares soportados:** Agent Skills (`agentskills.io`) y Aivora `v1.0.0`.
- **Independencia:** Funciona completamente offline y sin depender de `aivora-knowledge-builder`, `aivora-rule-builder` ni `aivora-skill-builder`.
- **Limitación conocida de Aivora v1.0.0:** Aivora no implementa herencia funcional nativa entre arquetipos ni importación de múltiples recursos independientes en un solo ZIP; la skill documenta la especialización y procedencia mediante `dependencies` en `aivora.json` y secciones Markdown estructuradas, y genera un directorio raíz por cada recurso independiente.

## Mantenimiento y Evolución

Para evolucionar esta skill ante cambios en Aivora, Agent Skills o nuevos marcos de competencias:
1. Revisa `CHANGELOG.md` y la versión de referencia (`aivora-reference-version` en `SKILL.md`).
2. Actualiza `references/knowledge/aivora-contracts.md` y `assets/schemas/aivora-manifest.schema.json` si cambian los contratos.
3. Ejecuta los casos de `evaluations/test-suite.md` y `evaluations/activation-cases.md`.
4. Incrementa la versión SemVer de forma consistente en `SKILL.md`, `aivora.json` y `CHANGELOG.md`.
