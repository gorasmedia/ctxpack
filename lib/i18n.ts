export type Locale = "en" | "es" | "ro"

export type LocaleOption = {
  code: Locale
  label: string
  shortLabel: string
  numberLocale: string
}

export const LOCALES: LocaleOption[] = [
  { code: "en", label: "English", shortLabel: "EN", numberLocale: "en-US" },
  { code: "es", label: "Español", shortLabel: "ES", numberLocale: "es-ES" },
  { code: "ro", label: "Română", shortLabel: "RO", numberLocale: "ro-RO" },
]

export function getLocaleOption(locale: Locale): LocaleOption {
  return LOCALES.find((l) => l.code === locale) ?? LOCALES[0]
}

export function detectBrowserLocale(lang?: string): Locale {
  if (!lang) return "en"
  const normalized = lang.toLowerCase()
  if (normalized.startsWith("es")) return "es"
  if (normalized.startsWith("ro")) return "ro"
  return "en"
}

export type Dictionary = {
  header: {
    subtitle: string
    languageLabel: string
    themeToggle: string
  }
  steps: {
    uploadTitle: string
    uploadSubtitle: string
    instructionsTitle: string
    instructionsSubtitle: string
  }
  uploader: {
    dropTitle: string
    dropSubtitle: string
    filesButton: string
    folderButton: string
    inContext: (selected: number, total: number) => string
    selectAll: string
    deselectAll: string
    clearAll: string
    filterPlaceholder: string
    generatedWarning: (count: number) => string
    excludeButton: string
    generatedBadge: string
    extractText: string
    statusOcr: string
    statusProcessing: string
    statusError: string
    statusWaiting: string
    chars: string
    tok: string
    ocrLanguageLabel: string
    includeAria: (path: string) => string
    removeAria: (path: string) => string
    githubPlaceholder: string
    githubImport: string
    githubImporting: string
    githubInvalid: string
    githubFailed: string
    viewList: string
    viewTree: string
    shareLink: string
    linkCopied: string
  }
  instructions: {
    placeholder: string
    hint: string
    saveTemplate: string
    templateNamePlaceholder: string
    save: string
    cancel: string
    deleteTemplateAria: (name: string) => string
  }
  preview: {
    title: string
    copy: string
    copied: string
    copyShortcutTitle: string
    fileTree: string
    minifyCode: string
    skeletonMode: string
    splitChunks: string
    copyPart: (part: number, total: number) => string
    truncate: string
    linesUnit: string
    tokens: string
    words: string
    characters: string
    estCost: string
    contextWindow: string
    overLimit: string
    nearLimit: (percent: number) => string
    emptyState: string
    copyError: string
    formatLabel: string
    secretsDetected: (count: number) => string
    secretsRedacted: (count: number) => string
    redactSecrets: string
    showOriginal: string
  }
  messages: {
    zipNoTextFiles: (name: string) => string
    zipUnpackError: (name: string, detail: string) => string
    zipInvalidArchive: string
    extractError: string
    ocrFailed: string
    ocrNoText: string
  }
}

export const DICTIONARIES: Record<Locale, Dictionary> = {
  en: {
    header: {
      subtitle: "Build context from files and instructions for any AI",
      languageLabel: "Interface language",
      themeToggle: "Toggle light/dark theme",
    },
    steps: {
      uploadTitle: "Upload your project",
      uploadSubtitle: "Code, text, PDFs, or images — content becomes context",
      instructionsTitle: "Define your instructions",
      instructionsSubtitle: "Choose a template and adjust it, or write from scratch",
    },
    uploader: {
      dropTitle: "Drag and drop files or folders here, or click to upload",
      dropSubtitle: "Code, text, PDF, DOCX, PPTX, images, folders, or .zip — any file type",
      filesButton: "Files",
      folderButton: "Folder",
      inContext: (selected, total) => `${selected}/${total} in context`,
      selectAll: "Select all",
      deselectAll: "Deselect all",
      clearAll: "Clear all",
      filterPlaceholder: "Filter files by name or path...",
      generatedWarning: (count) =>
        `${count} generated file${count === 1 ? "" : "s"} (minified/lockfile). Wastes valuable tokens for AI.`,
      excludeButton: "Exclude",
      generatedBadge: "Generated",
      extractText: "Extract text",
      statusOcr: "OCR",
      statusProcessing: "Processing",
      statusError: "Error",
      statusWaiting: "Waiting",
      chars: "chars",
      tok: "tok",
      ocrLanguageLabel: "OCR language",
      includeAria: (path) => `Include ${path} in context`,
      removeAria: (path) => `Remove ${path}`,
      githubPlaceholder: "github.com/owner/repo, PR, or commit URL",
      githubImport: "Import",
      githubImporting: "Importing...",
      githubInvalid: "Enter a valid GitHub URL or owner/repo.",
      githubFailed: "Could not import repository from GitHub.",
      viewList: "List",
      viewTree: "Tree",
      shareLink: "Share link",
      linkCopied: "Shareable link copied!",
    },
    instructions: {
      placeholder: "Write your AI instructions here, or choose a template above...",
      hint: "Templates are only a starting point — edit the text above however you like.",
      saveTemplate: "Save template",
      templateNamePlaceholder: "Template name...",
      save: "Save",
      cancel: "Cancel",
      deleteTemplateAria: (name) => `Delete template ${name}`,
    },
    preview: {
      title: "Generated context",
      copy: "Copy",
      copied: "Copied!",
      copyShortcutTitle: "Copy context (Ctrl/Cmd + Shift + C)",
      fileTree: "File tree",
      minifyCode: "Minify code",
      skeletonMode: "Skeleton",
      splitChunks: "Split parts",
      copyPart: (part, total) => `Copy ${part}/${total}`,
      truncate: "Truncate",
      linesUnit: "lines",
      tokens: "Tokens",
      words: "Words",
      characters: "Characters",
      estCost: "Est. cost",
      contextWindow: "Context window",
      overLimit: "Over the limit — deselect files or enable minification.",
      nearLimit: (percent) => `Near the limit (${percent}%).`,
      emptyState: "Add instructions or files to generate context.",
      copyError: "Could not copy to clipboard. Try downloading as .md instead.",
      formatLabel: "Output format",
      secretsDetected: (count) =>
        `${count} potential secret${count === 1 ? "" : "s"} detected (API keys / tokens / .env).`,
      secretsRedacted: (count) =>
        `${count} secret${count === 1 ? "" : "s"} redacted as [REDACTED].`,
      redactSecrets: "Redact secrets",
      showOriginal: "Undo",
    },
    messages: {
      zipNoTextFiles: (name) => `No supported text files found in ${name}.`,
      zipUnpackError: (name, detail) => `Could not unpack ${name}: ${detail}`,
      zipInvalidArchive: "invalid or corrupted archive.",
      extractError: "Could not extract the file content.",
      ocrFailed: "OCR failed.",
      ocrNoText: "[No text was detected in the image]",
    },
  },
  es: {
    header: {
      subtitle: "Genera contexto a partir de archivos e instrucciones para cualquier IA",
      languageLabel: "Idioma de la interfaz",
      themeToggle: "Cambiar tema claro/oscuro",
    },
    steps: {
      uploadTitle: "Sube tu proyecto",
      uploadSubtitle: "Código, texto, PDF o imágenes — el contenido se convierte en contexto",
      instructionsTitle: "Define tus instrucciones",
      instructionsSubtitle: "Elige una plantilla y ajústala, o escribe desde cero",
    },
    uploader: {
      dropTitle: "Arrastra y suelta archivos o carpetas aquí, o haz clic para subir",
      dropSubtitle: "Código, texto, PDF, DOCX, PPTX, imágenes, carpetas o .zip — cualquier tipo de archivo",
      filesButton: "Archivos",
      folderButton: "Carpeta",
      inContext: (selected, total) => `${selected}/${total} en contexto`,
      selectAll: "Seleccionar todo",
      deselectAll: "Deseleccionar todo",
      clearAll: "Limpiar todo",
      filterPlaceholder: "Filtrar archivos por nombre o ruta...",
      generatedWarning: (count) =>
        `${count} archivo${count === 1 ? "" : "s"} generado${count === 1 ? "" : "s"} (minificado/lockfile). Desperdicia tokens valiosos para la IA.`,
      excludeButton: "Excluir",
      generatedBadge: "Generado",
      extractText: "Extraer texto",
      statusOcr: "OCR",
      statusProcessing: "Procesando",
      statusError: "Error",
      statusWaiting: "En espera",
      chars: "caract.",
      tok: "tok",
      ocrLanguageLabel: "Idioma OCR",
      includeAria: (path) => `Incluir ${path} en el contexto`,
      removeAria: (path) => `Eliminar ${path}`,
      githubPlaceholder: "github.com/usuario/repo, PR o URL de commit",
      githubImport: "Importar",
      githubImporting: "Importando...",
      githubInvalid: "Introduce una URL de GitHub o usuario/repo válidos.",
      githubFailed: "No se pudo importar el repositorio desde GitHub.",
      viewList: "Lista",
      viewTree: "Árbol",
      shareLink: "Compartir enlace",
      linkCopied: "¡Enlace copiado!",
    },
    instructions: {
      placeholder: "Escribe aquí tus instrucciones para la IA, o elige una plantilla arriba...",
      hint: "Las plantillas son solo un punto de partida — edita el texto como prefieras.",
      saveTemplate: "Guardar plantilla",
      templateNamePlaceholder: "Nombre de la plantilla...",
      save: "Guardar",
      cancel: "Cancelar",
      deleteTemplateAria: (name) => `Eliminar plantilla ${name}`,
    },
    preview: {
      title: "Contexto generado",
      copy: "Copiar",
      copied: "¡Copiado!",
      copyShortcutTitle: "Copiar contexto (Ctrl/Cmd + Shift + C)",
      fileTree: "Árbol de archivos",
      minifyCode: "Minificar código",
      skeletonMode: "Esqueleto",
      splitChunks: "Dividir partes",
      copyPart: (part, total) => `Copiar ${part}/${total}`,
      truncate: "Truncar",
      linesUnit: "líneas",
      tokens: "Tokens",
      words: "Palabras",
      characters: "Caracteres",
      estCost: "Coste est.",
      contextWindow: "Ventana de contexto",
      overLimit: "Supera el límite — deselecciona archivos o activa la minificación.",
      nearLimit: (percent) => `Cerca del límite (${percent}%).`,
      emptyState: "Añade instrucciones o archivos para generar el contexto.",
      copyError: "No se pudo copiar al portapapeles. Intenta descargar como .md.",
      formatLabel: "Formato de salida",
      secretsDetected: (count) =>
        `${count} posible${count === 1 ? "" : "s"} secreto${count === 1 ? "" : "s"} detectado${count === 1 ? "" : "s"} (claves API / tokens / .env).`,
      secretsRedacted: (count) =>
        `${count} secreto${count === 1 ? "" : "s"} ocultado${count === 1 ? "" : "s"} como [REDACTED].`,
      redactSecrets: "Ocultar secretos",
      showOriginal: "Deshacer",
    },
    messages: {
      zipNoTextFiles: (name) => `No se encontraron archivos de texto compatibles en ${name}.`,
      zipUnpackError: (name, detail) => `No se pudo descomprimir ${name}: ${detail}`,
      zipInvalidArchive: "archivo inválido o dañado.",
      extractError: "No se pudo extraer el contenido del archivo.",
      ocrFailed: "El OCR ha fallado.",
      ocrNoText: "[No se detectó texto en la imagen]",
    },
  },
  ro: {
    header: {
      subtitle: "Construiește context din fișiere și instrucțiuni pentru orice AI",
      languageLabel: "Limba interfeței",
      themeToggle: "Schimbă tema lumină/întuneric",
    },
    steps: {
      uploadTitle: "Încarcă proiectul",
      uploadSubtitle: "Cod, text, PDF sau imagini — conținutul devine context",
      instructionsTitle: "Definește instrucțiunile",
      instructionsSubtitle: "Alege un șablon și adaptează-l, sau scrie de la zero",
    },
    uploader: {
      dropTitle: "Trage fișiere sau foldere aici, sau apasă pentru a încărca",
      dropSubtitle: "Cod, text, PDF, DOCX, PPTX, imagini, foldere sau .zip — orice tip de fișier",
      filesButton: "Fișiere",
      folderButton: "Folder",
      inContext: (selected, total) => `${selected}/${total} în context`,
      selectAll: "Selectează tot",
      deselectAll: "Deselectează tot",
      clearAll: "Șterge tot",
      filterPlaceholder: "Filtrează fișiere după nume sau cale...",
      generatedWarning: (count) =>
        `${count} ${count === 1 ? "fișier generat" : "fișiere generate"} (minificat/lockfile). Consumă inutil tokeni pentru AI.`,
      excludeButton: "Exclude",
      generatedBadge: "Generat",
      extractText: "Extrage text",
      statusOcr: "OCR",
      statusProcessing: "Se procesează",
      statusError: "Eroare",
      statusWaiting: "În așteptare",
      chars: "caract.",
      tok: "tok",
      ocrLanguageLabel: "Limbă OCR",
      includeAria: (path) => `Include ${path} în context`,
      removeAria: (path) => `Elimină ${path}`,
      githubPlaceholder: "github.com/owner/repo, PR sau URL de commit",
      githubImport: "Importă",
      githubImporting: "Se importă...",
      githubInvalid: "Introdu un URL GitHub sau owner/repo valid.",
      githubFailed: "Nu s-a putut importa repository-ul din GitHub.",
      viewList: "Listă",
      viewTree: "Arbore",
      shareLink: "Copiază link",
      linkCopied: "Link partajabil copiat!",
    },
    instructions: {
      placeholder: "Scrie instrucțiunile pentru AI aici, sau alege un șablon de mai sus...",
      hint: "Șabloanele sunt doar un punct de plecare — editează textul cum dorești.",
      saveTemplate: "Salvează șablon",
      templateNamePlaceholder: "Nume șablon...",
      save: "Salvează",
      cancel: "Anulează",
      deleteTemplateAria: (name) => `Șterge șablonul ${name}`,
    },
    preview: {
      title: "Context generat",
      copy: "Copiază",
      copied: "Copiat!",
      copyShortcutTitle: "Copiază contextul (Ctrl/Cmd + Shift + C)",
      fileTree: "Arbore fișiere",
      minifyCode: "Minifică codul",
      skeletonMode: "Schelet",
      splitChunks: "Împarte în părți",
      copyPart: (part, total) => `Copiază ${part}/${total}`,
      truncate: "Trunchiază",
      linesUnit: "linii",
      tokens: "Tokeni",
      words: "Cuvinte",
      characters: "Caractere",
      estCost: "Cost est.",
      contextWindow: "Fereastră de context",
      overLimit: "Peste limită — deselectează fișiere sau activează minificarea.",
      nearLimit: (percent) => `Aproape de limită (${percent}%).`,
      emptyState: "Adaugă instrucțiuni sau fișiere pentru a genera contextul.",
      copyError: "Nu s-a putut copia în clipboard. Încearcă descărcarea ca .md.",
      formatLabel: "Format export",
      secretsDetected: (count) =>
        `${count} ${count === 1 ? "posibil secret detectat" : "posibile secrete detectate"} (chei API / tokeni / .env).`,
      secretsRedacted: (count) =>
        `${count} ${count === 1 ? "secret ascuns" : "secrete ascunse"} ca [REDACTED].`,
      redactSecrets: "Ascunde secretele",
      showOriginal: "Anulează",
    },
    messages: {
      zipNoTextFiles: (name) => `Nu s-au găsit fișiere text suportate în ${name}.`,
      zipUnpackError: (name, detail) => `Nu s-a putut dezarhiva ${name}: ${detail}`,
      zipInvalidArchive: "arhivă invalidă sau coruptă.",
      extractError: "Nu s-a putut extrage conținutul fișierului.",
      ocrFailed: "OCR a eșuat.",
      ocrNoText: "[Nu a fost detectat text în imagine]",
    },
  },
}
