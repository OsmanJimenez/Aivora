---
name: inventory-capabilities
description: Workflow para construir un catálogo verificado de capacidades reutilizables (componentes, servicios, hooks, pipes, utilidades y contratos públicos) contrastado contra los exports reales del código.
version: 1.0.0
---

# Workflow: CAPABILITY INVENTORY — Catálogo de Capacidades Reutilizables

## Referencias a Cargar

- `references/archetypes/capability-discovery-engineer.md`
- `references/rules/evidence-first.md`, `references/rules/reuse-first.md`
- Plantilla: `assets/templates/capability-catalog.template.md`

## Pasos Operativos

1. **Localizar puntos de entrada públicos:** Inspeccionar `exports` en `package.json`, `public-api.ts`, `index.ts`, barril de módulos o equivalentes del lenguaje.
2. **Separar API pública de implementación interna:** Catalogar como reutilizables únicamente las capacidades efectivamente exportadas; marcar explícitamente cualquier helper interno si se menciona por contexto.
3. **Extraer ficha verificada por capacidad:**
   - Nombre, tipo (componente, servicio, pipe, directiva, hook, función, validador, módulo), propósito.
   - Ruta relativa, entrypoint/módulo de importación, versión.
   - Entradas (props/inputs/parámetros), salidas (eventos/retornos/errores), dependencias y restricciones.
   - Estado (`activo`, `experimental`, `deprecado`) y ejemplo mínimo verificado en código/pruebas.
   - Evidencia exacta (`archivo:símbolo`).
4. **Generar índice por tarea y por componente:** Permitir que un agente responda en segundos *"¿qué componente o utilidad debo reutilizar para X?"*.
5. **Contrastar con código fuente:** Verificar al menos una muestra representativa de firmas y exports para garantizar 0 propiedades inventadas.
