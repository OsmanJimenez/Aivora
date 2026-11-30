# Rúbrica de Calidad — Aivora Archetype Builder (100 Puntos)

Objetivo orientativo mínimo: **90 / 100**.  
**Regla de veto crítico:** Un fallo crítico en seguridad (secretos, escalamiento de permisos), integridad (sobrescritura de versión) o compatibilidad (contrato Aivora inválido) impide aprobar la entrega independientemente de la puntuación acumulada.

| # | Dimensión | Peso | Criterio de Excelencia (Puntuación Completa) |
|---|---|---|---|
| 1 | **Investigación profesional** | 10 | Evidencia verificada del proyecto/dominio y fuentes consultadas; distingue hechos e inferencias. |
| 2 | **Especialización** | 10 | Rol profundamente contextualizado al dominio (software o no-software); cero generalidades genéricas. |
| 3 | **Responsabilidades** | 10 | Responsabilidades principales y secundarias claras; niveles de seniority traducidos en alcance real. |
| 4 | **Competencias** | 10 | Competencias núcleo y complementarias alineadas a tareas y entregables observables. |
| 5 | **Criterios de decisión** | 15 | Criterios operativos (`CUANDO → VERIFICA → DECIDE → ESCALA`) que permiten elegir y rechazar alternativas. |
| 6 | **Límites y exclusiones** | 10 | Exclusiones nítidas; separa rol declarativo de permisos ejecutables; define escalamiento humano. |
| 7 | **Colaboración** | 10 | Relación clara con otros especialistas, entregables de traspaso y honestidad sobre modo secuencial vs subagentes. |
| 8 | **Conocimiento y reglas asociados** | 10 | Identifica, reutiliza o crea referencias necesarias sin copiar grandes bloques ni esperar prompts extra. |
| 9 | **Evaluación de comportamiento** | 10 | Incluye casos positivos y negativos verificables (fuera de alcance, conflicto, falta de datos, aprobación). |
| 10 | **Portabilidad y contratos Aivora** | 5 | Cumple 100 % Aivora v1.0.0, rutas relativas, sin secretos, sin proveedores acoplados ni servicios de pago. |

## Escala de Dictamen

- **90–100 (sin fallos críticos):** `Aprobado`
- **75–89 (sin fallos críticos):** `Aprobado con limitaciones` (documentar brechas concretas)
- **< 75 o cualquier fallo crítico:** `Fallido` (requiere refinamiento antes de entregar)
