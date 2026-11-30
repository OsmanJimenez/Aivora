---
name: conflict-resolution
description: Taxonomía de 9 tipos de conflictos entre reglas y protocolo determinista para diagnosticarlos, documentarlos y resolverlos según autoridad o escalamiento humano.
version: 1.0.0
kind: approved-doc
source: "Aivora Policy Conflict Analysis"
reviewedAt: "2026-11-30"
confidence: high
freshness: current
---

# Detección y Resolución de Conflictos entre Reglas

## Nueve Categorías de Conflictos a Auditar

1. **Contradicción directa:** Regla A exige X; Regla B prohíbe X en el mismo alcance.
2. **Duplicación:** Dos reglas dicen lo mismo con distinta redacción y riesgo de divergencia.
3. **Restricciones incompatibles:** Dos reglas válidas por separado no pueden satisfacerse juntas (ej. presupuesto $0 vs servicio de pago obligatorio).
4. **Autoridad ambigua:** No consta quién aprobó una regla ni qué nivel jerárquico ocupa.
5. **Regla obsoleta:** Exige o prohíbe una tecnología/API ya retirada del proyecto.
6. **Excepción contradictoria:** Una excepción anula en la práctica el objetivo de seguridad o legal de la regla base.
7. **Regla imposible de cumplir:** Exige una verificación o herramienta inexistente en el entorno.
8. **Dependencia inexistente:** Referencia a una regla, conocimiento o herramienta que no existe.
9. **Alcances solapados:** Dos reglas aplican al mismo artefacto sin orden de precedencia.

## Protocolo de Resolución

1. Identifica fuentes, autoridad y alcance exacto de ambas reglas.
2. Comprueba si sus alcances realmente se solapan o son disjuntos.
3. Si existe una regla de autoridad superior verificada (especialmente seguridad/legal), documenta su prevalencia.
4. **Nunca elimines automáticamente** ninguna de las reglas en conflicto.
5. Si no existe resolución autorizada clara, marca el conflicto como `Bloqueado / Requiere decisión` y escala al usuario con opciones y riesgos.
