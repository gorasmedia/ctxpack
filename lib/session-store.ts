import type { ContextFormat } from "./build-context"
import type { ExtractedFile } from "./file-extract"

export type StoredSession = {
  files: Omit<ExtractedFile, "file">[]
  instructions: string
  templateId: string
  modelId: string
  format: ContextFormat
  includeTree: boolean
  minifyCode: boolean
  skeletonMode?: boolean
  truncate: boolean
  maxLines: number
  redactSecrets: boolean
  lastRepo?: string
}

const DB_NAME = "ctxpack-session"
const STORE_NAME = "state"
const SESSION_KEY = "current"

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null)
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME)
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function loadSession(): Promise<StoredSession | null> {
  const db = await openDb()
  if (!db) return null
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly")
      const req = tx.objectStore(STORE_NAME).get(SESSION_KEY)
      req.onsuccess = () => resolve((req.result as StoredSession) ?? null)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function saveSession(session: StoredSession): Promise<void> {
  const db = await openDb()
  if (!db) return
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite")
      // Strip non-serializable File handles and transient extracting entries.
      const cleanFiles = session.files
        .filter((f) => f.status === "done")
        .map(({ ...rest }) => {
          delete (rest as Partial<ExtractedFile>).file
          return rest
        })
      tx.objectStore(STORE_NAME).put({ ...session, files: cleanFiles }, SESSION_KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export async function clearSession(): Promise<void> {
  const db = await openDb()
  if (!db) return
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite")
      tx.objectStore(STORE_NAME).delete(SESSION_KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}
