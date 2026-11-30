---
name: discover-knowledge
description: Workflow para identificar qué fuentes y módulos de conocimiento necesita un proyecto o dominio, evaluar su autoridad y privacidad, y planificar la taxonomía modular.
version: 1.0.0
---

# Workflow: DISCOVER — Descubrimiento de Fuentes y Módulos de Conocimiento

## Referencias a Cargar

- `references/archetypes/domain-researcher.md`, `references/archetypes/knowledge-architect.md`
- `references/knowledge/research-methodology.md`, `references/rules/privacy.md`

## Pasos Operativos

1. **Delimitar objetivo y dominio:** Identificar si se trata de software (repositorio, librería, multi-repo) o un dominio no-software (normativa, educación, finanzas, operación).
2. **Inventariar fuentes autorizadas:** Listar código, docs, contratos, pruebas, ADR, changelogs, conocimiento existente y fuentes externas autorizadas; evaluar cada una en los 9 criterios (relevancia, autoridad, versión, vigencia, accesibilidad, confianza, licencia, privacidad, restricciones).
3. **Evaluar reutilización y Matriz de Cobertura (13 categorías):** Detectar conocimiento ya existente para actualizar o enlazar en lugar de duplicar.
4. **Proponer taxonomía modular e índices:** Definir qué módulos independientes o embebidos deben construirse y qué índices permitirán recuperación selectiva.
5. **Encadenar ejecución:** Si el usuario pidió construir el conocimiento, continuar directamente al workflow de creación o análisis de repositorio sin detenerse tras el plan.
