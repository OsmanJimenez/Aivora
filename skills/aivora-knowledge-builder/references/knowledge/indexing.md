---
name: indexing
description: Diseño de índices de navegación (principal, por actividad, por componente, por contrato, por tecnología y glosario) para recuperación contextual eficiente mediante Progressive Disclosure.
version: 1.0.0
kind: approved-doc
source: "Aivora Context Retrieval Architecture"
reviewedAt: "2026-11-30"
confidence: high
freshness: current
---

# Indexación y Recuperación Selectiva de Contexto

El objetivo de un índice es permitir que un agente encuentre **exactamente** el submódulo necesario en un solo paso, sin cargar todo el corpus de conocimiento en su ventana de contexto.

## Tipos de Índices Recomendados (Usar Solo los Pertinentes)

1. **Índice Principal (en `KNOWLEDGE.md`):** Mapa breve de todos los submódulos con propósito, alcance y cuándo abrir cada uno.
2. **Índice por Actividad (Tarea → Documentos):** El más efectivo para agentes. Ejemplo:
   - *Construir un formulario* → `references/capabilities/form-controls.md` + `references/contracts/validation.md` + `references/examples/form-pattern.md`.
   - *Añadir un endpoint* → `references/contracts/http-api.md` + `references/security/auth-middleware.md`.
3. **Índice por Componente / Capacidad:** Tabla compacta (`Nombre | Tipo | Entrypoint | Ruta de detalle`) para fomentar `Reuse First`.
4. **Índice de Contratos / APIs:** Mapa de endpoints, eventos, esquemas o tipos públicos.
5. **Glosario del Dominio:** Términos clave del negocio o disciplina para evitar ambigüedades semánticas.

## Reglas de Eficiencia

- No dupliques la descripción extensa de un componente dentro de tres índices distintos; mantén una única fuente de verdad y enlaza con rutas relativas.
- Mantén el índice principal por debajo de ~120 líneas cuando sea posible para optimizar consumo de tokens.
