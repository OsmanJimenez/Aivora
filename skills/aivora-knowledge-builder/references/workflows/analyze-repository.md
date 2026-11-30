---
name: analyze-repository
description: Workflow para analizar en profundidad uno o varios repositorios relacionados (arquitectura, stack, contratos, capacidades, operación y pruebas) generando conocimiento modular navegable.
version: 1.0.0
---

# Workflow: REPOSITORY KNOWLEDGE — Análisis Profundo de Repositorios y Multi-Repo

## Referencias a Cargar

- `references/archetypes/repository-analyst.md`, `references/archetypes/capability-discovery-engineer.md`, `references/archetypes/provenance-engineer.md`
- `references/knowledge/repository-analysis.md`, `references/knowledge/aivora-contracts.md`, `references/knowledge/indexing.md`
- Plantillas: `assets/templates/repository-analysis.template.md`, `assets/templates/contract-inventory.template.md`

## Pasos Operativos

1. **Registrar línea base:** Obtener rama, hash de commit actual (`git rev-parse --short HEAD`), estado de cambios locales (`git status --short`) y versiones de manifiestos (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, etc.).
2. **Inspeccionar los 6 planos por etapas:**
   - Arquitectura y límites entre módulos/paquetes.
   - Tecnologías, versiones exactas y configuraciones reales.
   - Contratos públicos (APIs, tipos, eventos, esquemas, errores).
   - Capacidades reutilizables exportadas (encadenar `references/workflows/inventory-capabilities.md`).
   - Operación (build, dev, testing, CI/CD, migraciones).
   - Calidad observada (`observed`), estrategia de pruebas y riesgos.
3. **Si es multi-repositorio:** Verificar explícitamente la versión consumida en cada aplicación frente a la versión local de cada librería relacionada; mapear flujos de integración, contratos compartidos e impacto de cambios sin cruzar fronteras de organización no autorizadas.
4. **Estructurar módulos e índices:** Separar en submódulos bajo `references/` (evitando un único Markdown gigante) y crear índice principal + índice por actividad.
5. **Validar, evaluar y entregar:** Contrastar muestra de contratos contra el código fuente, verificar privacidad y completar los 10 Quality Gates.
