import { editionStorageKey } from '../config/edition'

const DB_NAME = editionStorageKey('habit-tracker-pro-db')
const DB_VERSION = 1
const STORE_NAME = 'visionImages'

const memoryFallback = new Map<string, string>()

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null)
  }
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME)
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function saveVisionImage(
  key: string,
  dataUrl: string,
): Promise<void> {
  memoryFallback.set(key, dataUrl)
  const db = await openDatabase()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).put(dataUrl, key)
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => {
        db.close()
        resolve()
      }
    } catch {
      db.close()
      resolve()
    }
  })
}

export async function getVisionImage(key: string): Promise<string | null> {
  const db = await openDatabase()
  if (!db) return memoryFallback.get(key) ?? null
  return new Promise<string | null>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).get(key)
      req.onsuccess = () => {
        const val = typeof req.result === 'string' ? req.result : null
        db.close()
        resolve(val ?? memoryFallback.get(key) ?? null)
      }
      req.onerror = () => {
        db.close()
        resolve(memoryFallback.get(key) ?? null)
      }
    } catch {
      db.close()
      resolve(memoryFallback.get(key) ?? null)
    }
  })
}

export async function deleteVisionImage(key: string): Promise<void> {
  memoryFallback.delete(key)
  const db = await openDatabase()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).delete(key)
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => {
        db.close()
        resolve()
      }
    } catch {
      db.close()
      resolve()
    }
  })
}

export async function getAllVisionImages(): Promise<Record<string, string>> {
  const result: Record<string, string> = {}
  for (const [k, v] of memoryFallback.entries()) {
    result[k] = v
  }
  const db = await openDatabase()
  if (!db) return result
  return new Promise<Record<string, string>>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const keysReq = store.getAllKeys()
      const valsReq = store.getAll()
      tx.oncomplete = () => {
        const keys = keysReq.result ?? []
        const vals = valsReq.result ?? []
        keys.forEach((k, idx) => {
          if (typeof k === 'string' && typeof vals[idx] === 'string') {
            result[k] = vals[idx]
          }
        })
        db.close()
        resolve(result)
      }
      tx.onerror = () => {
        db.close()
        resolve(result)
      }
    } catch {
      db.close()
      resolve(result)
    }
  })
}
