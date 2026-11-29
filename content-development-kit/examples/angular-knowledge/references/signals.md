# Signals & Computed State en Angular

- Usa `signal()` para estado local mutable y `computed()` para proyecciones derivadas puras.
- Evita suscripciones manuales cuando `toSignal()` o `rxResource()` resuelvan el ciclo de vida automáticamente.
- Nunca mutes arreglos u objetos in-place dentro de un signal; usa `.update((items) => [...items, next])`.
