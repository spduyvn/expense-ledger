import test from 'node:test'
import assert from 'node:assert/strict'
import { useNotifications } from '../src/core/useNotifications.js'

test('thông báo trùng không xếp chồng, thông báo rỗng bị bỏ qua, tối đa 3', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { toasts, notifyError, notifySuccess } = useNotifications()

  notifyError('Chọn nguồn tiền')
  notifyError('Chọn nguồn tiền')
  notifyError('')
  assert.equal(toasts.value.length, 1)

  for (const message of ['a', 'b', 'c']) notifySuccess(message)
  assert.deepEqual(toasts.value.map((toast) => toast.message), ['a', 'b', 'c'])
})

test('thông báo thành công tự ẩn sớm hơn thông báo lỗi', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { toasts, notifyError, notifySuccess } = useNotifications()

  notifyError('Lỗi')
  notifySuccess('Đã ghi sổ')
  t.mock.timers.tick(2500)
  assert.deepEqual(toasts.value.map((toast) => toast.message), ['Lỗi'])
  t.mock.timers.tick(2000)
  assert.equal(toasts.value.length, 0)
})
