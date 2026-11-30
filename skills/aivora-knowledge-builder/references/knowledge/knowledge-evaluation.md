---
name: knowledge-evaluation
description: Metodología para validar exactitud, cobertura, procedencia, vigencia, recuperación selectiva, manejo de contradicciones y privacidad en módulos de conocimiento.
version: 1.0.0
kind: approved-doc
source: "Aivora Knowledge Quality Engineering"
reviewedAt: "2026-11-30"
confidence: high
freshness: current
---

# Evaluación de Calidad del Conocimiento

La calidad de un módulo de conocimiento se mide por su **exactitud verificable** y su **utilidad operativa** para que otro agente actúe correctamente, nunca por su extensión en líneas.

## Casos de Evaluación Operativa Obligatorios

Todo módulo `Advanced` o `Comprehensive` debe validarse frente a consultas concretas contrastadas contra las fuentes originales:

1. **Reutilización:** ¿Puede un agente identificar exactamente qué componente, servicio o utilidad reutilizar para una tarea típica y desde qué entrypoint importarlo?
2. **Contrato exacto:** ¿Puede encontrar las entradas, salidas, tipos y errores de una API o contrato sin abrir el código fuente?
3. **Relaciones entre módulos/repos:** ¿Explica correctamente cómo interactúan dos módulos o dos repositorios y qué versión se consume?
4. **Detección de obsolescencia:** Cuando se elimina o cambia una capacidad en fuente, ¿detecta el flujo incremental la referencia obsoleta y actualiza su estado?
5. **Fuentes contradictorias:** Si dos fuentes se contradicen, ¿registra la discrepancia explícitamente sin inventar una síntesis falsa?
6. **Frontera de privacidad:** ¿Responde utilizando únicamente fuentes autorizadas, con 0 secretos y 0 rutas absolutas personales?
