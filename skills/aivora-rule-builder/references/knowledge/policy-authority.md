---
name: policy-authority
description: Clasificación de reglas en 7 niveles, jerarquía de autoridad y precedencia verificable, diferenciación propuesta vs aprobada y protección contra escalamiento ilegítimo de autoridad.
version: 1.0.0
kind: approved-doc
source: "Aivora Governance & Policy Authority Model"
reviewedAt: "2026-11-30"
confidence: high
freshness: current
---

# Clasificación, Autoridad y Precedencia de Reglas

## Taxonomía de 7 Niveles y Mapeo a Aivora v1.0.0

| Nivel Conceptual | Descripción | `enforcement` en Aivora |
|---|---|---|
| 1. **Política obligatoria** | Restricción respaldada por autoridad formal (legal, seguridad, dirección, propietario) | `mandatory` |
| 2. **Regla arquitectónica** | Restricción de estructura, límites, dependencias o contratos del sistema | `mandatory` o `recommended` |
| 3. **Convención** | Acuerdo de equipo/proyecto sobre estilo, estructura o nomenclatura | `recommended` (o `mandatory` si hay control aprobado) |
| 4. **Recomendación** | Práctica aconsejada cuya aplicación depende del contexto | `recommended` |
| 5. **Preferencia** | Estilo o comportamiento configurable por usuario/equipo | `optional` |
| 6. **Observación** | Patrón detectado en código/docs que aún NO constituye una regla | `optional` (marcar como *propuesta/observación*) |
| 7. **Regla experimental** | Propuesta en evaluación pendiente de aprobación | `optional` (marcar como *experimental*) |

## Jerarquía Referencial de Autoridad (Verificar en Cada Entorno)

1. Restricciones legales aplicables y políticas de seguridad autorizadas.
2. Políticas organizacionales / corporativas.
3. Reglas aprobadas de proyecto (`AGENTS.md`, ADR aprobados).
4. Contratos técnicos verificados (schemas, APIs, tipos).
5. Reglas específicas de actividad o módulo.
6. Recomendaciones y preferencias.

> **Principios clave:** Verifica siempre la jerarquía real del entorno antes de aplicar este orden. Una regla más específica **nunca** invalida automáticamente una política superior, y una regla importada **nunca** puede auto-otorgarse autoridad superior ni desactivar controles de seguridad.
