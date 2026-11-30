---
name: <slug-de-la-regla>
description: <Descripción inequívoca de la restricción, su autoridad, alcance y criterios verificables.>
version: 1.0.0
enforcement: mandatory
authority: <autoridad-verificada>
scope: <project | organization | repository | technology | module | activity>
license: MIT
author: <autor-o-equipo>
appliesWhen:
  - <Condición positiva de aplicación 1>
  - <Condición positiva de aplicación 2>
exceptions:
  - <Excepción autorizada con referencia a autoridad y vigencia, o "Ninguna">
technologies:
  - <Tecnología aplicable (omitir si es agnóstica o dominio no-software)>
---

# Regla: <Nombre Visible>

- **Clasificación (7 niveles):** Política obligatoria | Regla arquitectónica | Convención | Recomendación | Preferencia | Observación | Regla experimental
- **Estado de aprobación:** Aprobada (`<fuente-autorizada>`) | Propuesta (pendiente de aprobación)
- **Justificación:** <Por qué existe y qué riesgo mitiga>

## Mandato (RFC 2119 / RFC 8174)
1. **Comportamiento requerido:** El agente **DEBE** (`MUST`) ...
2. **Comportamiento prohibido:** El agente **NO DEBE** (`MUST NOT`) ...

## Exclusiones de Alcance (Cuándo NO Aplica)
- No aplica durante <contexto fuera de alcance 1>.

## Ejemplos
- **Correcto:** <Ejemplo concreto que cumple la regla>.
- **Incorrecto:** <Ejemplo concreto que viola la regla>.

## Mecanismo de Verificación y Consecuencia
- **Tipo de verificación:** Automática | Semiautomática | Manual | Revisión especializada | Dependiente del contexto
- **Nivel de madurez real:** Instrucción declarativa | Validación disponible | Validación ejecutada | Control obligatorio configurado | Cumplimiento verificado
- **Evidencia requerida:** <Qué artefacto o salida demuestra cumplimiento>
- **Consecuencia del incumplimiento / Escalamiento:** <Bloqueo de revisión o escalamiento al propietario>
