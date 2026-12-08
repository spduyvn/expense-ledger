import test from 'node:test'
import assert from 'node:assert/strict'
import { parseMoney, parseSignedMoney, toMoneyInput } from '../src/utils/money.js'
import { addDays, dateKey, isSameDay, monthKey, weekStartKey } from '../src/utils/date.js'

test('parseMoney handles common Vietnamese amount formats', () => {
  assert.equal(parseMoney('50.000'), 50000)
  assert.equal(parseMoney('50,000'), 50000)
  assert.equal(parseMoney('1.234.567'), 1234567)
  assert.equal(parseSignedMoney('-2.500'), -2500)
  assert.equal(parseMoney('0'), null)
  assert.equal(parseMoney('29k', 'k'), 29000)
  assert.equal(parseMoney('20', 'k'), 20000)
  assert.equal(parseMoney('29k', 'vnd'), 29000)
})

test('amounts in k accept one or two decimals', () => {
  assert.equal(parseMoney('12,5', 'k'), 12500)
  assert.equal(parseMoney('12.5', 'k'), 12500)
  assert.equal(parseMoney('1,5k', 'vnd'), 1500)
  assert.equal(parseMoney('1.234,56', 'k'), 1234560)
  assert.equal(parseSignedMoney('-0,29', 'k'), -290)
  assert.equal(parseMoney('1.000', 'k'), 1000000)
  assert.equal(parseMoney('12,5', 'vnd'), 125)
})

test('date utilities use the requested timezone', () => {
  const value = '2026-08-15T17:30:00.000Z'
  assert.equal(dateKey(value, 'Asia/Ho_Chi_Minh'), '2026-08-16')
  assert.equal(dateKey(value, 'America/Los_Angeles'), '2026-08-15')
  assert.equal(isSameDay(value, '2026-08-16T00:01:00+07:00', 'Asia/Ho_Chi_Minh'), true)
  assert.equal(monthKey(value, 'Asia/Ho_Chi_Minh'), '2026-08')
  assert.equal(weekStartKey('2026-08-16T12:00:00+07:00', 'Asia/Ho_Chi_Minh'), '2026-08-10')
  assert.equal(addDays('2026-08-31', 1), '2026-09-01')
})

test('prefilled money inputs parse back to the same amount', () => {
  for (const unit of ['k', 'vnd']) {
    for (const amount of [0, 500000, -500000, 12500, 12345, -2500]) {
      assert.equal(parseSignedMoney(toMoneyInput(amount, unit), unit), amount)
    }
  }
  assert.equal(toMoneyInput(500000, 'k'), '500')
  assert.equal(toMoneyInput(512500, 'k'), '512,5')
  assert.equal(toMoneyInput(12345, 'k'), '12345đ')
  assert.equal(parseMoney('50.000', 'vnd'), 50000)
})
