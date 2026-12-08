import { ref } from 'vue'

export function useNotifications() {
  const toasts = ref([])
  const error = ref('')
  const actionLoading = ref({})
  let toastId = 0

  function pushToast(message, type = 'error') {
    const id = ++toastId
    toasts.value.push({ id, message, type })
    setTimeout(() => dismissToast(id), 4500)
  }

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

  return { toasts, error, actionLoading, pushToast, notifyError, dismissToast, setActionLoading }
}
