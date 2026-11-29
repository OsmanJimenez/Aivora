# Aivora Skill Builder

**Aivora Skill Builder** (`aivora-skill-builder`) es la primera Agent Skill oficial de Aivora. Enseña a cualquier agente de inteligencia artificial (Kiro, Codex, Claude Code, Gemini CLI u otros compatibles con Agent Skills) a **crear, actualizar, validar, migrar y optimizar** skills portables e importables directamente en Aivora.

## ¿Qué problemas resuelve?

- Evita crear skills inconsistentes, monolíticas o con frontmatter YAML inválido.
- Garantiza cumplimiento simultáneo del estándar internacional **Agent Skills** (`agentskills.io`) y de los contratos reales de **Aivora v1.0.0**.
- Estandariza la evolución incremental de skills existentes mediante **Semantic Versioning** y **CHANGELOG.md** (Keep a Changelog).
- Previene errores de importación ZIP (rutas absolutas, colisiones de nombres, secretos expuestos, dependencias mal declaradas).

## Cómo importarla en Aivora

1. Comprime manualmente la carpeta `aivora-skill-builder/` en un archivo `aivora-skill-builder-1.0.0.zip`.
2. Abre Aivora en `http://localhost:4316` y ve a **Importar / Crear → Archivo ZIP**.
3. Selecciona tu organización, inspecciona la previsualización (verás los 4 arquetipos, 4 reglas, 4 documentos de conocimiento y 5 workflows detectados) y confirma la importación.
4. Desde la ficha del recurso, usa el **Asistente de Instalación** para instalarla en los proyectos o agentes que autorices.

## Ejemplos de uso con cualquier agente de IA

- **Crear una skill nueva:**
  > "Utiliza Aivora Skill Builder para crear una skill especializada en desarrollo frontend de este proyecto."
- **Actualizar una skill existente:**
  > "Actualiza esta skill incorporando las nuevas capacidades de la librería de diseño y actualiza su CHANGELOG.md."
- **Validar compatibilidad:**
  > "Valida esta skill y determina si es compatible con Aivora."
- **Migrar una skill externa:**
  > "Adapta esta skill existente a los contratos de Aivora sin perder sus funcionalidades."
- **Optimizar contexto y estructura:**
  > "Optimiza esta skill para reducir instrucciones redundantes aplicando Progressive Disclosure."

## Estructura del Directorio

- `SKILL.md`: Punto de entrada conciso conforme a Agent Skills.
- `README.md`: Guía de uso para personas y equipos.
- `CHANGELOG.md`: Historial de versiones (Keep a Changelog + SemVer).
- `aivora.json`: Manifiesto complementario opcional (JSON Schema `1.0`).
- `references/standards/`: Diferencias claras entre Agent Skills y convenciones de Aivora.
- `references/archetypes/`: Perspectivas especializadas (`skill-architect`, `prompt-engineer`, `content-architect`, `skill-quality-reviewer`).
- `references/knowledge/`: Contratos reales de estructura, metadatos, dependencias y compatibilidad.
- `references/rules/`: Reglas de autoría, portabilidad, seguridad y versionado.
- `references/workflows/`: Procedimientos paso a paso para `CREATE`, `UPDATE`, `VALIDATE`, `MIGRATE` y `OPTIMIZE`.
- `references/validation/`: Checklists reproducibles de compatibilidad y calidad.
- `assets/`: JSON Schema oficial, plantillas reutilizables y ejemplo inicial funcional.
