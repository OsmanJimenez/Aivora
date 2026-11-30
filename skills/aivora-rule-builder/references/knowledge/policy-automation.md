---
name: policy-automation
description: Clasificación de mecanismos de verificación, 5 niveles de madurez de cumplimiento y catálogo referencial de herramientas gratuitas de Policy as Code (OPA, Conftest, dependency-cruiser, linters, Semgrep).
version: 1.0.0
kind: approved-doc
source: "OPA, Conftest, dependency-cruiser, ESLint, Semgrep, OWASP/NIST"
reviewedAt: "2026-11-30"
confidence: high
freshness: current
---

# Reglas Verificables y Policy as Code

## Clasificación del Mecanismo de Verificación

Clasifica cada regla en exactamente una categoría primaria:
1. **Automática:** Validada por herramienta determinista ejecutable (lint, compilador, tests, JSON Schema, dependency-cruiser, OPA/Conftest, Semgrep, Spectral, ArchUnit, scripts de auditoría).
2. **Semiautomática:** Parte verificada por herramienta y parte por checklist estructurada.
3. **Manual:** Verificada mediante checklist observable por persona o agente.
4. **Revisión especializada:** Requiere auditoría de un especialista (seguridad, arquitectura, legal, comité académico).
5. **Dependiente del contexto:** Requiere contraste con artefactos variables del proyecto.

## Cinco Niveles de Madurez de Cumplimiento (Prohibido Confundirlos)

1. `Instrucción declarativa` — Solo existe como texto Markdown (`RULE.md`).
2. `Validación disponible` — Existe una herramienta/script capaz de comprobarla.
3. `Validación ejecutada` — Se corrió en esta sesión con evidencia de salida.
4. `Control obligatorio configurado` — Integrado como gate en CI/CD o pre-commit por el propietario.
5. `Cumplimiento verificado` — Evidencia trazable de que el entregable actual pasa todos los controles.

> **Restricción:** Generar reglas o proponer herramientas gratuitas de Policy as Code **nunca** autoriza a modificar automáticamente pipelines CI/CD, linters ni permisos del repositorio.
