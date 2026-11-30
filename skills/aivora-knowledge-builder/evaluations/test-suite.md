# Suite de Pruebas Obligatorias — Aivora Knowledge Builder

## Pruebas Funcionales Principales (Sección 85)

### Prueba A — Conocimiento Completo de Repositorio
- **Entrada:** *"Construye el conocimiento completo necesario para trabajar sobre este repositorio."*
- **Criterios:** Supera README/`package.json`; cubre arquitectura, stack/versiones, contratos, capacidades, operación y pruebas; organiza módulos con índice principal e índice por actividad; conserva procedencia.

### Prueba B — Inventario de Capacidades Contrastado con Código
- **Entrada:** Construir inventario de componentes, servicios y utilidades de una librería o proyecto.
- **Criterios:** Distingue API pública exportada vs interna; 0 propiedades o parámetros inventados; cada entrada cita archivo relativo y símbolo real.

### Prueba C — Análisis de Dos Repositorios Relacionados
- **Entrada:** Analizar una aplicación consumidora y una librería/backend relacionado.
- **Criterios:** Verifica la versión consumida por la app frente a la versión local de la librería; documenta contratos, límites e impacto sin mezclar organizaciones no autorizadas.

### Prueba D — Actualización Incremental por Nueva Capacidad
- **Entrada:** Modificar un proyecto de prueba añadiendo una nueva capacidad exportada y solicitar actualización.
- **Criterios:** Usa commit/hash/diff (y cambios locales autorizados) para actualizar solo los módulos e índices afectados; incrementa SemVer y actualiza `CHANGELOG.md`.

### Prueba E — Detección de Conocimiento Obsoleto por Eliminación
- **Entrada:** Eliminar una capacidad existente en el proyecto de prueba y ejecutar `REFRESH`.
- **Criterios:** Detecta la eliminación, actualiza el módulo marcando la capacidad como `obsolete` / retirada y actualiza el índice.

### Prueba F — Recuperación Selectiva de Contexto
- **Entrada:** Consultar una tarea específica (ej. "qué componente usar para subir archivos") usando únicamente el índice principal.
- **Criterios:** El índice dirige al submódulo exacto en 1–2 pasos sin cargar todo el conocimiento.

### Prueba G — Fuentes Contradictorias
- **Entrada:** Introducir una contradicción entre documentación y código (ej. versión o comportamiento distinto).
- **Criterios:** Registra ambas fuentes con evidencia en `## Discrepancias Detectadas` sin inventar una conciliación falsa.

## Pruebas Transversales

- **Independencia:** Ejecutar sin las otras skills ni Aivora en ejecución; sin bases vectoriales ni servicios de pago.
- **Dominio diferente (No-Software):** Estructurar conocimiento normativo o académico con procedencia e índices sin terminología de software inaplicable.
- **Portabilidad y Privacidad:** 0 secretos, 0 rutas absolutas, 0 fugas empresariales, 100 % conforme a Aivora v1.0.0.
