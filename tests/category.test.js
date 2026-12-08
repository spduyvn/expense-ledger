import test from 'node:test'
import assert from 'node:assert/strict'
import { categoryStyle, entryStyle } from '../src/utils/category.js'

test('thẻ mặc định có biểu tượng riêng', () => {
  const icons = ['Ăn uống', 'Di chuyển', 'Giải trí', 'Hoá đơn', 'Mua sắm', 'Sức khoẻ', 'Khác'].map((tag) => categoryStyle(tag).icon)
  assert.deepEqual(icons, ['food', 'car', 'play', 'receipt', 'bag', 'heart', 'dots'])
  assert.equal(categoryStyle('Tiền xăng').icon, 'car')
})

test('chỉ khớp nguyên từ', () => {
  assert.equal(categoryStyle('Văn phòng').icon, 'dots')
})

test('chuyển tiền và khoản không thẻ', () => {
  assert.equal(entryStyle({ entry_type: 'transfer', amount: -5 }).icon, 'transfer')
  assert.equal(entryStyle({ entry_type: 'transaction', amount: 5 }).icon, 'down')
})
