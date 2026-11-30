---
name: source-provenance
description: Regla obligatoria que exige conservar referencias precisas (fuente, archivo relativo, símbolo, versión/commit y fecha) para todo conocimiento relevante.
version: 1.0.0
enforcement: mandatory
authority: aivora-knowledge-builder
scope: skill
appliesWhen:
  - Creación o actualización de módulos de conocimiento, catálogos de capacidades y contratos
exceptions:
  - Definiciones generales de glosario de dominio público pueden citar su estándar de referencia en lugar de archivo/commit
---

# Regla: Procedencia Exacta de Fuentes

## Mandato (RFC 2119)

1. Todo módulo `KNOWLEDGE.md` **DEBE** (`MUST`) declarar en su frontmatter `kind`, `source`, `reviewedAt`, `confidence` y `freshness`, además de `repository`, `commit` y `dependencyVersion` cuando provenga de código o librerías.
2. Las referencias internas **DEBEN** (`MUST`) apuntar a ubicaciones relativas concretas (archivo y símbolo/sección) en lugar de citar genéricamente un repositorio completo cuando el detalle exista.
3. El agente **NO DEBE** (`MUST NOT`) copiar indiscriminadamente bloques extensos de código fuente; debe extraer contratos, resúmenes estructurados y ejemplos mínimos verificados.
