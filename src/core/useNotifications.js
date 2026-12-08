import { ref } from 'vue'

export function useNotifications() {
  const toasts = ref([])
  const error = ref('')
  const actionLoading = ref({})
  let toastId = 0

  // Thông báo trùng thay cho bản cũ (đếm giờ lại), và chỉ giữ 3 cái mới nhất để không che màn hình.
  function pushToast(message, type = 'error') {
    if (!message) return
    const id = ++toastId
    const others = toasts.value.filter((toast) => toast.message !== message || toast.type !== type)
    toasts.value = [...others, { id, message, type }].slice(-3)
    setTimeout(() => dismissToast(id), type === 'error' ? 4500 : 2500)
  }

  const notifySuccess = (message) => pushToast(message, 'success')

  function notifyError(message) {
    error.value = ''
    pushToast(message)
  }

  function dismissToast(id) {
    toasts.value = toasts.value.filter((toast) => toast.id !== id)
  }

  function setActionLoading(key, value) {
    actionLoading.value = { ...actionLoading.value, [key]: value }
  }

  return { toasts, error, actionLoading, pushToast, notifySuccess, notifyError, dismissToast, setActionLoading }
}
