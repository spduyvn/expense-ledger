import test from 'node:test'
import assert from 'node:assert/strict'
import { createLocalBackend } from '../src/core/localBackend.js'
import { createBackup, parseBackup } from '../src/utils/backup.js'

// Kho trong bộ nhớ, sao chép như IndexedDB.
function memoryStorage() {
  let saved
  return {
    fail: false,
    async read() { return structuredClone(saved) },
    async write(data) {
      if (this.fail) throw new Error('đầy bộ nhớ')
      saved = structuredClone(data)
    }
  }
}

function setup() {
  const storage = memoryStorage()
  let ids = 0
  let minute = 0
  const deps = { newId: () => `id${++ids}`, now: () => new Date(Date.UTC(2026, 11, 8, 3, minute++)).toISOString() }
  return { storage, backend: createLocalBackend(storage, deps) }
}

test('giao dịch được lưu lại và trả về mới nhất trước', async () => {
  const { storage, backend } = setup()
  await backend.addEntry(-45000, null, 'cash', 'Ăn uống')
  await backend.addEntry(100000, 'lương', 'bank', null)
  const reopened = createLocalBackend(storage)
  const entries = await reopened.fetchEntries()
  assert.deepEqual(entries.map((entry) => [entry.amount, entry.entry_type, entry.counts_toward_daily]), [[100000, 'transaction', true], [-45000, 'transaction', true]])
})

test('ghi lỗi thì dữ liệu giữ nguyên', async () => {
  const { storage, backend } = setup()
  await backend.addEntry(-1000, null, 'cash', null)
  storage.fail = true
  await assert.rejects(backend.addEntry(-2000, null, 'cash', null))
  storage.fail = false
  assert.equal((await backend.fetchEntries()).length, 1)
})

test('đọc lỗi thì không được ghi đè bằng sổ trống', async () => {
  let writes = 0
  const backend = createLocalBackend({ read: async () => { throw new Error('hỏng') }, write: async () => { writes += 1 } })
  await assert.rejects(backend.addEntry(-1000, null, 'cash', null))
  assert.equal(writes, 0)
})

test('nhiều thao tác cùng lúc không đè nhau', async () => {
  const { backend } = setup()
  await Promise.all([1, 2, 3].map((value) => backend.addEntry(value, null, 'cash', null)))
  assert.equal((await backend.fetchEntries()).length, 3)
})

test('khoản nợ: tạo, phát sinh, trả giống RPC pay_debt', async () => {
  const { backend } = setup()
  const debtId = await backend.createDebtAccount('  Thẻ  ', null, 1000, [{ month: '2026-12-01', amount: 200 }], 'owed', null)
  await backend.addDebtIncrease(debtId, 500, null, [{ month: '2026-12-01', amount: 100 }])
  await backend.payDebt(debtId, 300, 'wallet', null)
  const { accounts, entries, plans } = await backend.fetchDebtData()
  assert.equal(accounts[0].name, 'Thẻ')
  assert.equal(entries.reduce((total, entry) => total + entry.amount, 0), 1200)
  assert.deepEqual(plans.map((plan) => plan.planned_amount), [300])
  const [ledgerEntry] = await backend.fetchEntries()
  assert.deepEqual([ledgerEntry.amount, ledgerEntry.account_type, ledgerEntry.tag, ledgerEntry.note], [-300, 'wallet', 'Trả nợ', 'Trả nợ: Thẻ'])
  assert.equal(entries.find((entry) => entry.entry_type === 'payment').ledger_entry_id, ledgerEntry.id)
  await assert.rejects(backend.payDebt(debtId, 1201, 'cash', null))
  assert.equal((await backend.fetchEntries()).length, 1)
})

test('cho vay trừ Tài khoản, thu hồi cộng lại, xoá khoản thì xoá cả dòng sổ', async () => {
  const { backend } = setup()
  const debtId = await backend.createDebtAccount('Bạn A', null, 500, [], 'lent', '2027-01-05')
  await backend.payDebt(debtId, 200, 'cash', null)
  assert.deepEqual((await backend.fetchEntries()).map((entry) => [entry.amount, entry.account_type, entry.tag, entry.note]), [
    [200, 'cash', null, 'Thu hồi khoản vay: Bạn A'],
    [-500, 'bank', null, 'Cho vay: Bạn A']
  ])
  await backend.deleteDebtAccount(debtId)
  assert.deepEqual(await backend.fetchEntries(), [])
  assert.deepEqual(await backend.fetchDebtData(), { accounts: [], entries: [], plans: [] })
})

test('lịch trả: lưu thì thay số cũ, xoá lịch không tồn tại thì lỗi', async () => {
  const { backend } = setup()
  const debtId = await backend.createDebtAccount('Thẻ', null, 1000, [], 'owed', null)
  await backend.saveDebtPlan(debtId, '2027-01-01', 100)
  await backend.saveDebtPlan(debtId, '2027-01-01', 250)
  assert.deepEqual((await backend.fetchDebtData()).plans.map((plan) => plan.planned_amount), [250])
  await backend.deleteDebtPlan(debtId, '2027-01-01')
  await assert.rejects(backend.deleteDebtPlan(debtId, '2027-01-01'))
})

test('xoá giao dịch giữ lịch sử nợ, xoá sự kiện xoá giao dịch bên trong', async () => {
  const { backend } = setup()
  const debtId = await backend.createDebtAccount('Thẻ', null, 1000, [], 'owed', null)
  await backend.payDebt(debtId, 100, 'cash', null)
  await backend.deleteEntry((await backend.fetchEntries())[0].id)
  assert.equal((await backend.fetchDebtData()).entries.find((entry) => entry.entry_type === 'payment').ledger_entry_id, null)

  const event = await backend.addEvent('Du lịch', '2026-12-01', '2026-12-10', null)
  await backend.addEntry(-50, null, 'cash', null, 'transaction', false, event.id, '2026-12-03T12:00:00.000Z')
  assert.equal((await backend.fetchEventEntries(event.id)).length, 1)
  await backend.deleteEvent(event.id)
  assert.deepEqual(await backend.fetchEntries(), [])
})

test('thẻ trùng tên bị bỏ qua khi thêm và bị chặn khi đổi tên', async () => {
  const { backend } = setup()
  await backend.addTags(['Ăn uống', 'Khác'])
  assert.deepEqual(await backend.addTags(['Khác']), [])
  const [first] = await backend.fetchTags()
  await assert.rejects(backend.updateTag(first.id, 'Khác'))
})

test('sao lưu rồi khôi phục cho lại đúng dữ liệu', async () => {
  const { backend } = setup()
  const debtId = await backend.createDebtAccount('Thẻ', 'ghi chú', 1000, [{ month: '2027-01-01', amount: 100 }], 'owed', null)
  await backend.payDebt(debtId, 100, 'cash', null)
  await backend.addTags(['Khác'])
  const original = await backend.exportData()

  const target = setup().backend
  await target.addEntry(-1, 'sẽ bị thay', 'cash', null)
  await target.replaceData(parseBackup(createBackup(original)).data)
  assert.deepEqual(await target.exportData(), original)
})

test('file sao lưu sai bị từ chối', () => {
  assert.throws(() => parseBackup('không phải json'), /không phải file sao lưu/)
  assert.throws(() => parseBackup('{"app":"khac","data":{}}'), /không phải file sao lưu/)
  assert.throws(() => parseBackup('{"app":"dmoney","format":2,"data":{}}'), /phiên bản khác/)
  const empty = { entries: [], tags: [], events: [], debtAccounts: [], debtEntries: [], debtPlans: [] }
  const broken = { ...empty, entries: [{ id: 'a', amount: '5', created_at: '2026-12-08', account_type: 'cash', entry_type: 'transaction' }] }
  assert.throws(() => parseBackup(createBackup(broken)), /bị hỏng/)
  const orphan = { ...empty, debtPlans: [{ id: 'p', debt_id: 'x', month: '2027-01-01', planned_amount: 1 }] }
  assert.throws(() => parseBackup(createBackup(orphan)), /bị hỏng/)
})

test('sửa giao dịch thường nhưng không sửa điều chỉnh hay giao dịch gắn nợ', async () => {
  const { backend } = setup()
  const entry = await backend.addEntry(-45000, 'phở', 'cash', null)
  const adjustment = await backend.addEntry(5000, 'Điều chỉnh số dư', 'cash', null, 'adjustment')
  const updated = await backend.updateEntry(entry.id, { amount: -50000, note: 'phở bò', tag: 'Ăn uống', account_type: 'bank', created_at: '2026-12-01T05:00:00.000Z' })
  assert.deepEqual([updated.amount, updated.note, updated.tag, updated.account_type, updated.created_at], [-50000, 'phở bò', 'Ăn uống', 'bank', '2026-12-01T05:00:00.000Z'])
  assert.equal((await backend.fetchEntries()).find((item) => item.id === entry.id).amount, -50000)
  await assert.rejects(backend.updateEntry(adjustment.id, { amount: 1 }))
  await assert.rejects(backend.updateEntry(entry.id, { amount: 0 }))
  await assert.rejects(backend.updateEntry('khong-co', { amount: -1 }))
  const debtId = await backend.createDebtAccount('Bạn A', null, 100000, [], 'lent', null)
  const lentEntry = (await backend.fetchEntries()).find((item) => item.note === 'Cho vay: Bạn A')
  assert.ok(debtId === undefined || debtId)
  await assert.rejects(backend.updateEntry(lentEntry.id, { amount: -1 }))
})

test('nhập giao dịch bỏ qua ID đã có', async () => {
  const { backend } = setup()
  const row = { id: 'x1', amount: -1000, account_type: 'cash', entry_type: 'transaction', created_at: '2026-12-01T00:00:00.000Z', note: 'a' }
  await backend.importEntries([row, { ...row, id: 'x2', amount: 2000 }])
  await backend.importEntries([row])
  const entries = await backend.fetchEntries()
  assert.equal(entries.length, 2)
  assert.equal(entries.find((item) => item.id === 'x1').counts_toward_daily, true)
  await assert.rejects(backend.importEntries([{ ...row, id: 'x3', account_type: 'crypto' }]))
})

test('ngân sách được tạo, cập nhật theo thẻ, xoá và vào file sao lưu', async () => {
  const { backend } = setup()
  assert.deepEqual(await backend.fetchBudgets(), [])
  await backend.saveBudget('Ăn uống', 2000000)
  await backend.saveBudget('Ăn uống', 2500000)
  await backend.saveBudget('Di chuyển', 500000)
  let budgets = await backend.fetchBudgets()
  assert.deepEqual(budgets.map((item) => [item.tag, item.monthly_amount]), [['Ăn uống', 2500000], ['Di chuyển', 500000]])
  await assert.rejects(backend.saveBudget('Ăn uống', 0))
  const restored = parseBackup(createBackup(await backend.exportData())).data
  assert.equal(restored.budgets.length, 2)
  await backend.deleteBudget(budgets[1].id)
  budgets = await backend.fetchBudgets()
  assert.deepEqual(budgets.map((item) => item.tag), ['Ăn uống'])
})
