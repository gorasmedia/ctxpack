"use client"

import {
  FileText,
  FileCode,
  FileImage,
  File as FileIcon,
} from "lucide-react"
import type { FileCategory } from "@/lib/file-extract"
import { cn } from "@/lib/utils"

export function CategoryIcon({
  category,
  className = "size-4 shrink-0",
}: {
  category: FileCategory
  className?: string
}) {
  if (category === "image") return <FileImage className={cn(className, "text-chart-2")} />
  if (category === "pdf") return <FileText className={cn(className, "text-chart-5")} />
  if (category === "docx") return <FileText className={cn(className, "text-chart-1")} />
  if (category === "pptx") return <FileText className={cn(className, "text-chart-3")} />
  if (category === "text") return <FileCode className={cn(className, "text-primary")} />
  return <FileIcon className={cn(className, "text-muted-foreground")} />
}
