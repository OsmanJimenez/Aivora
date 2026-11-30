---
name: create-rules
description: Workflow paso a paso para construir una regla independiente (RULE.md), una regla embebida (references/rules/*.md) o un conjunto organizado de reglas verificables.
version: 1.0.0
---

# Workflow: CREATE / CREATE RULE SET — Construcción de Reglas Verificables

## Referencias a Cargar

- `references/knowledge/aivora-contracts.md`, `references/knowledge/rule-engineering.md`, `references/knowledge/policy-authority.md`, `references/knowledge/applicability.md`
- `references/rules/authority-validation.md`, `references/rules/security.md`
- Plantillas: `assets/templates/rule-minimal.template.md` o `assets/templates/rule-advanced.template.md`

## Pasos Operativos

1. **Determinar modalidad y perfil:** Regla independiente (`<slug>/RULE.md` + `README.md` + `CHANGELOG.md` + `aivora.json`) o embebida (`references/rules/<slug>.md`). Si se generan varias reglas independientes, entrega un directorio raíz válido por cada regla.
2. **Descubrir y evaluar reutilización + Matriz de Cobertura (13 categorías):** Ejecutar descubrimiento previo y verificar reglas existentes reutilizables.
3. **Clasificar autoridad, obligatoriedad y alcance:** Aplicar los 7 niveles de clasificación y mapear a `mandatory`/`recommended`/`optional`; declarar alcance lógico y exclusiones de alcance.
4. **Redactar con precisión RFC 2119/8174:** Responder las 6 preguntas obligatorias, incluir ejemplos correctos e incorrectos, excepciones autorizadas (si existen) y mecanismo real de verificación (diferenciando los 5 niveles de madurez).
5. **Ejecutar análisis de conflictos y evaluación:** Comprobar ausencia de contradicciones con `references/workflows/analyze-conflicts.md` y validar los 7 casos de prueba (`references/knowledge/rule-evaluation.md`).
6. **Diferenciar propuestas vs aprobadas y preparar versión:** Completar `CHANGELOG.md` (en independientes) y reportar los 10 Quality Gates.
