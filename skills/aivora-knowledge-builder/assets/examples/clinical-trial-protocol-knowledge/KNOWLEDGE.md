---
name: clinical-trial-protocol-knowledge
description: Módulo de conocimiento de dominio no-software (investigación clínica) sobre estructura de protocolos, trazabilidad de enmiendas y criterios de elegibilidad con procedencia verificable.
version: 1.0.0
kind: approved-doc
source: "ICH E6(R3) Good Clinical Practice Guidelines (referencia pública)"
dependencyVersion: "E6(R3)"
reviewedAt: "2026-11-30"
confidence: high
freshness: current
license: MIT
author: aivora-examples
---

# Conocimiento: Estructura y Trazabilidad de Protocolos Clínicos (Ejemplo No-Software)

Este ejemplo demuestra cómo **Aivora Knowledge Builder** modela conocimiento verificable fuera del desarrollo de software, usando taxonomía propia del dominio y procedencia explícita.

## Índice por Actividad
| Necesidad | Sección |
|---|---|
| Verificar requisitos mínimos de un protocolo | `## Componentes Esenciales del Protocolo` |
| Auditar control de cambios de enmiendas | `## Trazabilidad de Enmiendas` |

## Componentes Esenciales del Protocolo (`approved-doc`)
- **Objetivos y criterios de valoración (endpoints):** Deben diferenciar endpoints primarios y secundarios medibles antes de iniciar reclutamiento *(Fuente: ICH E6(R3), sección Protocol Design)*.
- **Criterios de inclusión y exclusión:** Deben formularse con umbrales objetivos verificables para evitar sesgos de selección.
- **Gestión de privacidad:** Todo registro derivado para análisis debe mantenerse anonimizado/seudonimizado; prohibido incluir datos personales identificables de participantes.

## Trazabilidad de Enmiendas
- Cada enmienda sustancial requiere número de versión secuencial, fecha efectiva, justificación documentada y registro de aprobación del comité de ética antes de su aplicación.

## Vigencia y Política de Actualización
- **Disparador de revisión:** Publicación de nueva revisión regulatoria ICH o actualización de la normativa sanitaria local aplicable.
