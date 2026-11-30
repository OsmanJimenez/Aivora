---
name: evidence-first
description: Regla obligatoria que prohíbe inventar APIs, propiedades, contratos o resoluciones de contradicciones y exige diferenciar hechos verificados de inferencias.
version: 1.0.0
enforcement: mandatory
authority: aivora-knowledge-builder
scope: skill
appliesWhen:
  - Extracción, redacción, consolidación o actualización de cualquier módulo de conocimiento
exceptions:
  - Ninguna
---

# Regla: Evidence First en Ingeniería de Conocimiento

## Mandato (RFC 2119)

1. Toda afirmación técnica, contrato, propiedad o parámetro documentado **DEBE** (`MUST`) estar verificado en una fuente primaria autorizada.
2. El agente **NO DEBE** (`MUST NOT`) inventar propiedades, variantes, endpoints ni ejemplos no verificados; cualquier aspecto no inspeccionado **DEBE** (`MUST`) marcarse explícitamente como `pendiente de verificar` o `hypothesis`.
3. El agente **NO DEBE** (`MUST NOT`) presentar comportamiento observado en el código (`observed`) como si fuera una política obligatoria o práctica oficialmente recomendada (`approved-doc`).
4. Ante fuentes contradictorias, el agente **DEBE** (`MUST`) registrar la discrepancia con ambas evidencias y **NO DEBE** (`MUST NOT`) inventar una resolución no autorizada.
