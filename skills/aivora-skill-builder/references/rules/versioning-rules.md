# Reglas de Versionado Semántico y CHANGELOG

- **Obligatoriedad:** Obligatoria.

## Criterios de Incremento SemVer (`MAJOR.MINOR.PATCH`)
- **PATCH (`1.0.0 → 1.0.1`):** Correcciones de redacción, aclaraciones, corrección de referencias rotas o ajustes compatibles que no alteran el alcance ni el contrato.
- **MINOR (`1.0.0 → 1.1.0`):** Nuevas capacidades, nuevos workflows, arquetipos, reglas, conocimiento o ejemplos compatibles hacia atrás.
- **MAJOR (`1.0.0 → 2.0.0`):** Cambios incompatibles en comportamiento, eliminación de capacidades, cambio de estructura o nuevos requisitos obligatorios.
- **Pre-release (`2.0.0-beta.1`):** Versiones experimentales previas a estabilización.

> **Importante:** Una modificación en Markdown puede cambiar drásticamente el comportamiento de un agente; evalúa siempre el **impacto funcional real**, no solo el tipo de archivo.

## Reglas de Inmutabilidad e Historial
1. Nunca sobrescribas una versión ya publicada con contenido distinto.
2. Mantén sincronizada la versión en `SKILL.md` (`metadata.version`), `aivora.json` (`version`) y `CHANGELOG.md`.
3. En `CHANGELOG.md`, ordena de la versión más reciente a la más antigua, usa fecha real `YYYY-MM-DD`, no dejes categorías vacías en versiones publicadas y evita descripciones vagas ("mejoras generales").
4. La publicación efectiva de la nueva versión la confirma siempre el propietario en Aivora.
