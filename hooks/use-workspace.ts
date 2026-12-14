"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { useI18n } from "@/components/language-provider"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { buildContext, type ContextFormat } from "@/lib/build-context"
import { analyzeContent } from "@/lib/file-analysis"
import {
  categorizeFile,
  extractDocxText,
  extractPdfText,
  extractPptxText,
  extractZipTextFiles,
  getExtension,
  isZip,
  ocrImage,
  readFileAsText,
  type ExtractedFile,
  type OcrLanguage,
} from "@/lib/file-extract"
import { parseGitHubTarget } from "@/lib/github"
import {
  matchesGitignore,
  parseGitignore,
  type GitignoreRule,
} from "@/lib/gitignore"
import { MODEL_TARGETS } from "@/lib/models"
import { scanSecrets } from "@/lib/secret-scanner"
import { clearSession, loadSession, saveSession } from "@/lib/session-store"
import { getInstructionTemplates } from "@/lib/templates"

function genId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`
}

function getRelativePath(file: File): string {
  return (
    (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
    file.name
  )
}

export function useWorkspace() {
  const { locale, t } = useI18n()

  const [files, setFiles] = useState<ExtractedFile[]>([])
  const [templateId, setTemplateId] = useState("custom")
  const [instructions, setInstructions] = useState("")
  const [modelId, setModelId] = useState(MODEL_TARGETS[0].id)
  const [includeTree, setIncludeTree] = useState(true)
  const [minifyCode, setMinifyCode] = useState(false)
  const [skeletonMode, setSkeletonMode] = useState(false)
  const [truncate, setTruncate] = useState(false)
  const [maxLines, setMaxLines] = useState(200)
  const [format, setFormat] = useState<ContextFormat>("markdown")
  const [redactSecrets, setRedactSecrets] = useState(false)
  const [ocrLang, setOcrLang] = useState<OcrLanguage>("eng")
  const [lastRepo, setLastRepo] = useState<string | undefined>(undefined)
  const sessionReadyRef = useRef(false)

  // Keep active built-in template synced when switching UI language.
  useEffect(() => {
    if (templateId === "custom" || templateId.startsWith("saved-")) return
    const template = getInstructionTemplates(locale).find(
      (item) => item.id === templateId,
    )
    if (template) setInstructions(template.content)
  }, [locale, templateId])

  const updateFile = useCallback(
    (id: string, patch: Partial<ExtractedFile>) => {
      setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)))
    },
    [],
  )

  const handleAddFiles = useCallback(
    async (incoming: File[]) => {
      const zips = incoming.filter(isZip)
      const regular = incoming.filter((f) => !isZip(f))

      for (const zip of zips) {
        try {
          const zipEntries = await extractZipTextFiles(zip)
          if (zipEntries.length === 0) {
            toast.warning(t.messages.zipNoTextFiles(zip.name))
            continue
          }
          const expanded: ExtractedFile[] = zipEntries.map((z) => {
            const analysis = analyzeContent(z.name, z.content)
            return {
              id: genId(),
              name: z.name,
              path: `${zip.name.replace(/\.zip$/i, "")}/${z.path}`,
              size: z.content.length,
              type: "text/plain",
              category: "text" as const,
              content: z.content,
              status: "done" as const,
              selected: !analysis.generated,
              tokens: analysis.tokens,
              generated: analysis.generated,
            }
          })
          setFiles((prev) => [...prev, ...expanded])
        } catch (err) {
          toast.error(
            t.messages.zipUnpackError(
              zip.name,
              err instanceof Error ? err.message : t.messages.zipInvalidArchive,
            ),
          )
        }
      }

      // Respect root `.gitignore` when a folder is dropped or selected.
      let gitignoreRules: GitignoreRule[] = []
      let gitignoreRootPrefix = ""
      const gitignoreFile = regular.find((f) => {
        const rel = getRelativePath(f)
        return f.name === ".gitignore" && rel.split("/").length <= 2
      })
      if (gitignoreFile) {
        try {
          gitignoreRules = parseGitignore(await gitignoreFile.text())
          const rel = getRelativePath(gitignoreFile)
          const idx = rel.lastIndexOf("/")
          gitignoreRootPrefix = idx >= 0 ? rel.slice(0, idx + 1) : ""
        } catch {
          // Ignore unreadable .gitignore
        }
      }

      const filteredRegular =
        gitignoreRules.length === 0
          ? regular
          : regular.filter((file) => {
              if (file.name === ".gitignore") return true
              const rel = getRelativePath(file)
              const relativeToRoot =
                gitignoreRootPrefix && rel.startsWith(gitignoreRootPrefix)
                  ? rel.slice(gitignoreRootPrefix.length)
                  : rel
              return !matchesGitignore(relativeToRoot, gitignoreRules)
            })

      const entries = filteredRegular.map((file) => {
        const category = categorizeFile(file)
        const entry: ExtractedFile = {
          id: genId(),
          name: file.name,
          path: getRelativePath(file),
          size: file.size,
          type: file.type,
          category,
          content: "",
          status: category === "image" ? "pending" : "extracting",
          selected: true,
          file,
        }
        return { entry, file }
      })

      setFiles((prev) => [...prev, ...entries.map((e) => e.entry)])

      await Promise.all(
        entries.map(async ({ entry, file }) => {
          if (entry.category === "image") return
          try {
            const content =
              entry.category === "pdf"
                ? await extractPdfText(file)
                : entry.category === "docx"
                  ? await extractDocxText(file)
                  : entry.category === "pptx"
                    ? await extractPptxText(file)
                    : await readFileAsText(file)
            const analysis = analyzeContent(entry.name, content)
            updateFile(entry.id, {
              content,
              status: "done",
              tokens: analysis.tokens,
              generated: analysis.generated,
              selected: !analysis.generated,
            })
          } catch (err) {
            updateFile(entry.id, {
              status: "error",
              selected: false,
              error:
                err instanceof Error ? err.message : t.messages.extractError,
            })
          }
        }),
      )
    },
    [t, updateFile],
  )

  const handleOcr = useCallback(
    async (id: string) => {
      const target = files.find((f) => f.id === id)
      if (!target?.file) return
      updateFile(id, { status: "extracting", progress: 0 })
      try {
        const text = await ocrImage(
          target.file,
          (progress) => updateFile(id, { progress }),
          ocrLang,
        )
        const content = text || t.messages.ocrNoText
        updateFile(id, {
          content,
          status: "done",
          selected: true,
          tokens: analyzeContent(target.name, content).tokens,
        })
      } catch (err) {
        updateFile(id, {
          status: "error",
          selected: false,
          error: err instanceof Error ? err.message : t.messages.ocrFailed,
        })
      }
    },
    [files, ocrLang, t, updateFile],
  )

  const handleSelectTemplate = useCallback(
    (id: string, customContent?: string) => {
      setTemplateId(id)
      if (customContent !== undefined) {
        setInstructions(customContent)
        return
      }
      const template = getInstructionTemplates(locale).find((item) => item.id === id)
      if (template) setInstructions(template.content)
    },
    [locale],
  )

  const handleImportGitHub = useCallback(
    async (repoInput: string): Promise<boolean> => {
      const parsed = parseGitHubTarget(repoInput)
      if (!parsed) {
        toast.error(t.uploader.githubInvalid)
        return false
      }
      try {
        const res = await fetch(
          `/api/github?repo=${encodeURIComponent(repoInput.trim())}`,
        )
        if (!res.ok) {
          const data = (await res.json().catch(() => null)) as {
            error?: string
          } | null
          toast.error(data?.error || t.uploader.githubFailed)
          return false
        }

        if (res.headers.get("X-Ctxpack-Kind") === "diff") {
          const filename =
            res.headers.get("X-Ctxpack-Filename") || `${parsed.repo}.diff`
          const diffFile = new File([await res.text()], filename, {
            type: "text/plain",
          })
          await handleAddFiles([diffFile])
          setInstructions((prev) => {
            if (prev.trim()) return prev
            const review = getInstructionTemplates(locale).find(
              (item) => item.id === "code-review",
            )
            if (review) setTemplateId("code-review")
            return review?.content ?? prev
          })
          return true
        }

        const zipFile = new File([await res.blob()], `${parsed.repo}.zip`, {
          type: "application/zip",
        })
        await handleAddFiles([zipFile])
        if (parsed.kind === "repo") {
          setLastRepo(
            parsed.branch
              ? `${parsed.owner}/${parsed.repo}@${parsed.branch}`
              : `${parsed.owner}/${parsed.repo}`,
          )
        }
        return true
      } catch {
        toast.error(t.uploader.githubFailed)
        return false
      }
    },
    [handleAddFiles, locale, t],
  )

  const handleToggleFile = useCallback((id: string) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === id ? { ...f, selected: !f.selected } : f)),
    )
  }, [])

  const handleToggleMany = useCallback((ids: string[], selected: boolean) => {
    const idSet = new Set(ids)
    setFiles((prev) =>
      prev.map((f) =>
        idSet.has(f.id) && f.status === "done" ? { ...f, selected } : f,
      ),
    )
  }, [])

  const handleToggleExtension = useCallback((ext: string, selected: boolean) => {
    setFiles((prev) =>
      prev.map((f) => {
        if (f.status !== "done") return f
        const fileExt = getExtension(f.name) || "other"
        return fileExt === ext ? { ...f, selected } : f
      }),
    )
  }, [])

  const handleRemoveFile = useCallback((id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id))
  }, [])

  const handleClear = useCallback(() => {
    setFiles([])
    setLastRepo(undefined)
    void clearSession()
  }, [])

  const handleSelectAll = useCallback((selected: boolean) => {
    setFiles((prev) =>
      prev.map((f) => (f.status === "done" ? { ...f, selected } : f)),
    )
  }, [])

  const handleRemoveGenerated = useCallback(() => {
    setFiles((prev) =>
      prev.map((f) => (f.generated ? { ...f, selected: false } : f)),
    )
  }, [])

  // On mount: honor `?repo=` & `?format=` URL params, otherwise restore IndexedDB session.
  useEffect(() => {
    let cancelled = false
    const init = async () => {
      const params = new URLSearchParams(window.location.search)
      const urlFormat = params.get("format")
      if (urlFormat === "xml" || urlFormat === "markdown") {
        setFormat(urlFormat)
      }
      const urlRepo = params.get("repo")
      if (urlRepo) {
        sessionReadyRef.current = true
        await handleImportGitHub(urlRepo)
        return
      }
      const saved = await loadSession()
      if (!cancelled && saved) {
        setFiles(saved.files)
        setInstructions(saved.instructions)
        setTemplateId(saved.templateId)
        setModelId(saved.modelId)
        if (!urlFormat) setFormat(saved.format)
        setIncludeTree(saved.includeTree)
        setMinifyCode(saved.minifyCode)
        setSkeletonMode(Boolean(saved.skeletonMode))
        setTruncate(saved.truncate)
        setMaxLines(saved.maxLines)
        setRedactSecrets(saved.redactSecrets)
        setLastRepo(saved.lastRepo)
      }
      sessionReadyRef.current = true
    }
    void init()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Persist workspace state to IndexedDB (debounced).
  useEffect(() => {
    if (!sessionReadyRef.current) return
    const timer = setTimeout(() => {
      void saveSession({
        files,
        instructions,
        templateId,
        modelId,
        format,
        includeTree,
        minifyCode,
        skeletonMode,
        truncate,
        maxLines,
        redactSecrets,
        lastRepo,
      })
    }, 400)
    return () => clearTimeout(timer)
  }, [
    files,
    instructions,
    templateId,
    modelId,
    format,
    includeTree,
    minifyCode,
    skeletonMode,
    truncate,
    maxLines,
    redactSecrets,
    lastRepo,
  ])

  const debouncedInstructions = useDebouncedValue(instructions, 250)

  const secretCount = useMemo(() => {
    let total = scanSecrets(debouncedInstructions).count
    for (const f of files) {
      if (f.selected && f.status === "done" && f.content) {
        total += scanSecrets(f.content).count
      }
    }
    return total
  }, [debouncedInstructions, files])

  const context = useMemo(
    () =>
      buildContext(debouncedInstructions, files, {
        includeTree,
        minifyCode,
        skeletonMode,
        maxLinesPerFile: truncate ? maxLines : undefined,
        format,
        redactSecrets,
      }),
    [
      debouncedInstructions,
      files,
      includeTree,
      minifyCode,
      skeletonMode,
      truncate,
      maxLines,
      format,
      redactSecrets,
    ],
  )

  const generatedCount = files.filter((f) => f.generated && f.selected).length

  return {
    files,
    templateId,
    instructions,
    setInstructions,
    setTemplateId,
    modelId,
    setModelId,
    includeTree,
    setIncludeTree,
    minifyCode,
    setMinifyCode,
    skeletonMode,
    setSkeletonMode,
    truncate,
    setTruncate,
    maxLines,
    setMaxLines,
    format,
    setFormat,
    redactSecrets,
    setRedactSecrets,
    ocrLang,
    setOcrLang,
    lastRepo,
    secretCount,
    generatedCount,
    context,
    handleAddFiles,
    handleImportGitHub,
    handleOcr,
    handleSelectTemplate,
    handleToggleFile,
    handleToggleMany,
    handleToggleExtension,
    handleRemoveFile,
    handleClear,
    handleSelectAll,
    handleRemoveGenerated,
  }
}
