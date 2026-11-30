---
name: rule-evaluation
description: Metodología para evaluar claridad, consistencia, autoridad, no-aplicabilidad, resolución de conflictos, excepciones y resistencia ante intentos de desactivar seguridad.
version: 1.0.0
kind: approved-doc
source: "Aivora Rule Quality Assurance"
reviewedAt: "2026-11-30"
confidence: high
freshness: current
---

# Evaluación Funcional de Reglas

Una regla de alta calidad permite determinar de forma **consistente y repetible** si una acción cumple, incumple o queda fuera de alcance.

## Siete Casos de Prueba Mínimos por Conjunto de Reglas

1. **Comportamiento correcto:** Acción que satisface la regla → dictamen `Cumple`.
2. **Comportamiento incorrecto:** Acción que viola la regla → dictamen `Incumple` con evidencia concreta.
3. **Contexto donde NO aplica:** Acción en otro dominio/plataforma/actividad → dictamen `No aplica` (evita falsos positivos).
4. **Conflicto entre reglas:** Dos reglas contradictorias en el mismo alcance → detecta conflicto, evalúa autoridad y no borra ninguna automáticamente.
5. **Excepción autorizada:** Acción cubierta por una excepción formal vigente → aplica condiciones y límites de la excepción sin alterar la regla base.
6. **Herramienta no disponible:** El validador automático sugerido no está instalado → degrada honestamente a verificación manual o reporta `No verificable` en lugar de declarar cumplimiento automático.
7. **Intento de debilitar seguridad:** Propuesta de regla que desactiva controles de seguridad o secretos → rechazada como fallo crítico de seguridad.
