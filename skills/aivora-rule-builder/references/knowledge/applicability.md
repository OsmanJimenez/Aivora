---
name: applicability
description: Modelo de alcance lógico (organización, proyecto, tecnología, actividad) diferenciado del alcance físico de instalación para evitar aplicación indebida de reglas entre contextos.
version: 1.0.0
kind: approved-doc
source: "Aivora Rule Scoping Architecture"
reviewedAt: "2026-11-30"
confidence: high
freshness: current
---

# Aplicabilidad y Alcance de Reglas

## Alcance Lógico vs. Alcance Físico de Instalación

- **Alcance físico (Aivora `InstallationScope`):** dónde se instala el archivo (`library`, `project`, `organization`, `global`).
- **Alcance lógico (`RULE.md` `scope` + `appliesWhen`):** en qué contexto real la regla gobierna decisiones (`general-library`, `organization`, `project`, `repository`, `technology`, `module`, `activity`, `skill`, `archetype`, `tool`).

Nunca confundas ambos: una regla instalada globalmente en un cliente puede tener alcance lógico restringido exclusivamente a proyectos Angular o únicamente a tareas de despliegue.

## Condiciones Positivas y Negativas de Aplicabilidad

Toda regla bien diseñada declara:
- **Aplica cuando (`appliesWhen`):** condiciones concretas de disparo.
- **No aplica cuando (sección Markdown `## Exclusiones de Alcance`):** contextos donde la regla permanece inactiva (ej. una regla de UI web no aplica a scripts CLI ni a investigación documental).
