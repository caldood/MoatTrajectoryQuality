import { openDB, type IDBPDatabase } from 'idb'
import type { Session } from '@/types'

const DB_NAME = 'moat-trajectory-db'
const DB_VERSION = 1
const SESSIONS_STORE = 'sessions'

let dbPromise: Promise<IDBPDatabase> | null = null

function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(SESSIONS_STORE)) {
          db.createObjectStore(SESSIONS_STORE, { keyPath: 'id' })
        }
      },
    })
  }
  return dbPromise
}

export async function saveSession(session: Session): Promise<void> {
  const db = await getDB()
  await db.put(SESSIONS_STORE, session)
}

export async function loadSession(id: string): Promise<Session | undefined> {
  const db = await getDB()
  return db.get(SESSIONS_STORE, id)
}

export async function listSessions(): Promise<Session[]> {
  const db = await getDB()
  const all = await db.getAll(SESSIONS_STORE)
  return all.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
}

export async function deleteSession(id: string): Promise<void> {
  const db = await getDB()
  await db.delete(SESSIONS_STORE, id)
}

/** Export session as JSON string */
export function exportSession(session: Session): void {
  const json = JSON.stringify(session, null, 2)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `moat-session-${session.name.replace(/\s+/g, '-')}-${session.id.slice(0, 8)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

/** Import session from JSON file */
export function importSession(file: File): Promise<Session> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const session = JSON.parse(e.target?.result as string) as Session
        if (!session.id || !session.rawData) {
          reject(new Error('Invalid session file'))
          return
        }
        resolve(session)
      } catch (err) {
        reject(err)
      }
    }
    reader.onerror = reject
    reader.readAsText(file)
  })
}

export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}
