# Workflow: CREATE — Crear una Nueva Skill

Usa este flujo cuando el usuario solicite crear una skill desde cero.

## Pasos
1. **Comprender objetivo y dominio:** Identifica qué problema resuelve, qué agentes o entornos la usarán y si es genérica o privada.
2. **Definir identidad:** Elige un `slug` válido (`^[a-z0-9]+(?:-[a-z0-9]+)*$`, 1–64 caracteres), un `displayName` claro y versión inicial `1.0.0`.
3. **Diseñar estructura mínima:**
   - Skill sencilla: `SKILL.md`, `README.md`, `CHANGELOG.md`.
   - Skill modular: añade únicamente los subdirectorios de `references/{archetypes,rules,knowledge,workflows}/`, `assets/` y `aivora.json` que aporten valor real.
4. **Redactar `SKILL.md`:** Aplica el estándar `agentskills.io` (`name`, `description` con disparadores claros, `license`, `compatibility`, `metadata.version`) manteniendo el archivo conciso con Progressive Disclosure.
5. **Generar referencias y dependencias:** Si requiere recursos compartidos, decláralos en `aivora.json` (`dependencies`); si son propios de la skill, inclúyelos en `references/`.
6. **Redactar `README.md` y `CHANGELOG.md`:** Incluye fecha real `YYYY-MM-DD`, versión `1.0.0` y ejemplos claros de uso.
7. **Validar:** Ejecuta ambas checklists en `references/validation/`. Verifica que todas las rutas relativas existan y que no haya secretos ni rutas absolutas.
8. **Entregar:** Entrega el directorio resultante listo para que el propietario lo comprima manualmente en ZIP e importe en Aivora. **No generes ZIP ni registres automáticamente.**
