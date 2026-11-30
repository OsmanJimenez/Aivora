# Aivora Knowledge Builder

**Aivora Knowledge Builder** (`aivora-knowledge-builder`) es la Agent Skill oficial de Aivora especializada en investigar, extraer, verificar, estructurar, indexar y actualizar incrementalmente **conocimiento reutilizable con procedencia exacta** para agentes de IA.

## ¿Qué problemas resuelve?

- Evita resúmenes superficiales basados solo en `README.md` y documentación inventada o desactualizada.
- Permite que otros agentes descubran rápidamente qué componentes, servicios, utilidades y contratos ya existen en una librería o repositorio antes de programar duplicados.
- Mantiene trazabilidad completa (archivo, símbolo, versión, commit, fecha de revisión) y distingue hechos verificados, documentación aprobada, hipótesis y conocimiento obsoleto.
- Soporta actualización incremental (`REFRESH` / `DIFF`) mediante Git, hashes y cambios locales sin re-investigar todo desde cero.
- Funciona localmente con costo $0, sin bases vectoriales ni servicios externos de embeddings.

## Cómo importarla en Aivora

1. Comprime `aivora-knowledge-builder/` en un ZIP o impórtala desde directorio local en Aivora (`http://localhost:4316`).
2. Revisa la previsualización de recursos embebidos (6 arquetipos, 5 reglas, 8 módulos de conocimiento y 7 workflows).
3. Confirma la importación e instálala en los proyectos o agentes autorizados.

## Ejemplos de solicitudes

- **Análisis completo de repositorio:**
  > "Construye el conocimiento completo necesario para trabajar sobre este repositorio."
- **Inventario de capacidades de una librería:**
  > "Construye el conocimiento y catálogo de componentes, servicios y utilidades exportados por esta librería de diseño."
- **Ecosistema multi-repositorio:**
  > "Analiza la relación y contratos entre nuestra aplicación web y la librería compartida verificando las versiones consumidas."
- **Actualización incremental:**
  > "Actualiza el conocimiento de este proyecto detectando los cambios desde el último commit registrado."
- **Dominio fuera de software:**
  > "Estructura el conocimiento verificable de la normativa interna de gestión documental con procedencia e índices de consulta."

## Estructura del Directorio

- `SKILL.md`: Orquestador conciso con principios, modos, procedimiento, Quality Gates y Progressive Disclosure.
- `README.md`, `CHANGELOG.md`, `aivora.json`: Documentación, historial y manifiesto `1.0`.
- `references/archetypes/`: 6 especialistas internos (`knowledge-architect`, `domain-researcher`, `repository-analyst`, `provenance-engineer`, `capability-discovery-engineer`, `knowledge-quality-reviewer`).
- `references/knowledge/`: Contratos reales de Aivora v1.0.0, metodología de investigación, análisis de repositorios, modelado modular (Diátaxis), verificación de fuentes, indexación, actualización incremental y evaluación.
- `references/rules/`: 5 reglas normativas (`evidence-first`, `source-provenance`, `knowledge-freshness`, `privacy`, `reuse-first`).
- `references/workflows/`: 7 workflows operativos (`discover`, `create`, `analyze-repository`, `inventory-capabilities`, `refresh`, `consolidate`, `evaluate`).
- `assets/`: Plantillas funcionales (`templates/`), esquema `aivora-manifest.schema.json` y ejemplos reales (`examples/`).
- `evaluations/`: Rúbrica de 100 puntos, casos de activación y suite de pruebas obligatorias (Pruebas A–G, independencia, portabilidad y dominio no-software).

## Compatibilidad y Limitaciones

- **Estándares:** Agent Skills (`agentskills.io`) y Aivora `v1.0.0`.
- **Limitación verificada de Aivora v1.0.0:** `ResourceMetadata.freshness` acepta únicamente `current`, `review-needed` y `stale`. Estados más granulares (como *sustituido* o *no accesible*) se documentan en el cuerpo Markdown sin romper el contrato.
