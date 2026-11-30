---
name: consolidate-knowledge
description: Workflow para eliminar redundancia documental, dividir documentos monolíticos y optimizar índices de navegación para recuperación contextual rápida (Progressive Disclosure).
version: 1.0.0
---

# Workflow: CONSOLIDATE / OPTIMIZE — Consolidación y Optimización Contextual

## Referencias a Cargar

- `references/archetypes/knowledge-architect.md`, `references/knowledge/knowledge-modeling.md`, `references/knowledge/indexing.md`
- `references/rules/reuse-first.md`

## Pasos Operativos

1. **Auditar redundancia y monolitos:** Detectar hechos repetidos en varios archivos, documentos extensos que mezclan referencia + explicación + guías y enlaces rotos.
2. **Establecer Single Source of Truth:** Elegir una única ubicación autorizada para cada contrato o capacidad y sustituir copias por enlaces relativos.
3. **Modularizar y crear/afinar índices:** Separar en submódulos reutilizables y construir índice principal + índice por actividad para minimizar tokens cargados por consulta.
4. **Preservar identidad e historial:** Conservar `slug`, no fusionar módulos homónimos de namespaces distintos automáticamente y registrar los cambios en `CHANGELOG.md`.
5. **Validar recuperación:** Comprobar que una consulta típica llega al dato exacto en 1–2 lecturas sin cargar todo el directorio.
