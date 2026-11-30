---
name: competency-modeling
description: Guía para investigar y modelar competencias profesionales usando referentes internacionales (SFIA, ESCO, O*NET) y marcos de diseño de roles multiagente sin acoplamiento ni infracción de licencias.
version: 1.0.0
kind: approved-doc
source: "SFIA, ESCO, O*NET, LangGraph/CrewAI/AutoGen architectural analysis"
reviewedAt: "2026-11-30"
confidence: high
freshness: current
---

# Modelado de Competencias Profesionales

## Referentes Internacionales de Competencias (Solo como Referencia Metodológica)

Al investigar un rol profesional, puedes apoyarte en la estructura conceptual de estos marcos públicos:

1. **SFIA (Skills Framework for the Information Age):** Útil en tecnología y sistemas de información para separar *habilidades técnicas* de *niveles de responsabilidad* (niveles 1–7 definidos por Autonomía, Influencia, Complejidad, Conocimiento y Habilidades de Negocio).
2. **ESCO (European Skills, Competencies, Qualifications and Occupations):** Útil para dominios multidisciplinarios (educación, salud, finanzas, manufactura, investigación), diferenciando *conocimientos*, *habilidades esenciales* y *habilidades opcionales* por ocupación.
3. **O*NET (Occupational Information Network):** Útil para descomponer una profesión en *tareas concretas*, *actividades laborales*, *herramientas/tecnologías* y *contexto de decisión*.

> **Restricción legal y de portabilidad:** No copies textualmente descripciones sujetas a restricciones de licencia de SFIA u otros marcos. Utiliza sus dimensiones estructurales para redactar competencias originales, contextualizadas al proyecto y dominio del usuario.

## Lecciones Arquitectónicas de Frameworks de Agentes

El análisis de frameworks como **LangGraph**, **CrewAI** y **AutoGen/AG2** aporta patrones reutilizables sin introducirlos como dependencias:
- **De LangGraph:** Separación entre estado explícito, pasos deterministas de validación y puntos de aprobación humana (*Human-in-the-Loop*).
- **De CrewAI:** Definición nítida de *rol*, *objetivo*, *entregable esperado* y *herramientas permitidas* por especialista.
- **De AutoGen:** Revisión crítica iterativa entre un rol productor y un rol verificador, siempre con condición explícita de terminación y sin simular debates ficticios cuando opera un único agente.

## Matriz de Competencias por Arquetipo

Antes de escribir `ARCHETYPE.md`, sintetiza en tu investigación:
- **Competencias núcleo (3–6):** Capacidades diferenciadoras sin las cuales el rol no existe.
- **Competencias complementarias (2–4):** Habilidades de apoyo para colaborar con otros especialistas.
- **Competencias explícitamente fuera de alcance (2–4):** Lo que corresponde delegar o escalar.
