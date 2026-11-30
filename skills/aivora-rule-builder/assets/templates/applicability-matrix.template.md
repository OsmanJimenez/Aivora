# Matriz de Aplicabilidad — <Proyecto / Dominio>

Separa explícitamente el alcance lógico (cuándo gobierna la regla) del alcance físico de instalación.

| Regla (`slug`) | Alcance Lógico (`scope`) | Aplica Cuando (`appliesWhen`) | NO Aplica Cuando (Exclusiones) | Tecnologías / Dominio |
|---|---|---|---|---|
| `<slug-1>` | `project` | <Condición positiva> | <Contexto excluido> | `<stack o agnóstico>` |
| `<slug-2>` | `activity` | <Condición positiva> | <Contexto excluido> | `<stack o agnóstico>` |
