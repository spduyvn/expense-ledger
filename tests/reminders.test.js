import test from 'node:test'
import assert from 'node:assert/strict'
import { buildReminders, localDateKey, normalizeReminderSettings } from '../src/utils/reminders.js'

const settings = { daily: true, dailyTime: '21:00', debts: true }
const now = new Date(2026, 11, 11, 10, 0) // 11/12/2026 10:00 giờ máy

test('normalizeReminderSettings bỏ giá trị sai về mặc định', () => {
  assert.deepEqual(normalizeReminderSettings(null), { daily: false, dailyTime: '21:00', debts: false })
  assert.deepEqual(normalizeReminderSettings({ daily: true, dailyTime: '25:99', debts: 'yes' }), { daily: true, dailyTime: '21:00', debts: false })
  assert.equal(normalizeReminderSettings({ dailyTime: '07:30' }).dailyTime, '07:30')
})

test('nhắc ghi sổ mỗi ngày, bỏ hôm nay khi đã ghi hoặc đã quá giờ', () => {
  const open = buildReminders({ settings: { ...settings, debts: false }, now, days: 3 })
  assert.deepEqual(open.map((item) => localDateKey(item.at)), ['2026-12-11', '2026-12-12', '2026-12-13'])
  assert.equal(open[0].at.getHours(), 21)
  const logged = buildReminders({ settings: { ...settings, debts: false }, now, loggedToday: true, days: 3 })
  assert.deepEqual(logged.map((item) => localDateKey(item.at)), ['2026-12-12', '2026-12-13'])
  const late = buildReminders({ settings: { ...settings, debts: false }, now: new Date(2026, 11, 11, 22, 0), days: 2 })
  assert.deepEqual(late.map((item) => localDateKey(item.at)), ['2026-12-12'])
})

test('tắt cài đặt thì không có thông báo', () => {
  assert.deepEqual(buildReminders({ settings: { daily: false, dailyTime: '21:00', debts: false }, now, debts: [{ id: 'a', due_date: '2026-12-20', balance: 5, name: 'x' }] }), [])
})

test('nhắc nợ hôm trước và đúng ngày, bỏ nợ không hạn, đã trả hết hoặc đã qua', () => {
  const debts = [
    { id: 'b', name: 'Ngân hàng', due_date: '2026-12-15', balance: 2000000, debt_type: 'owed' },
    { id: 'a', name: 'Bạn A', due_date: '2026-12-12', balance: 500000, debt_type: 'lent' },
    { id: 'c', name: 'Không hạn', due_date: null, balance: 1, debt_type: 'owed' },
    { id: 'd', name: 'Đã trả', due_date: '2026-12-20', balance: 0, debt_type: 'owed' },
    { id: 'e', name: 'Quá hạn', due_date: '2026-12-01', balance: 9, debt_type: 'owed' }
  ]
  const result = buildReminders({ settings: { daily: false, dailyTime: '21:00', debts: true }, now, debts, formatAmount: (value) => `${value / 1000}k` })
  assert.deepEqual(result.map((item) => [localDateKey(item.at), item.title]), [
    ['2026-12-12', 'Đến hạn thu'], ['2026-12-14', 'Đến hạn trả nợ'], ['2026-12-15', 'Đến hạn trả nợ']
  ])
  assert.match(result[0].body, /Bạn A.*hôm nay.*500k/)
  assert.match(result[1].body, /Ngân hàng.*ngày mai.*2000k/)
  assert.match(result[2].body, /Ngân hàng.*hôm nay.*2000k/)
  assert.equal(new Set(result.map((item) => item.id)).size, result.length)
})

test('giới hạn số thông báo và sắp theo thời gian', () => {
  const result = buildReminders({ settings, now, days: 90, debts: [{ id: 'a', name: 'x', due_date: '2026-12-13', balance: 1, debt_type: 'owed' }] })
  assert.equal(result.length, 60)
  assert.ok(result.every((item, index) => index === 0 || result[index - 1].at <= item.at))
})
