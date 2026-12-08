// Chế độ lưu dữ liệu của app Android và kho IndexedDB trên máy.
import { createLocalBackend } from '../core/localBackend'
import { createSyncBackend } from '../core/syncBackend'
import { syncRemote } from '../core/syncRemote'

const MODE_KEY = 'dmoney-mobile-mode'

export function readMode() {
  try {
    const mode = localStorage.getItem(MODE_KEY)
    return mode === 'local' || mode === 'sync' ? mode : null
  } catch {
    return null
  }
}

/** Lưu lựa chọn rồi mở lại app để dùng đúng nguồn dữ liệu. */
export function saveMode(mode) {
  if (mode) localStorage.setItem(MODE_KEY, mode)
  else localStorage.removeItem(MODE_KEY)
  location.reload()
}

// Cả sổ nằm trong một bản ghi: mỗi thao tác (kể cả nợ, ghi nhiều bảng) được lưu trọn hoặc không.
let database
function open() {
  database ||= new Promise((resolve, reject) => {
    const request = indexedDB.open('dmoney', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('ledger')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => {
      database = null
      reject(request.error)
    }
  })
  return database
}

async function transaction(mode, action) {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('ledger', mode)
    const request = action(tx.objectStore('ledger'))
    tx.oncomplete = () => resolve(request.result)
    tx.onabort = () => reject(tx.error)
    tx.onerror = () => reject(tx.error)
  })
}

// Mỗi chế độ một bản ghi riêng để chuyển qua lại không đè dữ liệu của nhau.
const storage = (key) => ({
  read: () => transaction('readonly', (store) => store.get(key)),
  write: (value) => transaction('readwrite', (store) => store.put(value, key))
})

export const localBackend = createLocalBackend(storage('data'))
export const syncBackend = createSyncBackend({ storage: storage('sync'), remote: syncRemote })
