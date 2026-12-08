// Đăng nhập bằng link trong email: link mở lại app qua deep link rồi đổi mã lấy phiên (PKCE).
import { ref } from 'vue'
import { Capacitor } from '@capacitor/core'
import { App as NativeApp } from '@capacitor/app'
import { exchangeAuthCode, signInWithMagicLink } from '../supabase'

export const AUTH_REDIRECT = 'com.spduyvn.dmoney://auth-callback'
export const authError = ref('')

export const sendLoginLink = (email) => signInWithMagicLink(email, AUTH_REDIRECT)

const USED_KEY = 'dmoney-auth-code'

async function openLink(url) {
  if (!url?.startsWith(AUTH_REDIRECT)) return
  const link = new URL(url)
  const code = link.searchParams.get('code')
  if (!code) {
    authError.value = 'Link đăng nhập đã hết hạn hoặc đã dùng. Hãy gửi link mới.'
    return
  }
  // Android trả lại cùng link khi app tải lại; mã chỉ dùng được một lần.
  if (localStorage.getItem(USED_KEY) === code) return
  localStorage.setItem(USED_KEY, code)
  try {
    await exchangeAuthCode(code)
    authError.value = ''
  } catch {
    authError.value = 'Không đăng nhập được. Hãy mở link trên chính điện thoại đã bấm gửi.'
  }
}

export async function handleAuthLinks() {
  if (!Capacitor.isNativePlatform()) return
  await NativeApp.addListener('appUrlOpen', ({ url }) => openLink(url))
  const launch = await NativeApp.getLaunchUrl()
  await openLink(launch?.url)
}
