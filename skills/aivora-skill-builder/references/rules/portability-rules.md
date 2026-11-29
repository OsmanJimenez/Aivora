# Reglas de Portabilidad entre Agentes y Entornos

- **Obligatoriedad:** Obligatoria.

## Mandatos
1. **Independencia de cliente:** No hardcodees comandos, atajos ni nombres de herramientas exclusivos de Kiro, Codex, Claude Code, Gemini CLI, Cursor o Copilot, salvo requerimiento explícito documentado en `compatibility`.
2. **Solo rutas relativas:** Prohibido incluir rutas absolutas de Windows (`C:\...`) o macOS/Linux (`/Users/...`, `/home/...`) dentro de la skill.
3. **Autocontención:** La skill debe ser comprensible y ejecutable aunque Aivora esté detenido o sin conexión a Internet.
4. **Sin herramientas MCP inventadas:** Solo referencia nombres de servidores/herramientas MCP reales y documenta alternativas cuando no estén disponibles.
5. **Compatibilidad Windows y macOS:** Usa `/` en rutas Markdown, evita nombres reservados de Windows (`CON`, `NUL`, `AUX`, `PRN`, `COM1..9`, `LPT1..9`) y evita archivos cuyo nombre solo difiera en mayúsculas/minúsculas.
