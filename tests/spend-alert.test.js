import test from 'node:test'
import assert from 'node:assert/strict'
import { crossedLimits, normalizeSpendAlert } from '../src/utils/spendAlert.js'

test('normalizeSpendAlert bỏ giá trị sai', () => {
  assert.deepEqual(normalizeSpendAlert(null), { daily: 0, monthly: 0 })
  assert.deepEqual(normalizeSpendAlert({ daily: -5, monthly: '300000.4' }), { daily: 0, monthly: 300000 })
  assert.deepEqual(normalizeSpendAlert({ daily: 'abc' }), { daily: 0, monthly: 0 })
})

test('chỉ báo khi vừa vượt ngưỡng, không báo lại và không báo lần tải đầu', () => {
  const settings = { daily: 200000, monthly: 0 }
  assert.deepEqual(crossedLimits(null, { daily: 900000, monthly: 0 }, settings), [])
  assert.deepEqual(crossedLimits({ daily: 150000, monthly: 0 }, { daily: 200000, monthly: 0 }, settings), [])
  const hit = crossedLimits({ daily: 150000, monthly: 0 }, { daily: 250000, monthly: 0 }, settings)
  assert.deepEqual(hit, [{ key: 'daily', label: 'hôm nay', limit: 200000, spent: 250000 }])
  assert.deepEqual(crossedLimits({ daily: 250000, monthly: 0 }, { daily: 300000, monthly: 0 }, settings), [])
})

test('báo cả hai ngưỡng cùng lúc', () => {
  const hit = crossedLimits({ daily: 0, monthly: 900 }, { daily: 600, monthly: 1100 }, { daily: 500, monthly: 1000 })
  assert.deepEqual(hit.map((item) => item.key), ['daily', 'monthly'])
})
