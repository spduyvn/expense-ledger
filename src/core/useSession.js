import { ref } from 'vue'
import { getSession, onAuthStateChange, signInAnonymously, signOut } from './repository'

export function useSession({ isLocalEnvironment, ledger, notifications }) {
  const session = ref(null)
  const authLoading = ref(true)
  const localAuthError = ref('')
  let authSubscription

  async function getLocalSession() {
    const currentSession = await getSession()
    // Phiên offline của chế độ đồng bộ phải giữ nguyên, đăng xuất sẽ mất thao tác chưa gửi.
    if (currentSession?.user?.is_anonymous || currentSession?.offline) return currentSession
    if (currentSession) await signOut()
    return signInAnonymously()
  }

  async function startSession() {
    try {
      session.value = isLocalEnvironment ? await getLocalSession() : await getSession()
      if (session.value) await ledger.load()
    } catch (e) {
      if (isLocalEnvironment) {
        localAuthError.value = 'Không thể tạo phiên test local. Hãy bật Anonymous Sign-Ins trong Supabase Authentication → Providers → Anonymous.'
      } else {
        notifications.notifyError('Không kiểm tra được trạng thái đăng nhập. Vui lòng thử lại.')
      }
    } finally {
      authLoading.value = false
    }

    authSubscription = onAuthStateChange(async (nextSession) => {
      const didChangeUser = session.value?.user?.id !== nextSession?.user?.id
      session.value = nextSession

      if (nextSession && didChangeUser) {
        await ledger.load()
      } else if (!nextSession) {
        ledger.clearData()
      }
    })
  }

  function stopSession() {
    authSubscription?.unsubscribe()
  }

  async function endSession() {
    try {
      await signOut()
    } catch (e) {
      notifications.notifyError('Không thể đăng xuất. Vui lòng thử lại.')
    }
  }

  return { session, authLoading, localAuthError, startSession, stopSession, endSession }
}
