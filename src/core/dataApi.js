// Bộ thao tác dùng chung của hai kho trên máy (chỉ trên máy và đồng bộ).
// Mỗi thao tác ghi có tên và tham số thuần JSON để chế độ đồng bộ xếp hàng gửi sau được.
import * as ledger from '../utils/localLedger.js'

export const operations = {
  addEntry: (data, args, deps) => ledger.addEntry(data, args, deps),
  deleteEntry: (data, { id }) => ledger.deleteEntry(data, id),
  updateEntry: (data, args) => ledger.updateEntry(data, args),
  importEntries: (data, args) => ledger.importEntries(data, args),
  saveBudget: (data, args, deps) => ledger.saveBudget(data, args, deps),
  deleteBudget: (data, args) => ledger.deleteBudget(data, args),
  addEvent: (data, args, deps) => ledger.addEvent(data, args, deps),
  deleteEvent: (data, { id }) => ledger.deleteEvent(data, id),
  addTags: (data, { names }, deps) => ledger.addTags(data, names, deps),
  updateTag: (data, args) => ledger.updateTag(data, args),
  deleteTag: (data, { id }) => ledger.deleteTag(data, id),
  createDebtAccount: (data, args, deps) => ledger.createDebtAccount(data, args, deps),
  addDebtIncrease: (data, args, deps) => ledger.addDebtIncrease(data, args, deps),
  payDebt: (data, args, deps) => ledger.payDebt(data, args, deps),
  updateDebtAccount: (data, args) => ledger.updateDebtAccount(data, args),
  deleteDebtAccount: (data, { debtId }) => ledger.deleteDebtAccount(data, debtId),
  saveDebtPlan: (data, args, deps) => ledger.saveDebtPlan(data, args, deps),
  deleteDebtPlan: (data, args) => ledger.deleteDebtPlan(data, args)
}

/** Dựng các hàm cùng chữ ký với src/supabase.js từ một cặp đọc/ghi. */
export function dataApi({ read, write }) {
  // Tham số có thể là proxy của Vue nên phải chép thành dữ liệu thuần trước khi lưu.
  const send = (name, args) => write(name, JSON.parse(JSON.stringify(args)))
  return {
    fetchEntries: () => read((d) => ledger.listEntries(d)),
    fetchEventEntries: (eventId) => read((d) => ledger.listEntries(d, eventId)),
    fetchEvents: () => read(ledger.listEvents),
    fetchTags: () => read(ledger.listTags),
    fetchDebtData: () => read(ledger.listDebtData),
    fetchBudgets: () => read(ledger.listBudgets),

    addEntry: (amount, note, accountType, tag, entryType, countsTowardDaily, eventId, createdAt, transferId) =>
      send('addEntry', { amount, note, accountType, tag, entryType, countsTowardDaily, eventId: eventId ?? undefined, createdAt: createdAt ?? undefined, transferId: transferId ?? undefined }),
    deleteEntry: (id) => send('deleteEntry', { id }),
    updateEntry: (id, changes) => send('updateEntry', { id, changes }),
    importEntries: (rows) => send('importEntries', { rows }),
    saveBudget: (tag, amount, id) => send('saveBudget', { tag, amount, id: id ?? undefined }),
    deleteBudget: (id) => send('deleteBudget', { id }),
    addEvent: (name, startDate, endDate, note) => send('addEvent', { name, startDate, endDate, note }),
    deleteEvent: (id) => send('deleteEvent', { id }),
    addTags: (names) => send('addTags', { names }),
    updateTag: (id, name) => send('updateTag', { id, name }),
    deleteTag: (id) => send('deleteTag', { id }),

    createDebtAccount: (name, note, openingAmount, plans, debtType, dueDate) =>
      send('createDebtAccount', { name, note, openingAmount, plans, debtType, dueDate }),
    addDebtIncrease: (debtId, amount, note, plans) => send('addDebtIncrease', { debtId, amount, note, plans }),
    payDebt: (debtId, amount, accountType, note) => send('payDebt', { debtId, amount, accountType, note }),
    updateDebtAccount: (debtId, name, note) => send('updateDebtAccount', { debtId, name, note }),
    deleteDebtAccount: (debtId) => send('deleteDebtAccount', { debtId }),
    saveDebtPlan: (debtId, month, amount) => send('saveDebtPlan', { debtId, month, amount }),
    deleteDebtPlan: (debtId, month) => send('deleteDebtPlan', { debtId, month })
  }
}
