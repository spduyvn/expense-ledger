import test from 'node:test'
import assert from 'node:assert/strict'
import { parseQuickEntry, suggestTag, frequentEntries } from '../src/utils/quickEntry.js'

test('parseQuickEntry splits amount from note at either end', () => {
  assert.deepEqual(parseQuickEntry('50k cà phê', 'k'), { amount: 50000, direction: null, note: 'cà phê' })
  assert.deepEqual(parseQuickEntry('cà phê sữa 29k', 'k'), { amount: 29000, direction: null, note: 'cà phê sữa' })
  assert.deepEqual(parseQuickEntry('+30k lương', 'k'), { amount: 30000, direction: 1, note: 'lương' })
  assert.deepEqual(parseQuickEntry('xăng -25000đ', 'k'), { amount: 25000, direction: -1, note: 'xăng' })
})

test('parseQuickEntry keeps plain amount behaviour and units', () => {
  assert.deepEqual(parseQuickEntry('50', 'k'), { amount: 50000, direction: null, note: '' })
  assert.deepEqual(parseQuickEntry('50.000', 'vnd'), { amount: 50000, direction: null, note: '' })
  assert.deepEqual(parseQuickEntry('12,5 bún', 'k'), { amount: 12500, direction: null, note: 'bún' })
  assert.equal(parseQuickEntry('1,5tr tiền nhà', 'k').amount, 1500000)
  assert.equal(parseQuickEntry('2tr', 'vnd').amount, 2000000)
})

test('parseQuickEntry returns null when there is no amount', () => {
  assert.equal(parseQuickEntry('', 'k'), null)
  assert.equal(parseQuickEntry('cà phê', 'k'), null)
  assert.equal(parseQuickEntry('cơm 2 phần ngon', 'k'), null)
  assert.equal(parseQuickEntry('0 gì đó', 'k'), null)
})

const rows = [
  { entry_type: 'transaction', note: 'Cà phê', tag: 'Ăn uống', amount: -29000, account_type: 'cash', counts_toward_daily: true },
  { entry_type: 'transaction', note: 'cà phê ', tag: 'Ăn uống', amount: -35000, account_type: 'wallet', counts_toward_daily: true },
  { entry_type: 'transaction', note: 'Cà phê sáng', tag: 'Giải trí', amount: -30000, account_type: 'cash', counts_toward_daily: true },
  { entry_type: 'adjustment', note: 'Điều chỉnh số dư', tag: null, amount: 5000, counts_toward_daily: false },
  { entry_type: 'transaction', note: 'Tiền nhà', tag: null, amount: -1000000, counts_toward_daily: false }
]

test('suggestTag prefers exact note matches then prefix matches', () => {
  assert.equal(suggestTag('CÀ PHÊ', rows), 'Ăn uống')
  assert.equal(suggestTag('cà phê sáng', rows), 'Giải trí')
  assert.equal(suggestTag('cà', rows), 'Ăn uống')
  assert.equal(suggestTag('xe buýt', rows), null)
  assert.equal(suggestTag('', rows), null)
})

test('frequentEntries ranks repeated notes and uses the latest values', () => {
  const result = frequentEntries(rows)
  assert.equal(result.length, 1)
  assert.deepEqual(result[0], { note: 'Cà phê', amount: 29000, direction: -1, tag: 'Ăn uống', account_type: 'cash', count: 2 })
})
