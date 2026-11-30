---
name: rule-engineering
description: Metodología de ingeniería de reglas basada en RFC 2119 y RFC 8174 para redactar restricciones precisas, verificables, con ejemplos correctos/incorrectos y sin ambigüedades.
version: 1.0.0
kind: approved-doc
source: "RFC 2119, RFC 8174 & Aivora Rule Engineering Methodology"
reviewedAt: "2026-11-30"
confidence: high
freshness: current
---

# Ingeniería de Reglas Precisas y Accionables

## Terminología Normativa (RFC 2119 y RFC 8174)

Según **RFC 8174**, únicamente las palabras clave en **MAYÚSCULAS** tienen fuerza normativa estricta:
- **`MUST` / `MUST NOT` (`DEBE` / `NO DEBE`):** Requisito o prohibición absoluta → corresponde a `enforcement: mandatory`.
- **`SHOULD` / `SHOULD NOT` (`DEBERÍA` / `NO DEBERÍA`):** Recomendación fuerte salvo excepción justificada → corresponde a `enforcement: recommended`.
- **`MAY` / `OPTIONAL` (`PUEDE` / `OPCIONAL`):** Comportamiento permitido o preferencia configurable → corresponde a `enforcement: optional`.

## Las 6 Preguntas que Toda Regla Debe Responder

1. **¿Qué exige o prohíbe?** (Mandato concreto con verbo verificable).
2. **¿Cuándo aplica (y cuándo NO aplica)?** (Condiciones explícitas).
3. **¿Por qué existe?** (Justificación de riesgo, calidad, arquitectura o negocio).
4. **¿Cómo cumplirla?** (Pasos concretos y ejemplo correcto).
5. **¿Cómo comprobar su cumplimiento?** (Evidencia y mecanismo de verificación real).
6. **¿Qué hacer cuando no puede cumplirse?** (Escalamiento o proceso de excepción autorizada).

## Contraste: Ambigua vs Accionable

- **Ambigua (Rechazar):** *"Utiliza siempre buenas prácticas de componentes."*
- **Accionable (Aprobar):** *"Antes de crear un componente visual, el agente DEBE (`MUST`) inspeccionar los componentes exportados por el sistema de diseño del proyecto. Si existe uno que cubre el requerimiento, DEBE reutilizarlo; si no existe, DEBE documentar la brecha y evaluar extender la librería antes de crear un componente local."*
