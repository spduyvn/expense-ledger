import test from 'node:test'
import assert from 'node:assert/strict'
import { entryToForm, formToChanges } from '../src/utils/entryEdit.js'

const entry = { amount: -45000, note: ' phở ', account_type: 'bank', tag: 'Ăn uống', counts_toward_daily: true, created_at: '2026-08-15T17:30:45.000Z' }
const tz = 'Asia/Ho_Chi_Minh'

test('entryToForm đọc giao dịch theo múi giờ và đơn vị tiền', () => {
  assert.deepEqual(entryToForm(entry, 'k', tz), { direction: -1, amountText: '45', note: ' phở ', accountType: 'bank', tag: 'Ăn uống', countsTowardDaily: true, date: '2026-08-16', time: '00:30' })
  assert.equal(entryToForm({ ...entry, amount: 12500 }, 'vnd', tz).amountText, '12500')
})

test('formToChanges giữ nguyên thời gian gốc khi không đổi ngày giờ', () => {
  const initial = entryToForm(entry, 'k', tz)
  const { changes } = formToChanges({ ...initial, amountText: '50', direction: 1, note: '  ', tag: null }, initial, 'k', tz)
  assert.deepEqual(changes, { amount: 50000, note: null, account_type: 'bank', tag: null, counts_toward_daily: true })
})

test('formToChanges đổi thời gian khi sửa ngày hoặc giờ và báo lỗi khi sai', () => {
  const initial = entryToForm(entry, 'k', tz)
  assert.equal(formToChanges({ ...initial, time: '08:00' }, initial, 'k', tz).changes.created_at, '2026-08-16T01:00:00.000Z')
  assert.equal(formToChanges({ ...initial, amountText: 'abc' }, initial, 'k', tz).error, 'Nhập số tiền hợp lệ')
  assert.equal(formToChanges({ ...initial, date: '' }, initial, 'k', tz).error, 'Chọn ngày và giờ giao dịch')
})
