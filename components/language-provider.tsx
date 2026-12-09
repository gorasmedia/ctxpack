"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react"
import {
  DICTIONARIES,
  LOCALES,
  detectBrowserLocale,
  getLocaleOption,
  type Dictionary,
  type Locale,
} from "@/lib/i18n"

const STORAGE_KEY = "ctxpack-locale"

function isLocale(value: string | null): value is Locale {
  return value !== null && LOCALES.some((l) => l.code === value)
}

type I18nContextValue = {
  locale: Locale
  setLocale: (locale: Locale) => void
  t: Dictionary
  numberLocale: string
}

const I18nContext = createContext<I18nContextValue | null>(null)

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en")

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY)
      if (isLocale(saved)) {
        setLocaleState(saved)
        return
      }
    } catch {
      // Ignore storage access errors (e.g., private mode restrictions).
    }
    setLocaleState(detectBrowserLocale(window.navigator.language))
  }, [])

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Ignore storage write errors.
    }
  }, [])

  const value = useMemo<I18nContextValue>(() => {
    const opt = getLocaleOption(locale)
    return {
      locale,
      setLocale,
      t: DICTIONARIES[locale],
      numberLocale: opt.numberLocale,
    }
  }, [locale, setLocale])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext)
  if (!ctx) {
    throw new Error("useI18n must be used within a LanguageProvider")
  }
  return ctx
}
