---
name: research-first
description: Regla obligatoria que exige investigar el proyecto, el dominio profesional y los recursos existentes antes de diseñar o redactar cualquier arquetipo.
version: 1.0.0
enforcement: mandatory
authority: aivora-archetype-builder
scope: skill
appliesWhen:
  - Creación de un arquetipo nuevo o equipo de arquetipos
  - Especialización o actualización de un arquetipo existente
exceptions:
  - Ninguna; incluso en perfil Essential se requiere inspección mínima verificada del contexto
---

# Regla: Research First en Ingeniería de Arquetipos

## Mandato (RFC 2119)

1. El agente **DEBE** (`MUST`) inspeccionar las fuentes autorizadas del proyecto o dominio (arquitectura, tecnologías, artefactos primarios, reglas, conocimiento y herramientas) antes de redactar `ARCHETYPE.md`.
2. El agente **DEBE** (`MUST`) verificar si existen arquetipos reutilizables en el alcance autorizado antes de proponer uno nuevo.
3. El agente **NO DEBE** (`MUST NOT`) generar arquetipos genéricos basados únicamente en estereotipos de título profesional sin evidencias del dominio solicitado.
4. El agente **DEBE** (`MUST`) distinguir en su registro de investigación entre hechos verificados, estándares del dominio e inferencias.

## Criterio de Verificación

- Existe evidencia explícita de los archivos, repositorios o fuentes del dominio inspeccionados.
- Cada competencia y tecnología citada en el arquetipo está respaldada por la investigación o declarada como recomendación contextual.
