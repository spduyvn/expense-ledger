import test from 'node:test'
import assert from 'node:assert/strict'
import { dayTitle, displayAmount, groupByDay, pressKey } from '../src/mobile/logic.js'
import { parseMoney } from '../src/utils/money.js'

const type = (keys, unit) => keys.reduce((value, key) => pressKey(value, key, unit), '')

test('keypad builds amounts that parse back correctly', () => {
  assert.equal(parseMoney(type(['5', '5'], 'k'), 'k'), 55000)
  assert.equal(parseMoney(type(['1', '2', ',', '5', '0', '9'], 'k'), 'k'), 12500)
  assert.equal(parseMoney(type([',', '5'], 'k'), 'k'), 500)
  assert.equal(parseMoney(type(['5', '0', '000'], 'vnd'), 'vnd'), 50000)
  assert.equal(type(['0', '000', '7'], 'vnd'), '7')
  assert.equal(type(['1', ','], 'vnd'), '1')
  assert.equal(type(['1', '2', 'back'], 'k'), '1')
  assert.equal(type(Array(20).fill('9'), 'k').length, 12)
})

test('keypad display groups thousands and keeps decimals', () => {
  assert.equal(displayAmount('', 'k'), '0k')
  assert.equal(displayAmount('1234,5', 'k'), '1.234,5k')
  assert.equal(displayAmount('1500000', 'vnd'), '1.500.000 đ')
})

test('groupByDay keeps order and sums only counted rows', () => {
  const rows = [
    { created_at: '2026-12-08', amount: -50 },
    { created_at: '2026-12-08', amount: 200, skip: true },
    { created_at: '2026-12-07', amount: 100 }
  ]
  const groups = groupByDay(rows, (value) => value, (row) => !row.skip)
  assert.deepEqual(groups.map((group) => [group.key, group.rows.length, group.net]), [['2026-12-08', 2, -50], ['2026-12-07', 1, 100]])
  assert.equal(dayTitle('2026-12-08', '2026-12-08'), 'Hôm nay · 08/12')
  assert.match(dayTitle('2025-01-02', '2026-12-08'), /02\/01\/2025$/)
})
