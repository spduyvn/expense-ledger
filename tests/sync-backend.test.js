import test from 'node:test'
import assert from 'node:assert/strict'
import { createSyncBackend } from '../src/core/syncBackend.js'
import { operations } from '../src/core/dataApi.js'
import { emptyData } from '../src/utils/localLedger.js'

// Server giả: áp cùng bộ nghiệp vụ, bỏ qua thao tác đã nhận như applied_ops.
function fakeRemote() {
  const remote = {
    data: emptyData(),
    online: true,
    batches: [],
    applied: new Set(),
    lostReply: false,
    async push(ops) {
      if (!remote.online) throw new Error('Failed to fetch')
      remote.batches.push(ops.map((op) => op.name))
      for (const op of ops) {
        if (remote.applied.has(op.opId)) continue
        const next = structuredClone(remote.data)
        let index = 0
        try {
          operations[op.name](next, op.args, { newId: () => op.ids[index++], now: () => op.at })
        } catch (e) {
          throw Object.assign(e, { rejected: true })
        }
        remote.data = next
        remote.applied.add(op.opId)
      }
      if (remote.lostReply) {
        remote.lostReply = false
        throw new Error('mất mạng sau khi server đã ghi')
      }
    },
    async pull() {
      if (!remote.online) throw new Error('Failed to fetch')
      return structuredClone(remote.data)
    },
    async getSession() { return { user: { id: 'u1' } } },
    async signOut() {},
    onAuthStateChange: () => ({ unsubscribe() {} })
  }
  return remote
}

function memoryStorage() {
  let saved
  return { read: async () => structuredClone(saved), write: async (value) => { saved = structuredClone(value) } }
}

async function setup(remote = fakeRemote(), storage = memoryStorage()) {
  const backend = createSyncBackend({ storage, remote })
  await backend.getSession()
  await backend.fetchEntries()
  return { remote, storage, backend }
}

test('ghi khi mất mạng, có mạng thì server nhận đúng ID và giờ ghi', async () => {
  const { remote, storage, backend } = await setup()
  remote.online = false
  const created = await backend.addEntry(-45000, 'phở', 'cash', null)
  await backend.sync()
  assert.equal(backend.status().pending, 1)
  assert.equal(backend.status().offline, true)

  // Tắt app rồi mở lại khi vẫn mất mạng: thao tác còn nguyên.
  const reopened = createSyncBackend({ storage, remote })
  assert.deepEqual((await reopened.fetchEntries()).map((entry) => entry.id), [created.id])

  remote.online = true
  await reopened.sync()
  assert.equal(reopened.status().pending, 0)
  assert.deepEqual(remote.data.entries.map((entry) => [entry.id, entry.created_at]), [[created.id, created.created_at]])
})

test('tạo khoản nợ rồi trả ngay khi offline vẫn trỏ đúng khoản', async () => {
  const { remote, backend } = await setup()
  remote.online = false
  const debtId = await backend.createDebtAccount('Thẻ', null, 1000, [{ month: '2026-12-01', amount: 100 }], 'owed', null)
  await backend.payDebt(debtId, 400, 'cash', null)
  const shown = await backend.exportData()
  remote.online = true
  await backend.sync()
  assert.equal(remote.data.debtAccounts[0].id, debtId)
  assert.deepEqual(remote.data.debtEntries.map((entry) => entry.id), shown.debtEntries.map((entry) => entry.id))
  assert.equal(remote.data.entries[0].id, shown.entries[0].id)
})

test('mất phản hồi rồi gửi lại không ghi hai lần', async () => {
  const { remote, backend } = await setup()
  remote.lostReply = true
  await backend.addEntry(-1000, null, 'cash', null)
  await backend.sync()
  await backend.sync()
  assert.equal(remote.data.entries.length, 1)
  assert.equal(backend.status().pending, 0)
  assert.equal((await backend.fetchEntries()).length, 1)
})

test('hai dòng chuyển tiền được gửi trong cùng một lần', async () => {
  const { remote, backend } = await setup()
  remote.online = false
  await backend.addEntry(-5, 'đi', 'bank', null, 'transfer', false, null, null, 't1')
  await backend.addEntry(5, 'đến', 'cash', null, 'transfer', false, null, null, 't1')
  remote.online = true
  await backend.sync()
  assert.deepEqual(remote.batches, [['addEntry', 'addEntry']])
})

test('server từ chối thì giữ lại và dừng hàng đợi cho đến khi bỏ', async () => {
  const { remote, backend } = await setup()
  const debtId = await backend.createDebtAccount('Thẻ', null, 1000, [], 'owed', null)
  await backend.sync()
  remote.online = false
  await backend.payDebt(debtId, 800, 'cash', null)
  await backend.addEntry(-1, 'sau đó', 'cash', null)
  // Trong lúc đó web đã trả gần hết khoản này.
  operations.payDebt(remote.data, { debtId, amount: 900, accountType: 'bank' }, { newId: () => crypto.randomUUID(), now: () => new Date().toISOString() })
  remote.online = true
  await backend.sync()
  assert.equal(backend.status().failed.name, 'payDebt')
  assert.equal(backend.status().pending, 2)

  await backend.discard()
  assert.equal(backend.status().pending, 0)
  assert.equal(backend.status().failed, null)
  assert.ok(remote.data.entries.some((entry) => entry.note === 'sau đó'))
})

test('thay đổi từ web được tải về và báo cho giao diện', async () => {
  const { remote, backend } = await setup()
  let changes = 0
  backend.onChange(() => { changes += 1 })
  await backend.sync()
  assert.equal(changes, 0)
  operations.addEntry(remote.data, { amount: 7, accountType: 'cash' }, { newId: () => 'web', now: () => new Date().toISOString() })
  await backend.sync()
  assert.equal(changes, 1)
  assert.equal((await backend.fetchEntries()).length, 1)
})

test('chưa tải được lần nào thì báo lỗi thay vì hiện sổ trống', async () => {
  const remote = fakeRemote()
  remote.online = false
  const backend = createSyncBackend({ storage: memoryStorage(), remote })
  await backend.getSession()
  await assert.rejects(backend.fetchEntries())
  await assert.rejects(backend.addEntry(1, null, 'cash', null))
})

test('đổi tài khoản thì không thấy dữ liệu của tài khoản cũ', async () => {
  const { remote, backend } = await setup()
  await backend.addEntry(-1, null, 'cash', null)
  await backend.sync()
  remote.data = emptyData()
  remote.getSession = async () => ({ user: { id: 'u2' } })
  await backend.getSession()
  assert.deepEqual(await backend.fetchEntries(), [])
})

test('mất mạng lúc mở app vẫn vào được sổ đã tải', async () => {
  const { remote, storage } = await setup()
  remote.getSession = async () => { throw new Error('Failed to fetch') }
  const reopened = createSyncBackend({ storage, remote })
  assert.deepEqual(await reopened.getSession(), { user: { id: 'u1' }, offline: true })
})

test('sửa giao dịch, nhập file và ngân sách đi qua hàng đợi như thao tác khác', async () => {
  const { remote, backend } = await setup()
  remote.online = false
  const entry = await backend.addEntry(-45000, 'phở', 'cash', null)
  await backend.updateEntry(entry.id, { amount: -50000, tag: 'Ăn uống' })
  await backend.importEntries([{ id: 'imp1', amount: 1000, account_type: 'bank', entry_type: 'transaction', created_at: '2026-12-01T00:00:00.000Z' }])
  await backend.saveBudget('Ăn uống', 2000000)
  assert.equal((await backend.fetchEntries()).find((item) => item.id === entry.id).amount, -50000)
  assert.equal((await backend.fetchBudgets()).length, 1)

  remote.online = true
  await backend.sync()
  assert.equal(backend.status().pending, 0)
  assert.deepEqual(remote.data.entries.map((item) => item.id).sort(), [entry.id, 'imp1'].sort())
  assert.equal(remote.data.entries.find((item) => item.id === entry.id).tag, 'Ăn uống')
  assert.equal(remote.data.budgets[0].monthly_amount, 2000000)
})
