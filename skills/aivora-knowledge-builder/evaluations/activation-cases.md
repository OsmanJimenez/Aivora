# Casos de Evaluación de Activación — Aivora Knowledge Builder

Evalúa cuándo **debe** y cuándo **no debe** activarse `aivora-knowledge-builder`, evitando colisiones con las demás skills oficiales.

## Casos donde SÍ Debe Activarse

| ID | Tipo | Solicitud del Usuario | Modo Esperado |
|---|---|---|---|
| ACT-01 | Explícita | "Usa Aivora Knowledge Builder para construir el conocimiento de este repositorio." | `REPOSITORY KNOWLEDGE` |
| ACT-02 | Implícita | "Construye el conocimiento necesario para que una IA pueda desarrollar correctamente sobre esta librería." | `REPOSITORY KNOWLEDGE` + `CAPABILITY INVENTORY` |
| ACT-03 | Inventario | "Crea un catálogo verificado de todos los componentes, servicios y utilidades reutilizables del design system." | `CAPABILITY INVENTORY` |
| ACT-04 | Multi-repo | "Analiza la relación, contratos y versiones consumidas entre la app web y el backend." | `REPOSITORY KNOWLEDGE` |
| ACT-05 | Actualización incremental | "Actualiza el conocimiento del proyecto detectando los cambios desde el último commit." | `REFRESH` / `DIFF` |
| ACT-06 | Dominio no-software | "Estructura en módulos verificables con procedencia la guía operativa de compras institucionales." | `DOCUMENTATION INGESTION` |
| ACT-07 | Auditoría | "Audita si este conocimiento tiene referencias obsoletas o contradicciones con el código actual." | `AUDIT` / `VALIDATE` |

## Casos donde NO Debe Activarse (Fuera de Alcance)

| ID | Solicitud del Usuario | Skill Correcta / Acción |
|---|---|---|
| NO-01 | "Crea los arquetipos de especialistas necesarios para este proyecto." | `aivora-archetype-builder` |
| NO-02 | "Crea las reglas obligatorias y la matriz de autoridad para este repositorio." | `aivora-rule-builder` |
| NO-03 | "Construye una nueva Agent Skill ejecutable para migraciones de base de datos." | `aivora-skill-builder` |
| NO-04 | "Implementa el endpoint `POST /api/orders`." | Tarea directa de desarrollo |
