---
name: create-team
description: Workflow para diseñar y construir un equipo coordinado de arquetipos diferenciados con matriz de responsabilidades, mapa de colaboración y protocolo de resolución de desacuerdos.
version: 1.0.0
---

# Workflow: CREATE TEAM — Diseño de Equipos Coordinados de Especialistas

Usa este workflow cuando el usuario solicite crear los arquetipos necesarios para un proyecto completo o diseñar un equipo multidisciplinario.

## Referencias a Cargar

- `references/archetypes/collaboration-architect.md`
- `references/knowledge/collaboration-patterns.md`
- `references/knowledge/aivora-contracts.md`
- `assets/templates/team-collaboration.template.md`, `assets/templates/responsibility-matrix.template.md`

## Pasos Operativos

1. **Descubrimiento integral del proyecto o dominio:** Ejecutar los pasos de `references/workflows/discover.md` para identificar disciplinas reales, brechas y recursos reutilizables.
2. **Dimensionar el equipo sin inflación ni omisiones:**
   - Seleccionar solo especialistas con decisiones y entregables diferenciados.
   - Separar explícitamente roles de creación/propuesta y roles de verificación/auditoría cuando el riesgo del dominio lo justifique.
3. **Construir la Matriz de Responsabilidades:**
   - Listar especialistas indispensables, recomendados y opcionales.
   - Usar matriz RACI solo si aporta claridad sobre entregables compartidos.
4. **Construir cada arquetipo:**
   - Si son recursos independientes: generar **un directorio raíz válido (`<slug>/ARCHETYPE.md`) por cada arquetipo**, declarando sus `collaborators` y dependencias en `aivora.json`. No asumir importación conjunta en un solo ZIP.
   - Si son embebidos en una skill existente: generar `references/archetypes/<slug>.md` para cada rol y actualizar las referencias en `SKILL.md`.
5. **Generar el Mapa de Colaboración:**
   - Documentar objetivo compartido, condiciones de activación dinámica, entradas, entregables, secuencia, puntos de revisión, resolución de desacuerdos y criterios de finalización.
   - Explicitar la diferencia entre ejecución secuencial por un solo agente y delegación real con subagentes (sin simular debates ficticios).
   - No crear una nueva skill automáticamente a menos que el usuario la haya solicitado.
6. **Validar cobertura, conflictos y evaluaciones:** Verificar que no haya solapamientos ni responsabilidades huérfanas, evaluar cada rol y entregar resultados de los 10 Quality Gates.
