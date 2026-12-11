"use client"

import { useEffect, useState } from "react"
import { Moon, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"

const THEME_KEY = "ctxpack-theme"

export function ThemeToggle({ label }: { label: string }) {
  const [dark, setDark] = useState(true)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_KEY)
      const isDark = saved ? saved === "dark" : true
      setDark(isDark)
      document.documentElement.classList.toggle("dark", isDark)
    } catch {
      // Keep default dark theme
    }
  }, [])

  const toggle = () => {
    const next = !dark
    setDark(next)
    document.documentElement.classList.toggle("dark", next)
    try {
      window.localStorage.setItem(THEME_KEY, next ? "dark" : "light")
    } catch {
      // Ignore storage write errors
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      className="size-8 shrink-0"
      onClick={toggle}
      aria-label={label}
      title={label}
    >
      {dark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
    </Button>
  )
}
