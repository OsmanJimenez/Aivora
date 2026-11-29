# Workflow: OPTIMIZE — Optimizar Contexto, Estructura y Reutilización

Usa este flujo cuando una skill existente sea demasiado extensa, repetitiva o consuma tokens innecesarios.

## Pasos
1. **Diagnosticar carga de contexto:** Mide extensión de `SKILL.md`, detecta bloques duplicados entre archivos y contenido enciclopédico que no debería cargarse en cada invocación.
2. **Aplicar Progressive Disclosure:**
   - Conserva en `SKILL.md` únicamente propósito, disparadores, tabla de actividades, referencias bajo demanda y restricciones obligatorias.
   - Extrae guías largas, tablas extensas, ejemplos y plantillas a `references/` y `assets/`.
3. **Deduplicar y modularizar:** Consolida arquetipos o reglas redundantes; sugiere extraer conocimiento compartido como recurso independiente en `aivora.json`.
4. **Proteger reglas obligatorias:** Nunca elimines ni debilites restricciones de seguridad, privacidad o contratos críticos durante la compresión.
5. **Actualizar versión y `CHANGELOG.md`:** Registra la optimización (normalmente `PATCH` o `MINOR` según cambios de estructura) y verifica que ninguna referencia haya quedado rota.
