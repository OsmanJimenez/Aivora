---
name: classify-rules
description: Workflow para clasificar reglas según los 7 niveles conceptuales, verificar su autoridad real, mapear a enforcement de Aivora v1.0.0 y construir matrices de autoridad y aplicabilidad.
version: 1.0.0
---

# Workflow: CLASSIFY — Clasificación de Tipo, Autoridad y Alcance

## Referencias a Cargar

- `references/archetypes/governance-specialist.md`, `references/knowledge/policy-authority.md`, `references/knowledge/applicability.md`
- Plantillas: `assets/templates/authority-matrix.template.md`, `assets/templates/applicability-matrix.template.md`

## Pasos Operativos

1. **Identificar fuente y respaldo de autoridad** de cada regla candidata.
2. **Asignar nivel conceptual** (*Política obligatoria*, *Regla arquitectónica*, *Convención*, *Recomendación*, *Preferencia*, *Observación* o *Regla experimental*) y mapear a `mandatory` | `recommended` | `optional`.
3. **Separar estado:** `Aprobada` (respaldada por autoridad vigente) vs `Propuesta` (inferida o nueva).
4. **Generar Matriz de Autoridad y Matriz de Aplicabilidad:** Explicitar exactamente dónde aplica y dónde NO aplica cada regla.
