# Estándar Oficial Agent Skills (`agentskills.io`)

Este documento resume los requisitos oficiales de la especificación **Agent Skills** (`https://agentskills.io/specification`) y los distingue claramente de las extensiones opcionales de Aivora.

## Requisitos Oficiales Obligatorios
1. Archivo principal `SKILL.md` en la raíz del directorio de la skill.
2. Bloque de **YAML frontmatter** delimitado por `---` al inicio del archivo.
3. Campo **`name`** (obligatorio):
   - Cadena de 1 a 64 caracteres.
   - Solo minúsculas alfanuméricas (`a-z`, `0-9`) y guiones (`-`).
   - No puede empezar ni terminar con `-` ni contener `--` consecutivos.
   - Debe coincidir con el nombre del directorio padre.
4. Campo **`description`** (obligatorio):
   - Texto no vacío (máx. 1024 caracteres) que describe qué hace la skill y **cuándo debe activarse**.

## Campos Oficiales Opcionales
- `license`: identificador SPDX o referencia a archivo de licencia.
- `compatibility`: requisitos de entorno o herramientas (máx. 500 caracteres).
- `metadata`: mapa plano clave-valor de strings (ej. `author`, `version`).
- `allowed-tools` *(experimental)*: lista separada por espacios de herramientas preaprobadas.

## Directorios Estándar Opcionales
- `references/`: documentación y guías cargadas bajo demanda (**Progressive Disclosure**).
- `scripts/`: scripts auxiliares opcionales (nunca ejecutados durante importación).
- `assets/`: plantillas, esquemas y recursos de apoyo.

## Diferencia Clave
`aivora.json`, `CHANGELOG.md` y la subestructura `references/{archetypes,rules,knowledge,workflows}/` son **convenciones de autoría de Aivora**, nunca requisitos obligatorios del estándar internacional Agent Skills.
