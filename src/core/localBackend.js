// Nguồn dữ liệu "chỉ trên máy", cùng bộ hàm với src/supabase.js.
// storage chỉ cần read() trả về dữ liệu đã lưu (hoặc undefined) và write(data).
import { dataApi, operations } from './dataApi.js'
import { emptyData } from '../utils/localLedger.js'

const session = { user: { id: 'local' } }

export function createLocalBackend(storage, deps) {
  let data = null
  let queue = Promise.resolve()

  // Đọc lỗi thì để lỗi nổi lên: không được coi là sổ trống rồi ghi đè dữ liệu cũ.
  async function current() {
    if (!data) data = { ...emptyData(), ...await storage.read() }
    return data
  }
  // Xếp hàng để hai thao tác không ghi đè lên nhau.
  function run(task) {
    const result = queue.then(task)
    queue = result.catch(() => {})
    return result
  }
  async function save(next) {
    await storage.write(next)
    data = next
  }

  return {
    getSession: async () => session,
    signInAnonymously: async () => session,
    signOut: async () => {},
    onAuthStateChange: () => ({ unsubscribe() {} }),

    ...dataApi({
      read: (select) => run(async () => structuredClone(select(await current()))),
      write: (name, args) => run(async () => {
        const next = structuredClone(await current())
        const result = operations[name](next, args, deps)
        await save(next)
        return structuredClone(result)
      })
    }),

    exportData: () => run(async () => structuredClone(await current())),
    replaceData: (next) => run(() => save(structuredClone(next)))
  }
}
