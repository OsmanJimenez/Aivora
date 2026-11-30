---
name: update-archetype
description: Workflow para actualizar, optimizar o migrar un arquetipo existente preservando identidad, capacidades vigentes, compatibilidad con Aivora v1.0.0 e historial en CHANGELOG.md.
version: 1.0.0
---

# Workflow: UPDATE / OPTIMIZE / MIGRATE — Evolución Incremental de Arquetipos

Usa este workflow para actualizar un arquetipo ante cambios del dominio, optimizar su eficiencia contextual o migrar un arquetipo externo a los contratos de Aivora v1.0.0.

## Referencias a Cargar

- `references/knowledge/aivora-contracts.md`
- `references/rules/specialization.md`
- `references/rules/evaluation.md`

## Pasos Operativos

1. **Leer estado actual e historial:** Identificar `slug`, versión actual, `CHANGELOG.md`, `aivora.json` y referencias asociadas. Nunca alterar el `slug` durante una actualización.
2. **Investigar cambios reales del dominio o contrato:**
   - En `UPDATE`: detectar nuevas competencias, reglas incorporadas, conocimiento obsoleto o cambios en tecnologías/estándares.
   - En `OPTIMIZE`: detectar redundancias, párrafos genéricos sin criterio operativo o exceso de conocimiento incrustado que debe moverse a `references/`.
   - En `MIGRATE`: mapear campos del formato externo a los campos verificados de `ARCHETYPE.md` y `aivora.json` sin inventar contratos.
3. **Evaluar impacto sobre consumidores y colaboradores:** Determinar qué skills, equipos o arquetipos relacionados se ven afectados. No reconstruir todos los arquetipos relacionados si solo cambia una responsabilidad puntual.
4. **Aplicar cambios preservando capacidades vigentes:**
   - Mantener intactas las responsabilidades, criterios y restricciones que siguen vigentes.
   - Determinar bump SemVer real: `PATCH` (clarificaciones/correcciones), `MINOR` (nuevas competencias compatibles), `MAJOR` (cambio de alcance o eliminación de responsabilidades previas).
5. **Ejecutar regresiones y actualizar historial:**
   - Re-evaluar casos previos y añadir casos para los cambios nuevos.
   - Actualizar `CHANGELOG.md` (en independientes) o el `CHANGELOG.md` de la skill propietaria (en embebidos) con fecha real y cambios concretos.
   - Verificar consistencia exacta de versión entre `ARCHETYPE.md`, `aivora.json` y `CHANGELOG.md`.
