---
name: create-knowledge
description: Workflow paso a paso para investigar un dominio, tecnología o documentación existente y construir módulos de conocimiento verificables (KNOWLEDGE.md independientes o embebidos).
version: 1.0.0
---

# Workflow: CREATE / DOMAIN RESEARCH / TECHNOLOGY RESEARCH / DOCUMENTATION INGESTION

## Referencias a Cargar

- `references/knowledge/aivora-contracts.md`, `references/knowledge/knowledge-modeling.md`, `references/knowledge/source-verification.md`, `references/knowledge/indexing.md`
- `references/rules/evidence-first.md`, `references/rules/source-provenance.md`, `references/rules/privacy.md`
- Plantillas: `assets/templates/knowledge-module.template.md`, `assets/templates/source-registry.template.md`, `assets/templates/navigation-index.template.md`

## Pasos Operativos

1. **Definir modalidad y perfil:** Módulo independiente (`<slug>/KNOWLEDGE.md` + `README.md` + `CHANGELOG.md` + `aivora.json`) o embebido (`references/knowledge/<slug>.md`).
2. **Investigar fuentes primarias:** Consultar documentación oficial, normativa, especificaciones o documentos autorizados; no inventar información faltante.
3. **Extraer y clasificar epistémicamente:** Separar `approved-doc`, `observed`, `example` y `hypothesis`; registrar discrepancias si existen fuentes contradictorias.
4. **Organizar modularmente:** Dividir por temas coherentes adaptados al dominio (aplicando Diátaxis) y construir índice principal + índice por actividad/glosario cuando aplique.
5. **Validar contratos, privacidad y evaluación operativa:** Verificar frontmatter Aivora v1.0.0, 0 secretos, 0 rutas absolutas y contrastar casos de consulta contra las fuentes originales.
6. **Preparar versión y entregar:** Completar `CHANGELOG.md` (en independientes) y reportar los 10 Quality Gates.
