import test from 'node:test'
import assert from 'node:assert/strict'
import { buildBudgetProgress } from '../src/utils/budget.js'

test('buildBudgetProgress computes spent, remaining and status per tag', () => {
  const result = buildBudgetProgress(
    [
      { id: '1', tag: 'Ăn uống', monthly_amount: '1000000' },
      { id: '2', tag: 'Giải trí', monthly_amount: 500000 },
      { id: '3', tag: 'Di chuyển', monthly_amount: 200000 },
      { id: '4', tag: 'Mua sắm', monthly_amount: 300000 }
    ],
    [{ name: 'Ăn uống', amount: 850000 }, { name: 'Giải trí', amount: 600000 }, { name: 'Di chuyển', amount: 100000 }, { name: 'Khác', amount: 9 }]
  )
  assert.deepEqual(result.map((item) => [item.tag, item.status]), [['Giải trí', 'over'], ['Ăn uống', 'warn'], ['Di chuyển', 'ok'], ['Mua sắm', 'ok']])
  assert.equal(result[0].remaining, -100000)
  assert.equal(result[1].spent, 850000)
  assert.equal(result[3].spent, 0)
})

test('spending exactly at the limit is a warning, not over', () => {
  const [item] = buildBudgetProgress([{ id: '1', tag: 'A', monthly_amount: 100 }], [{ name: 'A', amount: 100 }])
  assert.equal(item.status, 'warn')
  assert.equal(item.remaining, 0)
})
