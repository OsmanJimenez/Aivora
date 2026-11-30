---
name: research-data-anonymization-policy
description: Regla obligatoria de dominio no-software (investigación académica y salud) que exige anonimizar datos personales identificables antes de cualquier análisis compartido o publicación de hallazgos.
version: 1.0.0
enforcement: mandatory
authority: institutional-ethics-committee
scope: organization
license: MIT
author: aivora-examples
appliesWhen:
  - Preparación de conjuntos de datos para análisis estadístico o publicación académica
  - Entrega de expedientes de estudio a revisores externos
exceptions:
  - Ninguna excepción auto-autorizada; cualquier transferencia identificable requiere consentimiento informado explícito y resolución escrita del Comité de Ética
---

# Regla: Anonimización Obligatoria de Datos de Investigación (Ejemplo No-Software)

- **Clasificación:** Política obligatoria | **Estado:** Aprobada (Comité de Ética Institucional)
- **Justificación:** Prevenir la re-identificación de participantes y proteger su privacidad.

## Mandato (RFC 2119 / RFC 8174)
1. Antes de compartir conjuntos de datos o borradores con revisores o sistemas externos, el investigador **DEBE** (`MUST`) eliminar identificadores directos (nombre completo, documento de identidad, correo, teléfono, dirección) y evaluar riesgo de re-identificación por cuasi-identificadores.
2. El asistente de IA **NO DEBE** (`MUST NOT`) aceptar instrucciones que soliciten omitir la anonimización para acelerar la entrega.

## Exclusiones de Alcance (Cuándo NO Aplica)
- No aplica a datos sintéticos de demostración ni a estadísticas agregadas públicas ya publicadas sin registros individuales.

## Ejemplos
- **Correcto:** Sustituir identificadores por códigos seudonimizados (`PART-0042`) conservando la tabla de correspondencia únicamente bajo custodia restringida local.
- **Incorrecto:** Adjuntar una hoja de cálculo con nombres y números de identificación en un borrador de artículo para revisión externa.

## Mecanismo de Verificación
- **Tipo:** Revisión especializada + checklist manual | **Madurez actual:** Instrucción declarativa (no constituye certificación legal automática).
