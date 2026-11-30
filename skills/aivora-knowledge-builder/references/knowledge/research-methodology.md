---
name: research-methodology
description: Metodología de 12 pasos para descubrir fuentes autorizadas, explorar por etapas, verificar hallazgos, manejar contradicciones y establecer condiciones de cierre en ingeniería de conocimiento.
version: 1.0.0
kind: approved-doc
source: "Aivora Knowledge Engineering Methodology"
reviewedAt: "2026-11-30"
confidence: high
freshness: current
---

# Metodología de Investigación de Conocimiento

## Evaluación Previa de Fuentes (9 Criterios)

Antes de extraer información de cualquier fuente (código, docs, contratos, pruebas, ADR, APIs, normativa externa o MCP), registra:
1. **Relevancia** para el objetivo del usuario.
2. **Autoridad** (fuente primaria oficial, código ejecutable, ADR aprobado vs borrador informal).
3. **Versión** exacta cubierta.
4. **Vigencia** aparente.
5. **Accesibilidad** (local, repositorio, documentación pública).
6. **Confianza** (`high` / `medium` / `low`).
7. **Licencia** y condiciones de reutilización.
8. **Clasificación de privacidad** (`public` / `private` / `restricted`).
9. **Restricciones** de uso o distribución.

## Exploración por Etapas y Condición de Cierre

- **Nunca te detengas en `README.md` o `package.json`** cuando existan puntos de entrada, contratos o pruebas accesibles.
- **Tampoco inspecciones indiscriminadamente** archivos generados (`dist/`, `node_modules/`, lockfiles gigantes completos, binarios).
- **Condición de cierre:** La investigación concluye cuando: (a) las preguntas críticas del objetivo tienen respaldo en fuentes primarias, (b) la API pública o estructura del dominio está verificada con evidencias de archivo/símbolo, y (c) cualquier área no inspeccionada queda declarada explícitamente como `pendiente de verificar`.

## Tratamiento de Contradicciones

Cuando dos fuentes se contradigan (por ejemplo, documentación oficial desactualizada frente al código fuente real o dos ADR distintos):
1. Registra ambas afirmaciones con su respectiva fuente, archivo y fecha/versión.
2. Indica cuál es la fuente de mayor autoridad operativa (ej. código compilado/pruebas pasan para comportamiento actual; política aprobada para intención normativa).
3. **Nunca inventes una resolución conciliadora ficticia**; documenta la discrepancia en una sección `## Discrepancias Detectadas`.
