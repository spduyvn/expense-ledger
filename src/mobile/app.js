import { inject, onBeforeUnmount, onMounted } from 'vue'

export const appKey = Symbol('dmoney-mobile')
export const useApp = () => inject(appKey)

const backHandlers = []

/** Đăng ký phần đang mở để nút Back đóng nó trước khi thoát app. */
export function useBackHandler(handler) {
  onMounted(() => backHandlers.push(handler))
  onBeforeUnmount(() => {
    const index = backHandlers.lastIndexOf(handler)
    if (index >= 0) backHandlers.splice(index, 1)
  })
}

/** Đóng phần mở sau cùng; trả về false nếu không còn gì để đóng. */
export function closeTopLayer() {
  const handler = backHandlers.at(-1)
  handler?.()
  return Boolean(handler)
}
