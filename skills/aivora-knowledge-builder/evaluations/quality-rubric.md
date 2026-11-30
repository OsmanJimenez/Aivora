# Rúbrica de Calidad — Aivora Knowledge Builder (100 Puntos)

Objetivo orientativo mínimo: **90 / 100**.  
**Regla de veto crítico:** Un fallo crítico en privacidad/seguridad (secretos, fuga empresarial, rutas absolutas), exactitud (APIs o propiedades inventadas) o compatibilidad Aivora impide aprobar la entrega independientemente del puntaje.

| # | Dimensión | Peso | Criterio de Excelencia |
|---|---|---|---|
| 1 | **Exactitud** | 15 | Contratos, versiones y símbolos contrastados con fuentes originales; 0 propiedades inventadas. |
| 2 | **Profundidad** | 10 | Supera README/package.json; cubre arquitectura, contratos, capacidades reales y operación. |
| 3 | **Cobertura** | 10 | Evalúa las 13 categorías y cubre las áreas críticas del dominio sin omisiones injustificadas. |
| 4 | **Procedencia** | 10 | Cada afirmación relevante tiene archivo relativo, símbolo, versión/commit, fecha y `kind`. |
| 5 | **Vigencia** | 10 | Usa estados compatibles (`current`/`review-needed`/`stale`) y disparadores reales de revisión. |
| 6 | **Organización** | 10 | Modular (Diátaxis), adaptado al dominio, Single Source of Truth, sin documentos monolíticos. |
| 7 | **Recuperación contextual** | 10 | Índices claros (principal, por actividad, por componente/contrato) que habilitan Progressive Disclosure. |
| 8 | **Reutilización** | 10 | Catálogo de capacidades verificadas en API pública; fomenta Reuse First sin duplicar módulos existentes. |
| 9 | **Privacidad y seguridad** | 10 | 0 secretos, 0 rutas absolutas, respeto estricto de fronteras de organización y `local-only`. |
| 10 | **Actualización incremental** | 5 | Línea base clara (commit/versión/hash) y soporte para deltas y detección de obsolescencia. |
