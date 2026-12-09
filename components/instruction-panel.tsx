"use client"

import { useEffect, useState } from "react"
import { BookmarkPlus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useI18n } from "@/components/language-provider"
import { cn } from "@/lib/utils"
import { getInstructionTemplates, type InstructionTemplate } from "@/lib/templates"

const CUSTOM_TEMPLATES_KEY = "ctxpack-custom-templates"

type InstructionPanelProps = {
  templateId: string
  instructions: string
  onSelectTemplate: (id: string, customContent?: string) => void
  onChangeInstructions: (value: string) => void
}

export function InstructionPanel({
  templateId,
  instructions,
  onSelectTemplate,
  onChangeInstructions,
}: InstructionPanelProps) {
  const { locale, t } = useI18n()
  const builtInTemplates = getInstructionTemplates(locale)

  const [customTemplates, setCustomTemplates] = useState<InstructionTemplate[]>([])
  const [saving, setSaving] = useState(false)
  const [newName, setNewName] = useState("")

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CUSTOM_TEMPLATES_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        setCustomTemplates(
          parsed.filter(
            (item): item is InstructionTemplate =>
              typeof item?.id === "string" &&
              typeof item?.name === "string" &&
              typeof item?.content === "string",
          ),
        )
      }
    } catch {
      // Ignore malformed storage
    }
  }, [])

  const persistCustom = (next: InstructionTemplate[]) => {
    setCustomTemplates(next)
    try {
      window.localStorage.setItem(CUSTOM_TEMPLATES_KEY, JSON.stringify(next))
    } catch {
      // Ignore storage write errors
    }
  }

  const handleSaveCustom = () => {
    const name = newName.trim()
    const content = instructions.trim()
    if (!name || !content) return
    const id = `saved-${Date.now()}`
    const created: InstructionTemplate = {
      id,
      name,
      description: name,
      content,
    }
    persistCustom([...customTemplates, created])
    onSelectTemplate(id, content)
    setNewName("")
    setSaving(false)
  }

  const handleDeleteCustom = (id: string) => {
    persistCustom(customTemplates.filter((item) => item.id !== id))
    if (templateId === id) {
      onSelectTemplate("custom", instructions)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {builtInTemplates.map((template) => {
          const active = template.id === templateId
          return (
            <button
              key={template.id}
              type="button"
              onClick={() => onSelectTemplate(template.id)}
              title={template.description}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                active
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-muted/40 text-muted-foreground hover:border-primary/50 hover:text-foreground",
              )}
            >
              {template.name}
            </button>
          )
        })}

        {customTemplates.map((template) => {
          const active = template.id === templateId
          return (
            <span
              key={template.id}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border pl-3 pr-1.5 py-1 text-xs font-medium transition-colors",
                active
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-muted/40 text-muted-foreground hover:border-primary/50 hover:text-foreground",
              )}
            >
              <button
                type="button"
                onClick={() => onSelectTemplate(template.id, template.content)}
                className="cursor-pointer"
              >
                {template.name}
              </button>
              <button
                type="button"
                onClick={() => handleDeleteCustom(template.id)}
                aria-label={t.instructions.deleteTemplateAria(template.name)}
                className="rounded-full p-0.5 text-muted-foreground hover:bg-destructive/20 hover:text-destructive"
              >
                <X className="size-3" />
              </button>
            </span>
          )
        })}
      </div>

      <Textarea
        value={instructions}
        onChange={(e) => onChangeInstructions(e.target.value)}
        placeholder={t.instructions.placeholder}
        className="min-h-44 resize-y bg-card font-mono text-sm leading-relaxed"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{t.instructions.hint}</p>

        {instructions.trim().length > 0 && !saving && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => setSaving(true)}
          >
            <BookmarkPlus className="size-3.5" />
            {t.instructions.saveTemplate}
          </Button>
        )}
      </div>

      {saving && (
        <div className="flex items-center gap-2">
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={t.instructions.templateNamePlaceholder}
            className="h-8 text-xs"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSaveCustom()
              if (e.key === "Escape") {
                setSaving(false)
                setNewName("")
              }
            }}
          />
          <Button
            type="button"
            size="sm"
            className="h-8 text-xs"
            disabled={!newName.trim()}
            onClick={handleSaveCustom}
          >
            {t.instructions.save}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 text-xs"
            onClick={() => {
              setSaving(false)
              setNewName("")
            }}
          >
            {t.instructions.cancel}
          </Button>
        </div>
      )}
    </div>
  )
}
