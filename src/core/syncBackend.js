// Chế độ đồng bộ: máy giữ bản chụp từ server và hàng đợi thao tác chưa gửi.
// Dữ liệu hiển thị = bản chụp + hàng đợi, nên ghi sổ được khi mất mạng.
//
// storage: read()/write(state) trên máy.
// remote:  getSession, signInAnonymously, signOut, onAuthStateChange, pull() và push(ops).
//          push ném lỗi có `rejected = true` khi server từ chối hẳn; lỗi khác sẽ thử lại sau.
import { dataApi, operations } from './dataApi.js'
import { emptyData, listBudgets, listDebtData, listEntries, listEvents, listTags } from '../utils/localLedger.js'

const defaults = { newId: () => crypto.randomUUID(), now: () => new Date().toISOString() }
const initialState = (userId = null) => ({ userId, snapshot: emptyData(), outbox: [], syncedAt: null })

/** Áp một thao tác trong hàng đợi, tạo lại đúng ID và giờ đã ghi. */
function replay(data, op) {
  let index = 0
  operations[op.name](data, op.args, {
    newId: () => {
      const position = index++
      return op.ids[position] ?? `${op.opId}-${position}`
    },
    now: () => op.at
  })
}

const fingerprint = (data) => JSON.stringify([listEntries(data), listEvents(data), listTags(data), listDebtData(data), listBudgets(data)])

export function createSyncBackend({ storage, remote, deps = defaults }) {
  let state = null
  let view = null
  let queue = Promise.resolve()
  let running = null
  let rerun = false
  let offline = false
  let problem = ''
  const statusListeners = new Set()
  const changeListeners = new Set()

  function run(task) {
    const result = queue.then(task)
    queue = result.catch(() => {})
    return result
  }
  async function load() {
    if (!state) state = { ...initialState(), ...await storage.read() }
    return state
  }
  /** Chỉ giữ thay đổi khi đã lưu được xuống máy. */
  async function commit(next) {
    await storage.write(next)
    state = next
    view = null
    emitStatus()
  }
  function currentView() {
    if (view) return view
    view = structuredClone(state.snapshot)
    for (const op of state.outbox) {
      // Thao tác không còn hợp lệ trên bản chụp mới thì không hiển thị; server sẽ quyết định.
      try { replay(view, op) } catch { /* giữ trong hàng đợi */ }
    }
    return view
  }

  function status() {
    const head = state?.outbox[0]
    return {
      pending: state?.outbox.length || 0,
      syncing: Boolean(running),
      offline,
      message: problem,
      syncedAt: state?.syncedAt || null,
      failed: head?.error ? { name: head.name, args: head.args, at: head.at, error: head.error } : null
    }
  }
  function emitStatus() {
    for (const listener of statusListeners) listener(status())
  }

  async function cycle() {
    await run(load)
    const userId = state.userId
    // Đổi tài khoản giữa chừng thì bỏ kết quả của lượt đang chạy.
    const stale = () => state.userId !== userId

    while (state.outbox.length && !state.outbox[0].error && !stale()) {
      const [op, next] = state.outbox
      // Hai dòng của một lần chuyển tiền phải được ghi cùng nhau.
      const paired = op.name === 'addEntry' && op.args.transferId && next?.name === 'addEntry' && next.args.transferId === op.args.transferId
      const batch = paired ? [op, next] : [op]
      try {
        await remote.push(batch)
      } catch (e) {
        if (!e.rejected) throw e
        await run(() => stale() ? null : commit({ ...state, outbox: [{ ...state.outbox[0], error: e.message }, ...state.outbox.slice(1)] }))
        break
      }
      await run(async () => {
        if (stale()) return
        const snapshot = structuredClone(state.snapshot)
        for (const item of batch) {
          try { replay(snapshot, item) } catch { /* lần tải lại bên dưới sẽ sửa */ }
        }
        const sent = new Set(batch.map((item) => item.opId))
        await commit({ ...state, snapshot, outbox: state.outbox.filter((item) => !sent.has(item.opId)) })
      })
    }

    const pulled = await remote.pull()
    await run(async () => {
      if (stale()) return
      const before = state.syncedAt ? fingerprint(currentView()) : null
      await commit({ ...state, snapshot: pulled, syncedAt: deps.now() })
      // Lần tải đầu cũng báo, để màn hình đã mở lúc chưa có mạng được cập nhật.
      if (before === null || before !== fingerprint(currentView())) {
        for (const listener of changeListeners) listener()
      }
    })
  }

  /** Gửi hàng đợi rồi tải lại. Không ném lỗi; xem status() để biết kết quả. */
  function sync() {
    if (running) {
      rerun = true
      return running
    }
    running = (async () => {
      do {
        rerun = false
        try {
          await cycle()
          offline = false
          problem = ''
        } catch (e) {
          offline = true
          problem = e.message || ''
          break
        }
      } while (rerun)
    })().finally(() => {
      running = null
      emitStatus()
    })
    emitStatus()
    return running
  }

  // Lần đầu phải tải được dữ liệu tài khoản, nếu không sổ trống sẽ bị hiểu là chưa có gì.
  async function ready() {
    await run(load)
    if (!state.syncedAt) await sync()
    if (!state.syncedAt) throw new Error(problem || 'Chưa tải được dữ liệu tài khoản')
  }

  async function useAccount(userId) {
    await run(async () => {
      await load()
      if (state.userId !== userId) await commit(initialState(userId))
    })
  }
  const reset = () => run(() => commit(initialState()))

  return {
    async getSession() {
      let session
      try {
        session = await remote.getSession()
      } catch (e) {
        // Mất mạng nên không làm mới được token: vẫn mở sổ đã có trên máy.
        await run(load)
        if (!state.userId) throw e
        return { user: { id: state.userId }, offline: true }
      }
      if (session) await useAccount(session.user.id)
      return session
    },
    async signInAnonymously() {
      const session = await remote.signInAnonymously()
      await useAccount(session.user.id)
      return session
    },
    async signOut() {
      await remote.signOut()
      await reset()
    },
    onAuthStateChange(callback) {
      return remote.onAuthStateChange((session, event) => {
        if (session) useAccount(session.user.id).then(() => callback(session))
        // Phiên null do mất mạng thì bỏ qua; chỉ rời sổ khi thật sự đã đăng xuất.
        else if (event === 'SIGNED_OUT') callback(null)
      })
    },

    ...dataApi({
      async read(select) {
        await ready()
        return run(async () => structuredClone(select(currentView())))
      },
      async write(name, args) {
        await ready()
        const result = await run(async () => {
          const next = structuredClone(currentView())
          const ids = []
          const at = deps.now()
          const value = operations[name](next, args, {
            newId: () => {
              const id = deps.newId()
              ids.push(id)
              return id
            },
            now: () => at
          })
          await commit({ ...state, outbox: [...state.outbox, { opId: deps.newId(), name, args, ids, at }] })
          view = next
          return structuredClone(value)
        })
        sync()
        return result
      }
    }),

    sync,
    status,
    onStatus(listener) {
      statusListeners.add(listener)
      return () => statusListeners.delete(listener)
    },
    onChange(listener) {
      changeListeners.add(listener)
      return () => changeListeners.delete(listener)
    },
    /** Gửi lại thao tác bị từ chối. */
    async retry() {
      await run(() => commit({ ...state, outbox: state.outbox.map(({ error, ...op }) => op) }))
      await sync()
    },
    /** Bỏ thao tác đang bị từ chối ở đầu hàng đợi. */
    async discard() {
      await run(async () => {
        if (!state.outbox[0]?.error) return
        await commit({ ...state, outbox: state.outbox.slice(1) })
        for (const listener of changeListeners) listener()
      })
      await sync()
    },
    /** Bản dữ liệu đang hiển thị, dùng khi chuyển sang chế độ chỉ trên máy. */
    exportData: () => run(async () => {
      await load()
      return structuredClone(currentView())
    })
  }
}
