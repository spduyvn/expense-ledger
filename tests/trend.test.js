import test from 'node:test'
import assert from 'node:assert/strict'
import { buildTrend } from '../src/utils/report.js'

const key = (value) => value.slice(0, 10)
const counted = (row) => row.counts !== false
const row = (day, amount, tag, extra = {}) => ({ created_at: `${day}T05:00:00Z`, amount, tag, ...extra })

const rows = [
  row('2026-10-05', -100, 'Ăn uống'), row('2026-11-05', -200, 'Ăn uống'), row('2026-11-06', -50, 'Đi lại'),
  row('2026-12-02', -150, 'Ăn uống'), row('2026-12-03', -300, 'Mua sắm'), row('2026-12-04', 1000, 'Lương'),
  row('2026-12-05', -999, 'Ăn uống', { counts: false }), row('2025-01-01', -5, 'Cũ')
]

test('trend gom theo tháng, bỏ khoản không tính và ngoài khoảng', () => {
  const trend = buildTrend(rows, '2026-12', 4, key, counted)
  assert.deepEqual(trend.months.map((m) => m.month), ['2026-09', '2026-10', '2026-11', '2026-12'])
  assert.deepEqual(trend.months.map((m) => m.expense), [0, 100, 250, 450])
  assert.equal(trend.current.income, 1000)
  assert.equal(trend.current.net, 550)
})

test('so với tháng trước và trung bình các tháng có chi', () => {
  const trend = buildTrend(rows, '2026-12', 4, key, counted)
  assert.equal(trend.expenseDelta, 200)
  assert.equal(trend.expenseChange, 0.8)
  assert.equal(trend.averageExpense, 175)
  assert.deepEqual(trend.tagChanges.map((t) => [t.name, t.delta]), [['Mua sắm', 300], ['Ăn uống', -50], ['Đi lại', -50]])
})

test('không có tháng trước để so thì không chia cho 0', () => {
  const none = buildTrend([], '2026-12', 3, key, counted)
  assert.equal(none.expenseChange, null)
  assert.equal(none.averageExpense, null)
  assert.deepEqual(none.tagChanges, [])
  const one = buildTrend(rows, '2026-12', 1, key, counted)
  assert.equal(one.previous, null)
  assert.equal(one.expenseDelta, 0)
})
