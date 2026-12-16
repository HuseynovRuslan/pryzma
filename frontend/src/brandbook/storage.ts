/**
 * The builder keeps its work in this browser only (IndexedDB): the draft, so a refresh or a closed tab loses
 * nothing, and the hand-off — the finished files waiting for the participation form, which survives the sign-in
 * detour (QRLog returns with a full page load, so memory alone would not do).
 *
 * Without IndexedDB (private windows in some browsers, the test runner) every call quietly does nothing: the
 * builder still works for the session, it just does not remember.
 */
import type { Assets, Project } from './model'

const DB_NAME = 'prizma-brandbook'
const STORE = 'kv'
/** The hand-off is for "right now": a day later it is stale and is not offered to the form. */
const HANDOFF_MAX_AGE_MS = 1000 * 60 * 60 * 24

export interface Draft {
  project: Project
  assets: Assets
  savedAt: number
}

/** Answers and files for the participation form, keyed by the form's field keys. */
export interface Handoff {
  answers: Record<string, string>
  files: Record<string, File>
  createdAt: number
}

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => req.result.createObjectStore(STORE)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
      req.onblocked = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

async function run<T>(mode: IDBTransactionMode, body: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open()
  if (!db) return undefined
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, mode)
      const req = body(tx.objectStore(STORE))
      tx.oncomplete = () => {
        db.close()
        resolve(req ? req.result : undefined)
      }
      tx.onerror = tx.onabort = () => {
        db.close()
        resolve(undefined)
      }
    } catch {
      db.close()
      resolve(undefined)
    }
  })
}

const draftKey = (slug: string) => `draft:${slug}`
const handoffKey = (slug: string) => `handoff:${slug}`

export const loadDraft = (slug: string) => run<Draft | undefined>('readonly', (s) => s.get(draftKey(slug)))

export async function saveDraft(slug: string, draft: Omit<Draft, 'savedAt'>): Promise<void> {
  await run('readwrite', (s) => s.put({ ...draft, savedAt: Date.now() }, draftKey(slug)))
}

export async function clearDraft(slug: string): Promise<void> {
  await run('readwrite', (s) => s.delete(draftKey(slug)))
}

/** False when this browser keeps nothing (no IndexedDB): the caller then hands the files over another way. */
export async function putHandoff(slug: string, handoff: Omit<Handoff, 'createdAt'>): Promise<boolean> {
  const key = await run('readwrite', (s) => s.put({ ...handoff, createdAt: Date.now() }, handoffKey(slug)))
  return key !== undefined
}

/** Reads the hand-off for a competition and removes it, so it is used once. Stale ones are dropped unread. */
export async function takeHandoff(slug: string): Promise<Handoff | null> {
  const found = await run<Handoff | undefined>('readonly', (s) => s.get(handoffKey(slug)))
  if (!found) return null
  await run('readwrite', (s) => s.delete(handoffKey(slug)))
  return Date.now() - found.createdAt > HANDOFF_MAX_AGE_MS ? null : found
}
