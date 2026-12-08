// Nguồn dữ liệu "chỉ trên máy", cùng bộ hàm với src/supabase.js.
// storage chỉ cần read() trả về dữ liệu đã lưu (hoặc undefined) và write(data).
import * as ledger from '../utils/localLedger.js'

const session = { user: { id: 'local' } }

export function createLocalBackend(storage, deps) {
  let data = null
  let queue = Promise.resolve()

  // Đọc lỗi thì để lỗi nổi lên: không được coi là sổ trống rồi ghi đè dữ liệu cũ.
  async function current() {
    if (!data) data = { ...ledger.emptyData(), ...await storage.read() }
    return data
  }
  // Xếp hàng để hai thao tác không ghi đè lên nhau.
  function run(task) {
    const result = queue.then(task)
    queue = result.catch(() => {})
    return result
  }
  const read = (select) => run(async () => structuredClone(select(await current())))
  const write = (change) => run(async () => {
    const next = structuredClone(await current())
    const result = change(next)
    await storage.write(next)
    data = next
    return structuredClone(result)
  })

  return {
    getSession: async () => session,
    signInAnonymously: async () => session,
    signOut: async () => {},
    onAuthStateChange: () => ({ unsubscribe() {} }),

    fetchEntries: () => read((d) => ledger.listEntries(d)),
    fetchEventEntries: (eventId) => read((d) => ledger.listEntries(d, eventId)),
    fetchEvents: () => read(ledger.listEvents),
    fetchTags: () => read(ledger.listTags),
    fetchDebtData: () => read(ledger.listDebtData),

    addEntry: (amount, note, accountType, tag, entryType, countsTowardDaily, eventId, createdAt, transferId) =>
      write((d) => ledger.addEntry(d, { amount, note, accountType, tag, entryType, countsTowardDaily, eventId, createdAt, transferId }, deps)),
    deleteEntry: (id) => write((d) => ledger.deleteEntry(d, id)),
    addEvent: (name, startDate, endDate, note) => write((d) => ledger.addEvent(d, { name, startDate, endDate, note }, deps)),
    deleteEvent: (id) => write((d) => ledger.deleteEvent(d, id)),
    addTags: (names) => write((d) => ledger.addTags(d, names, deps)),
    updateTag: (id, name) => write((d) => ledger.updateTag(d, { id, name })),
    deleteTag: (id) => write((d) => ledger.deleteTag(d, id)),

    createDebtAccount: (name, note, openingAmount, plans, debtType, dueDate) =>
      write((d) => ledger.createDebtAccount(d, { name, note, openingAmount, plans, debtType, dueDate }, deps)),
    addDebtIncrease: (debtId, amount, note, plans) => write((d) => ledger.addDebtIncrease(d, { debtId, amount, note, plans }, deps)),
    payDebt: (debtId, amount, accountType, note) => write((d) => ledger.payDebt(d, { debtId, amount, accountType, note }, deps)),
    updateDebtAccount: (debtId, name, note) => write((d) => ledger.updateDebtAccount(d, { debtId, name, note })),
    deleteDebtAccount: (debtId) => write((d) => ledger.deleteDebtAccount(d, debtId)),
    saveDebtPlan: (debtId, month, amount) => write((d) => ledger.saveDebtPlan(d, { debtId, month, amount }, deps)),
    deleteDebtPlan: (debtId, month) => write((d) => ledger.deleteDebtPlan(d, { debtId, month })),

    exportData: () => read((d) => d),
    replaceData: (next) => run(async () => {
      const copy = structuredClone(next)
      await storage.write(copy)
      data = copy
    })
  }
}
