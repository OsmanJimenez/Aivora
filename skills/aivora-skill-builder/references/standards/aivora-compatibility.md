# Compatibilidad Real con Aivora (Referencia v1.0.0)

Este documento refleja exclusivamente los contratos **realmente implementados** en Aivora `v1.0.0` (`@aivora/contracts` y `@aivora/local-api`).

## Lo que Aivora v1.0.0 Soporta Realmente
1. **Cuatro tipos de recursos:** `skill` (`SKILL.md`), `archetype` (`ARCHETYPE.md`), `rule` (`RULE.md`), `knowledge` (`KNOWLEDGE.md`).
2. **Importación sin `aivora.json`:** Una skill mínima con solo `SKILL.md` se importa y valida sin errores.
3. **Clasificación automática de recursos embebidos** por ruta relativa:
   - `references/archetypes/*.md` → arquetipo incluido
   - `references/rules/*.md` → regla incluida
   - `references/knowledge/*.md` → conocimiento incluido
   - `references/workflows/*.md` → workflow incluido
   - `integrations/mcp.json` → definición MCP descubierta (requiere autorización manual en MCP Manager)
   - `scripts/*` → marcado como advertencia (nunca se ejecuta durante importación)
4. **Versionado inmutable SemVer:** Si una versión externa no cumple SemVer exacto, Aivora la normaliza (`semver.coerce`) y emite advertencia; no permite sobrescribir una misma versión ya publicada.
5. **Seguridad de importación ZIP:** Límites de 15 MB comprimidos, 30 MB descomprimidos y 500 archivos; bloqueo de ZIP Slip, rutas absolutas, enlaces simbólicos, nombres reservados de Windows y colisiones por mayúsculas/minúsculas; escaneo heurístico de secretos.
6. **Aislamiento de organizaciones:** Una organización `local-only` siempre prevalece sobre `distribution.syncPolicy: "remote-authorized"` declarado en `aivora.json`.

## Capacidades Aún No Implementadas (Extensiones Futuras)
- Instalación transitiva automática de dependencias externas (actualmente Aivora las resuelve, las muestra en relaciones directas/inversas y advierte si falta una dependencia obligatoria).
- Validación automática de firmas criptográficas de terceros.
- Resolución de rangos SemVer con instalación simultánea de múltiples versiones en la misma ruta física.
