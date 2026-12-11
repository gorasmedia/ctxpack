"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { FolderUp, Sparkles, Globe } from "lucide-react"
import { toast } from "sonner"
import { FileUploader } from "@/components/file-uploader"
import { InstructionPanel } from "@/components/instruction-panel"
import { ContextPreview } from "@/components/context-preview"
import { useI18n } from "@/components/language-provider"
import { Logo } from "@/components/logo"
import { ThemeToggle } from "@/components/theme-toggle"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
import { buildContext, type ContextFormat } from "@/lib/build-context"
import { analyzeContent } from "@/lib/file-analysis"
import { parseGitHubTarget } from "@/lib/github"
import { matchesGitignore, parseGitignore, type GitignoreRule } from "@/lib/gitignore"
import { scanSecrets } from "@/lib/secret-scanner"
import { clearSession, loadSession, saveSession } from "@/lib/session-store"
import { LOCALES, type Locale } from "@/lib/i18n"
import { MODEL_TARGETS } from "@/lib/models"
import { getInstructionTemplates } from "@/lib/templates"
import { useDebouncedValue } from "@/hooks/use-debounced-value"

function SectionHeader({
  step,
  icon: Icon,
  title,
  subtitle,
}: {
  step: number
  icon: React.ComponentType<{ className?: string }>
  title: string
  subtitle: string
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex size-8 items-center justify-center rounded-md border border-border bg-muted/50 text-primary">
        <Icon className="size-4" />
      </div>
      <div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-muted-foreground">
            0{step}
          </span>
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        </div>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  )
}

export default function Page() {
  const { locale, setLocale, t } = useI18n()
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

  // Keep an active built-in preset template synchronized when the user switches UI language.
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
      const genId = () =>
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`

      // Expand any zip archives into individual text-file entries.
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
              // Generated files (minified, lockfiles) start deselected.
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

      // If a dropped/uploaded folder includes a `.gitignore`, respect its rules.
      let gitignoreRules: GitignoreRule[] = []
      let gitignoreRootPrefix = ""
      const gitignoreFile = regular.find((f) => {
        const rel =
          (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name
        return f.name === ".gitignore" && rel.split("/").length <= 2
      })
      if (gitignoreFile) {
        try {
          gitignoreRules = parseGitignore(await gitignoreFile.text())
          const rel =
            (gitignoreFile as File & { webkitRelativePath?: string })
              .webkitRelativePath || gitignoreFile.name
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
              const rel =
                (file as File & { webkitRelativePath?: string })
                  .webkitRelativePath || file.name
              const relativeToRoot =
                gitignoreRootPrefix && rel.startsWith(gitignoreRootPrefix)
                  ? rel.slice(gitignoreRootPrefix.length)
                  : rel
              return !matchesGitignore(relativeToRoot, gitignoreRules)
            })

      // Create all entries up front, then process extraction in parallel.
      const entries = filteredRegular.map((file) => {
        const id = genId()
        const category = categorizeFile(file)
        const entry: ExtractedFile = {
          id,
          name: file.name,
          path:
            (file as File & { webkitRelativePath?: string })
              .webkitRelativePath || file.name,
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

        const kind = res.headers.get("X-Ctxpack-Kind")
        if (kind === "diff") {
          const filename =
            res.headers.get("X-Ctxpack-Filename") || `${parsed.repo}.diff`
          const diffText = await res.text()
          const diffFile = new File([diffText], filename, {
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

        const blob = await res.blob()
        const zipFile = new File([blob], `${parsed.repo}.zip`, {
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

  const handleToggleExtension = useCallback((ext: string, selected: boolean) => {
    setFiles((prev) =>
      prev.map((f) => {
        if (f.status !== "done") return f
        const fileExt = getExtension(f.name) || "other"
        return fileExt === ext ? { ...f, selected } : f
      }),
    )
  }, [])

  const handleToggleFile = useCallback(
    (id: string) => {
      setFiles((prev) =>
        prev.map((f) => (f.id === id ? { ...f, selected: !f.selected } : f)),
      )
    },
    [],
  )

  const handleToggleMany = useCallback((ids: string[], selected: boolean) => {
    const idSet = new Set(ids)
    setFiles((prev) =>
      prev.map((f) =>
        idSet.has(f.id) && f.status === "done" ? { ...f, selected } : f,
      ),
    )
  }, [])

  // On mount: honor `?repo=` & `?format=` URL params, otherwise restore local session.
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

  // Persist workspace state to IndexedDB (debounced) so F5 never loses loaded files.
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

  // Debounce the instruction text so we don't re-tokenize on every keystroke.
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

  const handleRemoveGenerated = useCallback(() => {
    setFiles((prev) =>
      prev.map((f) => (f.generated ? { ...f, selected: false } : f)),
    )
  }, [])

  const handleSelectAll = useCallback((selected: boolean) => {
    setFiles((prev) =>
      prev.map((f) => (f.status === "done" ? { ...f, selected } : f)),
    )
  }, [])

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo className="size-9 shrink-0" />
            <div>
              <h1 className="font-mono text-base font-semibold tracking-tight text-foreground">
                ctxpack
              </h1>
              <p className="text-xs text-muted-foreground">
                {t.header.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle label={t.header.themeToggle} />
            <Select
              value={locale}
              onValueChange={(value) => setLocale(value as Locale)}
            >
              <SelectTrigger
                className="h-8 w-[124px] gap-1.5 text-xs"
                aria-label={t.header.languageLabel}
              >
                <Globe className="size-3.5 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                {LOCALES.map((item) => (
                  <SelectItem
                    key={item.code}
                    value={item.code}
                    className="text-xs"
                  >
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-8">
          <section className="flex flex-col gap-4">
            <SectionHeader
              step={1}
              icon={FolderUp}
              title={t.steps.uploadTitle}
              subtitle={t.steps.uploadSubtitle}
            />
            <FileUploader
              files={files}
              onAddFiles={handleAddFiles}
              onImportGitHub={handleImportGitHub}
              lastRepo={lastRepo}
              shareFormat={format}
              onRemove={(id) =>
                setFiles((prev) => prev.filter((f) => f.id !== id))
              }
              onClear={() => {
                setFiles([])
                setLastRepo(undefined)
                void clearSession()
              }}
              onOcr={handleOcr}
              ocrLang={ocrLang}
              onOcrLangChange={setOcrLang}
              onToggle={handleToggleFile}
              onToggleMany={handleToggleMany}
              onToggleExtension={handleToggleExtension}
              onSelectAll={handleSelectAll}
              generatedCount={generatedCount}
              onRemoveGenerated={handleRemoveGenerated}
            />
          </section>

          <section className="flex flex-col gap-4">
            <SectionHeader
              step={2}
              icon={Sparkles}
              title={t.steps.instructionsTitle}
              subtitle={t.steps.instructionsSubtitle}
            />
            <InstructionPanel
              templateId={templateId}
              instructions={instructions}
              onSelectTemplate={handleSelectTemplate}
              onChangeInstructions={(value) => {
                setInstructions(value)
                setTemplateId("custom")
              }}
            />
          </section>
        </div>

        <div className="lg:sticky lg:top-6 lg:h-fit">
          <ContextPreview
            context={context}
            format={format}
            onFormatChange={setFormat}
            secretCount={secretCount}
            redactSecrets={redactSecrets}
            onRedactSecretsChange={setRedactSecrets}
            modelId={modelId}
            onModelChange={setModelId}
            includeTree={includeTree}
            onIncludeTreeChange={setIncludeTree}
            minifyCode={minifyCode}
            onMinifyCodeChange={setMinifyCode}
            skeletonMode={skeletonMode}
            onSkeletonModeChange={setSkeletonMode}
            truncate={truncate}
            onTruncateChange={setTruncate}
            maxLines={maxLines}
            onMaxLinesChange={setMaxLines}
          />
        </div>
      </div>
    </main>
  )
}
