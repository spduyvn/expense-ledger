import test from 'node:test'
import assert from 'node:assert/strict'
import { ledgerDateKey } from '../src/utils/date.js'

const zone = 'Asia/Ho_Chi_Minh'
// 01:30 ngày 01/01/2027 theo giờ Việt Nam.
const early = '2026-12-31T18:30:00.000Z'

test('reset lúc 00:00 thì ngày sổ là ngày lịch', () => {
  assert.equal(ledgerDateKey(early, zone), '2027-01-01')
  assert.equal(ledgerDateKey(early, zone, 0), '2027-01-01')
})

test('trước giờ reset tính cho hôm trước, kể cả qua tháng và năm', () => {
  assert.equal(ledgerDateKey(early, zone, 4), '2026-12-31')
  assert.equal(ledgerDateKey(early, zone, 1), '2027-01-01')
})

test('đúng giờ reset là sang ngày mới', () => {
  assert.equal(ledgerDateKey('2026-12-08T20:59:59.000Z', zone, 4), '2026-12-08')
  assert.equal(ledgerDateKey('2026-12-08T21:00:00.000Z', zone, 4), '2026-12-09')
})

test('giờ reset tính theo múi giờ đã chọn', () => {
  assert.equal(ledgerDateKey(early, 'Asia/Tokyo', 4), '2026-12-31')
  assert.equal(ledgerDateKey(early, 'Europe/London', 4), '2026-12-31')
  assert.equal(ledgerDateKey(early, 'America/New_York', 4), '2026-12-31')
})
