import test from 'node:test'
import assert from 'node:assert/strict'
import { accountKey, debtKey, isGroupHidden, isKeyHidden, parseHidden, pruneDebtKeys, toggleHiddenKey } from '../src/utils/hiddenItems.js'

test('parseHidden bỏ dữ liệu hỏng và trùng', () => {
  assert.deepEqual(parseHidden(null), [])
  assert.deepEqual(parseHidden('{oops'), [])
  assert.deepEqual(parseHidden('{"a":1}'), [])
  assert.deepEqual(parseHidden('["account:cash","account:cash",3,""]'), ['account:cash'])
})

test('toggleHiddenKey bật tắt từng khoá', () => {
  let list = toggleHiddenKey([], accountKey('bank'))
  list = toggleHiddenKey(list, debtKey('d1'))
  assert.deepEqual(list, ['account:bank', 'debt:d1'])
  assert.deepEqual(toggleHiddenKey(list, accountKey('bank')), ['debt:d1'])
})

test('ẩn toàn bộ thắng, số gộp ẩn khi có mục nào bị ẩn', () => {
  const list = ['account:wallet']
  assert.equal(isKeyHidden(list, false, 'account:cash'), false)
  assert.equal(isKeyHidden(list, false, 'account:wallet'), true)
  assert.equal(isKeyHidden([], true, 'account:cash'), true)
  assert.equal(isGroupHidden(list, false, 'account:'), true)
  assert.equal(isGroupHidden(list, false, 'debt:'), false)
  assert.equal(isGroupHidden([], true, 'debt:'), true)
})

test('pruneDebtKeys chỉ giữ khoản nợ còn tồn tại', () => {
  assert.deepEqual(pruneDebtKeys(['account:cash', 'debt:a', 'debt:b'], new Set(['a'])), ['account:cash', 'debt:a'])
})
