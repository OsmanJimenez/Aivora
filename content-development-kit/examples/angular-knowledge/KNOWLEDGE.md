---
name: angular-knowledge
description: Referencia técnica reutilizable sobre arquitectura moderna de Angular standalone con Signals, Control Flow nativo y buenas prácticas de rendimiento.
version: 1.0.0
kind: approved-doc
source: angular-official-guide
dependencyVersion: "22.x"
reviewedAt: "2026-11-29"
confidence: high
freshness: current
license: MIT
author: aivora-examples
---

# Conocimiento: Angular Standalone & Signals

## Patrones Recomendados
- **Componentes Standalone por defecto:** evita `NgModule` innecesarios.
- **Estado reactivo con Signals:** utiliza `signal()`, `computed()`, `effect()`, `input()` y `output()`.
- **Control Flow nativo:** usa `@if`, `@for (...; track ...)` y `@switch` en plantillas.
- **Inyección funcional:** prefiere `inject(...)` frente a inyección por constructor.
- **Lazy loading por ruta:** utiliza `loadComponent` para mantener el bundle inicial ligero.
