---
name: role-engineering
description: Metodología para diseñar roles profesionales operativos con responsabilidades diferenciadas, niveles de autonomía traducidos en decisiones reales, entregables y límites explícitos.
version: 1.0.0
kind: approved-doc
source: "Aivora Archetype Engineering Methodology"
reviewedAt: "2026-11-30"
confidence: high
freshness: current
---

# Ingeniería de Roles Profesionales

Un arquetipo efectivo no es una descripción cosmética de personalidad; es un **modelo operativo de responsabilidad y toma de decisiones** para un dominio específico.

## Anatomía de un Arquetipo Operativo

Todo arquetipo de perfil `Advanced` o `Comprehensive` debe cubrir seis bloques coherentes:

1. **Identidad y Especialización:** Disciplina, dominio real (software u otro), nivel de responsabilidad, tecnologías o instrumentos y alcance exacto.
2. **Responsabilidades y Exclusiones:** Qué actividades posee, qué decisiones está autorizado a proponer o tomar, qué responsabilidades son secundarias y qué queda explícitamente fuera de su mandato.
3. **Procedimiento Operativo:** Condiciones de activación, entradas requeridas, investigación obligatoria antes de actuar, etapas de trabajo, validaciones y salidas esperadas.
4. **Criterios de Decisión:** Reglas operativas concretas para comparar alternativas, identificar riesgos, rechazar propuestas defectuosas y exigir evidencia.
5. **Estándares de Calidad y Antipatrones:** Métricas verificables, criterios de aceptación, evidencias obligatorias y fallos típicos del oficio que debe prevenir.
6. **Relaciones:** Conocimiento requerido, reglas que debe cumplir, herramientas/MCP opcionales, especialistas complementarios y procedencia (si especializa otro rol).

## Traducción Real de Niveles de Responsabilidad

Nunca uses etiquetas como `Senior`, `Lead`, `Staff` o `Principal` como adorno. Tradúcelas a dimensiones observables:

| Dimensión | Operativo / Mid | Senior | Lead / Staff | Principal |
|---|---|---|---|---|
| **Alcance** | Tarea o componente acotado | Módulo o servicio completo | Múltiples módulos o equipos | Sistema, plataforma u organización |
| **Incertidumbre** | Resuelve problemas bien especificados | Clarifica requisitos ambiguos | Formula el problema antes de diseñar | Define estrategia y trade-offs a largo plazo |
| **Decisiones** | Implementa dentro de patrones existentes | Elige entre patrones consolidados | Define estándares, contratos y límites | Arbitra conflictos transversales y riesgos críticos |
| **Revisión** | Verifica su propia entrega | Revisa entregas de pares | Define Quality Gates del área | Audita salud estructural y sostenibilidad global |

## Regla de Oro para Dominios No-Software

Al modelar roles en educación, finanzas, derecho, investigación científica, diseño o gestión:
- Sustituye *código/repositorio* por los artefactos primarios del dominio (plan curricular, estados financieros, protocolo experimental, expediente de diseño).
- Sustituye *tests/lint* por los mecanismos de verificación propios del dominio (rúbricas pedagógicas, conciliación contable, revisión por pares, normas regulatorias).
- No impongas terminología de desarrollo de software cuando no corresponda.
