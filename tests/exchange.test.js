import test from 'node:test'
import assert from 'node:assert/strict'
import { entriesToCsv, parseCsv, prepareImport, readImportFile, buildBackup } from '../src/utils/exchange.js'
import { zonedDateTimeToIso, zonedDateTimeParts } from '../src/utils/date.js'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const T = '33333333-3333-4333-8333-333333333333'

const sample = [
  { id: A, created_at: '2026-08-15T05:00:00.000Z', amount: '-25000', account_type: 'cash', entry_type: 'transaction', tag: 'Ăn uống', note: 'Cà phê, "đá"\nnóng', counts_toward_daily: true },
  { id: B, created_at: '2026-08-16T05:00:00.000Z', amount: '1000000', account_type: 'bank', entry_type: 'adjustment', note: null, counts_toward_daily: false }
]

test('CSV round-trips commas, quotes and newlines', () => {
  const rows = parseCsv(entriesToCsv(sample))
  assert.equal(rows.length, 2)
  assert.equal(rows[0].note, 'Cà phê, "đá"\nnóng')
  assert.equal(rows[0].amount, '-25000')
  assert.equal(rows[1].entry_type, 'adjustment')
})

test('parseCsv tolerates BOM, LF endings and blank lines', () => {
  const rows = parseCsv('\uFEFFamount,note\n-5000,a\n\n7000,b')
  assert.deepEqual(rows, [{ amount: '-5000', note: 'a' }, { amount: '7000', note: 'b' }])
})

test('prepareImport accepts exported rows and is idempotent via ids', () => {
  const rows = parseCsv(entriesToCsv(sample))
  const first = prepareImport(rows)
  assert.equal(first.valid.length, 2)
  assert.equal(first.valid[0].note, 'Cà phê, "đá"\nnóng')
  assert.equal(first.valid[1].counts_toward_daily, false)
  const again = prepareImport(rows, { existingIds: new Set([A, B]) })
  assert.equal(again.valid.length, 0)
  assert.equal(again.skipped.duplicate, 2)
})

test('prepareImport skips invalid, event and debt-linked rows and generates ids', () => {
  const { valid, skipped } = prepareImport([
    { amount: '-1000', created_at: '2026-01-01T00:00:00Z' },
    { amount: 'abc', created_at: '2026-01-01T00:00:00Z' },
    { amount: '0', created_at: '2026-01-01T00:00:00Z' },
    { amount: '5', created_at: 'không phải ngày' },
    { amount: '5', created_at: '2026-01-01T00:00:00Z', account_type: 'crypto' },
    { amount: '5', created_at: '2026-01-01T00:00:00Z', entry_type: 'transfer' },
    { amount: '5', created_at: '2026-01-01T00:00:00Z', event_id: A },
    { amount: '5', created_at: '2026-01-01T00:00:00Z', debt_linked: 'true' },
    { id: 'not-a-uuid', amount: '5', created_at: '2026-01-01T00:00:00Z' }
  ], { makeId: () => T })
  assert.equal(valid.length, 1)
  assert.equal(valid[0].id, T)
  assert.deepEqual(skipped, { invalid: 6, duplicate: 0, event: 1, debt: 1 })
})

test('prepareImport keeps transfer pairs and drops duplicate ids inside a file', () => {
  const { valid, skipped } = prepareImport([
    { id: A, amount: '-5', created_at: '2026-01-01T00:00:00Z', entry_type: 'transfer', transfer_id: T },
    { id: B, amount: '5', created_at: '2026-01-01T00:00:00Z', account_type: 'bank', entry_type: 'transfer', transfer_id: T },
    { id: A, amount: '-5', created_at: '2026-01-01T00:00:00Z' }
  ])
  assert.equal(valid.length, 2)
  assert.equal(valid[0].transfer_id, T)
  assert.equal(valid[0].counts_toward_daily, false)
  assert.equal(skipped.duplicate, 1)
})

test('readImportFile reads CSV, JSON arrays and backups', () => {
  assert.equal(readImportFile('a.csv', 'amount\n5').length, 1)
  assert.equal(readImportFile('a.json', JSON.stringify([{ amount: 1 }])).length, 1)
  const backup = buildBackup({ entries: sample, tags: [{ name: 'x' }], events: [{ id: A, name: 'e', entries: [] }], debtAccounts: [], debtEntries: [{ ledger_entry_id: A }], debtPlans: [] }, new Date('2026-01-01T00:00:00Z'))
  assert.equal(backup.entries[0].debt_linked, true)
  assert.equal(backup.events[0].entries, undefined)
  assert.equal(readImportFile('b.json', JSON.stringify(backup)).length, 2)
  assert.throws(() => readImportFile('c.json', '{oops'))
  assert.throws(() => readImportFile('d.json', '{"a":1}'))
})

test('zoned date-time conversion round-trips in a timezone', () => {
  assert.equal(zonedDateTimeToIso('2026-08-16', '00:30', 'Asia/Ho_Chi_Minh'), '2026-08-15T17:30:00.000Z')
  assert.deepEqual(zonedDateTimeParts('2026-08-15T17:30:00.000Z', 'Asia/Ho_Chi_Minh'), { date: '2026-08-16', time: '00:30' })
  assert.equal(zonedDateTimeToIso('2026-07-01', '12:00', 'America/Los_Angeles'), '2026-07-01T19:00:00.000Z')
  assert.equal(zonedDateTimeToIso('2026-01-01', '12:00', 'America/Los_Angeles'), '2026-01-01T20:00:00.000Z')
})
