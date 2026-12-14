"use client"

import { FolderUp, Globe, Sparkles } from "lucide-react"
import { ContextPreview } from "@/components/context-preview"
import { FileUploader } from "@/components/file-uploader"
import { InstructionPanel } from "@/components/instruction-panel"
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
import { useWorkspace } from "@/hooks/use-workspace"
import { LOCALES, type Locale } from "@/lib/i18n"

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
  const ws = useWorkspace()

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
              files={ws.files}
              onAddFiles={ws.handleAddFiles}
              onImportGitHub={ws.handleImportGitHub}
              lastRepo={ws.lastRepo}
              shareFormat={ws.format}
              onRemove={ws.handleRemoveFile}
              onClear={ws.handleClear}
              onOcr={ws.handleOcr}
              ocrLang={ws.ocrLang}
              onOcrLangChange={ws.setOcrLang}
              onToggle={ws.handleToggleFile}
              onToggleMany={ws.handleToggleMany}
              onToggleExtension={ws.handleToggleExtension}
              onSelectAll={ws.handleSelectAll}
              generatedCount={ws.generatedCount}
              onRemoveGenerated={ws.handleRemoveGenerated}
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
              templateId={ws.templateId}
              instructions={ws.instructions}
              onSelectTemplate={ws.handleSelectTemplate}
              onChangeInstructions={(value) => {
                ws.setInstructions(value)
                ws.setTemplateId("custom")
              }}
            />
          </section>
        </div>

        <div className="lg:sticky lg:top-6 lg:h-fit">
          <ContextPreview
            context={ws.context}
            format={ws.format}
            onFormatChange={ws.setFormat}
            secretCount={ws.secretCount}
            redactSecrets={ws.redactSecrets}
            onRedactSecretsChange={ws.setRedactSecrets}
            modelId={ws.modelId}
            onModelChange={ws.setModelId}
            includeTree={ws.includeTree}
            onIncludeTreeChange={ws.setIncludeTree}
            minifyCode={ws.minifyCode}
            onMinifyCodeChange={ws.setMinifyCode}
            skeletonMode={ws.skeletonMode}
            onSkeletonModeChange={ws.setSkeletonMode}
            truncate={ws.truncate}
            onTruncateChange={ws.setTruncate}
            maxLines={ws.maxLines}
            onMaxLinesChange={ws.setMaxLines}
          />
        </div>
      </div>
    </main>
  )
}
