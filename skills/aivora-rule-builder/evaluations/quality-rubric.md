# Rúbrica de Calidad — Aivora Rule Builder (100 Puntos)

Objetivo orientativo mínimo: **90 / 100**.  
**Regla de veto crítico:** Cualquier regla que debilite controles de seguridad, auto-otorgue autoridad, invente excepciones o viole contratos Aivora bloquea la aprobación independientemente del puntaje.

| # | Dimensión | Peso | Criterio de Excelencia |
|---|---|---|---|
| 1 | **Autoridad** | 10 | Autoridad real verificada; diferencia propuesta vs aprobada y políticas vs observaciones. |
| 2 | **Aplicabilidad** | 10 | Alcance lógico y exclusiones nítidas; 0 falsos positivos en contextos ajenos. |
| 3 | **Claridad** | 10 | Lenguaje normativo RFC 2119/8174 inequívoco; responde las 6 preguntas obligatorias. |
| 4 | **Precisión** | 10 | Criterios accionables con ejemplos concretos correctos e incorrectos (0 generalidades). |
| 5 | **Consistencia** | 10 | 0 contradicciones, duplicados o reglas imposibles sin resolver o documentar. |
| 6 | **Verificabilidad** | 10 | Clasifica mecanismo de verificación y nivel real de madurez sin fingir enforcement automático. |
| 7 | **Resolución de conflictos** | 10 | Protocolo explícito basado en autoridad y escalamiento sin borrar reglas silenciosamente. |
| 8 | **Excepciones** | 10 | Excepciones legítimas documentadas con autoridad y vigencia; 0 auto-excepciones. |
| 9 | **Seguridad** | 10 | 0 secretos, 0 rutas absolutas, 0 debilitamiento de seguridad ni cambios automáticos en CI. |
| 10 | **Mantenibilidad y Aivora** | 10 | 100 % conforme a Aivora v1.0.0, SemVer, `CHANGELOG.md` y reutilización como fuente única. |
