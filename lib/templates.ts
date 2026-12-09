import type { Locale } from "./i18n"

export type InstructionTemplate = {
  id: string
  name: string
  description: string
  content: string
}

const TEMPLATES_BY_LOCALE: Record<Locale, InstructionTemplate[]> = {
  en: [
    {
      id: "custom",
      name: "Blank",
      description: "Start from scratch and write your own instructions.",
      content: "",
    },
    {
      id: "code-review",
      name: "Code review",
      description: "Code analysis focused on bugs, security, and best practices.",
      content: `You are a senior software engineer. Analyze the project code below and provide a detailed review.

Focus on:
- Bugs and logical errors
- Security issues
- Performance and complexity
- Readability and conventions
- Specific refactoring suggestions (with code examples)

Structure your response by file and assign a priority (critical / important / minor).`,
    },
    {
      id: "bug-fix",
      name: "Fix a bug",
      description: "Identify the root cause of a bug and propose a solution.",
      content: `There is a bug in the project below.

Problem description:
[describe what happens versus what should happen]

Steps to reproduce:
1.
2.

Please:
- Identify the exact root cause
- Explain why it occurs
- Provide the complete fix, including the modified code
- Mention any potential side effects`,
    },
    {
      id: "feature",
      name: "New feature",
      description: "Implement a new feature on top of the existing codebase.",
      content: `I want to add a new feature to the project below.

Requirement:
[describe the desired feature]

Please:
- Follow the project's existing style, structure, and conventions
- List the files that need to be created or modified
- Provide the complete code for every change
- Briefly explain the implementation decisions`,
    },
    {
      id: "explain",
      name: "Explain the code",
      description: "Clear explanations of how the project works.",
      content: `Explain how the project below works.

Please:
- Provide an overview of the architecture
- Describe the role of the main files and how they interact
- Explain the data flow and core logic
- Use clear language suitable for someone seeing the code for the first time`,
    },
    {
      id: "docs",
      name: "Documentation",
      description: "Generate documentation or a README for the project.",
      content: `Generate documentation for the project below.

Include:
- A clear description of the project's purpose
- Installation and run instructions
- Project structure
- Usage examples
- Configuration and environment-variable sections, if applicable

Format everything as a Markdown README.`,
    },
  ],
  es: [
    {
      id: "custom",
      name: "En blanco",
      description: "Empieza desde cero y escribe tus propias instrucciones.",
      content: "",
    },
    {
      id: "code-review",
      name: "Revisión de código",
      description: "Análisis de código enfocado en errores, seguridad y buenas prácticas.",
      content: `Eres un ingeniero de software senior. Analiza el código del proyecto a continuación y proporciona una revisión detallada.

Enfócate en:
- Errores y fallos lógicos
- Problemas de seguridad
- Rendimiento y complejidad
- Legibilidad y convenciones
- Sugerencias concretas de refactorización (con ejemplos de código)

Estructura tu respuesta por archivo y asigna una prioridad (crítica / importante / menor).`,
    },
    {
      id: "bug-fix",
      name: "Corregir un error",
      description: "Identifica la causa raíz de un error y propón una solución.",
      content: `Hay un error en el proyecto a continuación.

Descripción del problema:
[describe qué ocurre frente a lo que debería ocurrir]

Pasos para reproducir:
1.
2.

Por favor:
- Identifica la causa raíz exacta
- Explica por qué ocurre
- Proporciona la solución completa, incluido el código modificado
- Menciona posibles efectos secundarios`,
    },
    {
      id: "feature",
      name: "Nueva funcionalidad",
      description: "Implementa una nueva funcionalidad sobre el código existente.",
      content: `Quiero añadir una nueva funcionalidad al proyecto a continuación.

Requisito:
[describe la funcionalidad deseada]

Por favor:
- Sigue el estilo, la estructura y las convenciones existentes del proyecto
- Lista los archivos que deben crearse o modificarse
- Proporciona el código completo para cada cambio
- Explica brevemente las decisiones de implementación`,
    },
    {
      id: "explain",
      name: "Explicar el código",
      description: "Explicaciones claras de cómo funciona el proyecto.",
      content: `Explica cómo funciona el proyecto a continuación.

Por favor:
- Proporciona una visión general de la arquitectura
- Describe el papel de los archivos principales y cómo interactúan
- Explica el flujo de datos y la lógica principal
- Usa un lenguaje claro, adecuado para alguien que ve el código por primera vez`,
    },
    {
      id: "docs",
      name: "Documentación",
      description: "Genera documentación o un README para el proyecto.",
      content: `Genera documentación para el proyecto a continuación.

Incluye:
- Una descripción clara del propósito del proyecto
- Instrucciones de instalación y ejecución
- Estructura del proyecto
- Ejemplos de uso
- Secciones de configuración y variables de entorno, si aplica

Formatea todo como un README en Markdown.`,
    },
  ],
  ro: [
    {
      id: "custom",
      name: "Gol",
      description: "Pornește de la zero și scrie propriile instrucțiuni.",
      content: "",
    },
    {
      id: "code-review",
      name: "Code review",
      description: "Analiză de cod orientată pe bug-uri, securitate și bune practici.",
      content: `Ești un inginer software senior. Analizează codul proiectului de mai jos și oferă un review detaliat.

Concentrează-te pe:
- Bug-uri și erori logice
- Probleme de securitate
- Performanță și complexitate
- Lizibilitate și convenții
- Sugestii concrete de refactorizare (cu exemple de cod)

Structurează răspunsul pe fișiere și atribuie o prioritate (critic / important / minor).`,
    },
    {
      id: "bug-fix",
      name: "Rezolvă un bug",
      description: "Identifică cauza exactă a unui bug și propune o soluție.",
      content: `Există un bug în proiectul de mai jos.

Descrierea problemei:
[descrie ce se întâmplă versus ce ar trebui să se întâmple]

Pași de reproducere:
1.
2.

Te rog:
- Identifică cauza exactă (root cause)
- Explică de ce apare
- Oferă soluția completă, inclusiv codul modificat
- Menționează eventualele efecte secundare`,
    },
    {
      id: "feature",
      name: "Funcționalitate nouă",
      description: "Implementează o funcționalitate nouă pe baza codului existent.",
      content: `Vreau să adaug o funcționalitate nouă proiectului de mai jos.

Cerință:
[descrie funcționalitatea dorită]

Te rog:
- Respectă stilul, structura și convențiile existente ale proiectului
- Listează fișierele care trebuie create sau modificate
- Oferă codul complet pentru fiecare modificare
- Explică pe scurt deciziile de implementare`,
    },
    {
      id: "explain",
      name: "Explică codul",
      description: "Explicații clare despre cum funcționează proiectul.",
      content: `Explică cum funcționează proiectul de mai jos.

Te rog:
- Oferă o imagine de ansamblu asupra arhitecturii
- Descrie rolul fișierelor principale și cum interacționează
- Explică fluxul de date și logica de bază
- Folosește un limbaj clar, potrivit pentru cineva care vede codul prima dată`,
    },
    {
      id: "docs",
      name: "Documentație",
      description: "Generează documentație sau un README pentru proiect.",
      content: `Generează documentație pentru proiectul de mai jos.

Include:
- O descriere clară a scopului proiectului
- Instrucțiuni de instalare și rulare
- Structura proiectului
- Exemple de utilizare
- Secțiuni de configurare și variabile de mediu, dacă este cazul

Formatează totul ca un README în Markdown.`,
    },
  ],
}

export const INSTRUCTION_TEMPLATES: InstructionTemplate[] = TEMPLATES_BY_LOCALE.en

export function getInstructionTemplates(locale: Locale): InstructionTemplate[] {
  return TEMPLATES_BY_LOCALE[locale] ?? TEMPLATES_BY_LOCALE.en
}
