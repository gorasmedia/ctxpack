import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { Toaster } from '@/components/ui/sonner'
import { LanguageProvider } from '@/components/language-provider'
import './globals.css'

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" })
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" })

const SITE_URL = 'https://ctxpack.itonedev.com'
const SITE_TITLE = 'ctxpack — Pack code, docs & GitHub repos into LLM context'
const SITE_DESCRIPTION =
  'Free, 100% client-side tool to pack local files, folders, PDFs, DOCX, images (OCR), or public GitHub repos into clean Markdown or XML context for ChatGPT, Claude, Gemini, DeepSeek, Qwen, and Llama — with real BPE token counting and 1-click secret redaction.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: '%s | ctxpack',
  },
  description: SITE_DESCRIPTION,
  applicationName: 'ctxpack',
  keywords: [
    'ctxpack',
    'LLM context generator',
    'AI prompt builder',
    'pack codebase for LLM',
    'GitHub repo to prompt',
    'Markdown XML context',
    'Claude XML context',
    'ChatGPT code context',
    'DeepSeek Qwen prompt',
    'BPE token counter',
    'secret redaction',
    'generador de contexto IA',
    'empaquetar repositorio para IA',
  ],
  authors: [{ name: 'Anatolie Goras', url: 'https://github.com/gorasmedia' }],
  creator: 'Anatolie Goras',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    url: SITE_URL,
    siteName: 'ctxpack',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    locale: 'en_US',
    alternateLocale: ['es_ES', 'ro_RO'],
  },
  twitter: {
    card: 'summary',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`dark bg-background ${geist.variable} ${geistMono.variable}`}>
      <body className="font-sans antialiased">
        <LanguageProvider>
          {children}
          <Toaster richColors position="bottom-right" />
        </LanguageProvider>
      </body>
    </html>
  )
}
