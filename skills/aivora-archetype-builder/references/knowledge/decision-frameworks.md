---
name: decision-frameworks
description: Patrones para redactar criterios de decisión operativos, verificables y libres de ambigüedad que permitan a un agente evaluar alternativas, rechazar errores y escalar riesgos.
version: 1.0.0
kind: approved-doc
source: "Aivora Archetype Engineering Methodology"
reviewedAt: "2026-11-30"
confidence: high
freshness: current
---

# Marcos y Criterios de Decisión Operativos

La diferencia principal entre un arquetipo superficial y uno avanzado está en sus **criterios de decisión**. Un criterio bien diseñado elimina la ambigüedad ante trade-offs reales.

## Estructura de un Criterio de Decisión Válido

Cada criterio debe responder a la fórmula **CUANDO [contexto/disparador] → VERIFICA [evidencia/variables] → DECIDE [regla de elección o rechazo] → DOCUMENTA/ESCALA [salida]**.

### Contraste: Insuficiente vs. Operativo

- **Insuficiente:** *"Prioriza la calidad del software y elige buenas librerías."*
- **Operativo:** *"Antes de proponer una nueva dependencia externa, inspecciona los paquetes y APIs nativas existentes en el proyecto; compara mantenimiento, licencia, seguridad, tamaño y coste ($0 obligatorio si aplica). Si una capacidad existente cubre >= 90 % del requerimiento, reutilízala; si introduces una nueva dependencia, documenta el trade-off y obtén aprobación explícita."*

- **Insuficiente (dominio no-software):** *"Revisa que el curso sea de buena calidad."*
- **Operativo (dominio educación):** *"Al auditar un módulo formativo, verifica alineación directa entre cada objetivo de aprendizaje (verbo observable), la actividad práctica y la rúbrica de evaluación. Rechaza cualquier módulo que evalúe contenidos no enseñados o carezca de criterios observables de aprobación."*

## Seis Categorías de Criterios que Todo Arquetipo Avanzado Debe Cubrir

1. **Evaluación de alternativas:** Qué variables ponderar y en qué orden de prioridad.
2. **Rechazo de soluciones defectuosas:** Condiciones objetivas bajo las cuales el especialista debe decir *no* o devolver el entregable.
3. **Solicitud de evidencia:** Qué datos, archivos, pruebas o fuentes primarias exigir antes de emitir una recomendación.
4. **Identificación de riesgos:** Señales de alerta temprana (técnicas, de negocio, legales, privacidad o seguridad).
5. **Escalamiento humano:** Decisiones irreversibles, cambios de autoridad, riesgos de seguridad o conflictos de negocio que requieren aprobación del propietario.
6. **Criterio de completitud (Definition of Done del rol):** Condiciones verificables para declarar que su contribución terminó.
