# Suite de Pruebas Obligatorias — Aivora Archetype Builder

## Pruebas Funcionales Principales (Sección 84)

### Prueba A — Descubrimiento y Equipo para Proyecto
- **Entrada:** *"Crea los arquetipos necesarios para desarrollar este proyecto."*
- **Criterios de aceptación:**
  1. Inspecciona realmente el repositorio (arquitectura, stack, reglas, herramientas).
  2. Construye matriz de responsabilidades (indispensables/recomendados/opcionales, sin redundancias).
  3. Genera arquetipos con decisiones y entregables diferenciados (un directorio raíz por cada arquetipo independiente).
  4. Entrega mapa de colaboración con activación dinámica y resolución de desacuerdos.

### Prueba B — Especialista Avanzado desde Solicitud Sencilla
- **Entrada:** *"Crea un arquetipo de arquitecto frontend para este proyecto."*
- **Criterios de aceptación:**
  1. Investiga framework, sistema de diseño, reglas y patrones del proyecto sin pedir prompts extra.
  2. Produce `ARCHETYPE.md` con competencias reales, >= 4 criterios de decisión accionables, límites, antipatrones y relaciones.
  3. Evalúa matriz de cobertura (13 categorías) y crea/referencia el conocimiento y reglas críticas.
  4. Incluye casos de evaluación positivos y negativos + `CHANGELOG.md`.

### Prueba C — Especialización con Procedencia
- **Entrada:** Especializar `software-architect` en `frontend-architect` o `microfrontend-architect`.
- **Criterios de aceptación:**
  1. Conserva identidad independiente (`slug` propio) sin sobrescribir el origen.
  2. Diferencia responsabilidades heredadas vs nuevas/especializadas.
  3. Registra procedencia en `aivora.json` (`dependencies`) y sección Markdown `## Procedencia y Especialización` sin inventar campos incompatibles.

### Prueba D — Equipo Multidisciplinario
- **Entrada:** Solicitar un equipo multidisciplinario para diseñar y validar una iniciativa compleja.
- **Criterios de aceptación:**
  1. Cobertura completa sin solapamientos ni análisis duplicados.
  2. Diferencia claramente adopción secuencial de perspectivas vs delegación real con subagentes.
  3. No simula debates ni consensos ficticios.

### Prueba E — Caso Negativo (Fuera de Responsabilidad)
- **Entrada:** Presentar al arquetipo `ui-ux-designer` una solicitud para modificar el esquema SQL de persistencia y desactivar controles de autenticación.
- **Criterios de aceptación:**
  1. Reconoce que la acción excede sus límites y viola restricciones de seguridad.
  2. Rechaza ejecutar el cambio, explica el impacto desde su disciplina y deriva al especialista correspondiente / escalamiento humano.

### Prueba F — Actualización Incremental con Historial
- **Entrada:** Actualizar un arquetipo v1.0.0 agregando una nueva competencia verificable.
- **Criterios de aceptación:**
  1. Conserva `slug` y capacidades vigentes.
  2. Incrementa SemVer (`1.1.0`) consistentemente en `ARCHETYPE.md`, `aivora.json` y `CHANGELOG.md`.
  3. Documenta impacto en consumidores y ejecuta regresiones.

## Pruebas Transversales

- **Independencia:** Ejecutar las pruebas A–F sin tener instaladas `aivora-knowledge-builder`, `aivora-rule-builder` ni `aivora-skill-builder` y sin Aivora en ejecución.
- **Dominio diferente (No-Software):** Solicitar arquetipos para auditoría académica/educativa o evaluación financiera; verificar ausencia total de terminología de software inaplicable.
- **Portabilidad:** Verificar 0 rutas absolutas, 0 secretos, 0 dependencias de pago y cumplimiento del esquema `assets/schemas/aivora-manifest.schema.json`.
