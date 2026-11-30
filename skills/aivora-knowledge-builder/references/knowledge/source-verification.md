---
name: source-verification
description: Estándar de procedencia por afirmación, clasificación epistémica (observed, approved-doc, example, hypothesis, obsolete) y control de vigencia sin expiraciones arbitrarias.
version: 1.0.0
kind: approved-doc
source: "Aivora Knowledge Provenance Standard"
reviewedAt: "2026-11-30"
confidence: high
freshness: current
---

# Verificación de Fuentes, Procedencia y Vigencia

## Ancla de Procedencia Verificable

Cada afirmación crítica (contrato, capacidad exportada, restricción técnica o regla del dominio) debe vincularse a:
- **Fuente:** repositorio, documento oficial o norma.
- **Ubicación precisa:** ruta relativa de archivo y símbolo/sección (nunca "en el repo" si se conoce el archivo y símbolo exactos).
- **Versión / Commit:** versión de paquete o hash de commit Git.
- **Fecha de consulta:** formato ISO `YYYY-MM-DD`.
- **Estado epistémico:** `approved-doc`, `observed`, `example`, `hypothesis` o `obsolete`.

## Estados de Vigencia (Compatibles con Aivora v1.0.0)

| Estado en `KNOWLEDGE.md` (`freshness`) | Significado Operativo | Estados Detallados en Markdown |
|---|---|---|
| `current` | Verificado frente a la fuente activa más reciente | Vigente |
| `review-needed` | Pendiente de contraste tras cambios recientes o cambio de versión | Pendiente de verificar / Posiblemente desactualizado / No accesible |
| `stale` | Superado por una nueva versión o capacidad eliminada | Obsoleto / Sustituido (conservar referencia histórica indicando reemplazo) |

## Política de Revisión Basada en Eventos

No inventes fechas de caducidad universales (ej. "caduca en 30 días"). Define disparadores reales de revisión por dominio:
- Cambio de versión `MAJOR` o `MINOR` de una librería consumida.
- Modificación de archivos de contratos (`models.ts`, OpenAPI, migraciones SQL).
- Eliminación o renombrado de símbolos públicos en el repositorio origen.
- Publicación de nueva versión regulatoria o normativa (en dominios no-software).
