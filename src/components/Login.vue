<script setup>
import { ref } from 'vue'
import { signInWithMagicLink } from '../supabase'

const email = ref('')
const sending = ref(false)
const sent = ref(false)
const error = ref('')

async function submit() {
  const normalizedEmail = email.value.trim()

  if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
    error.value = 'Vui lòng nhập địa chỉ email hợp lệ.'
    return
  }

  sending.value = true
  error.value = ''
  try {
    await signInWithMagicLink(normalizedEmail)
    sent.value = true
  } catch (e) {
    error.value = 'Không gửi được link đăng nhập. Vui lòng thử lại.'
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <main class="login-page">
    <section class="login-card" aria-labelledby="login-title">
      <p class="eyebrow">Sổ chi tiêu cá nhân</p>
      <h1 id="login-title">DMoney</h1>

      <template v-if="sent">
        <p class="sent-message">Kiểm tra email của bạn để đăng nhập.</p>
        <p class="sent-hint">Link đăng nhập đã được gửi đến {{ email.trim() }}.</p>
      </template>

      <form v-else @submit.prevent="submit">
        <label for="email">Email</label>
        <input
          id="email"
          v-model="email"
          type="email"
          autocomplete="email"
          placeholder="you@example.com"
          :disabled="sending"
          @input="error = ''"
        />
        <p v-if="error" class="error-message" role="alert">{{ error }}</p>
        <button type="submit" :disabled="sending">
          {{ sending ? 'Đang gửi…' : 'Gửi link đăng nhập' }}
        </button>
      </form>
    </section>
  </main>
</template>

<style scoped>
.login-page { min-height: 100dvh; display: grid; place-items: center; padding: var(--space-5) var(--space-4); }
.login-card { width: min(100%, 400px); padding: var(--space-6) var(--space-5); border-radius: var(--radius-card); background: var(--card); box-shadow: var(--shadow); }
h1 { margin: 0 0 var(--space-5); font-size: 2rem; }
.eyebrow { margin: 0; color: var(--accent); font-size: var(--fs-caption); font-weight: 600; }
label { display: block; margin-bottom: var(--space-2); color: var(--muted); font-size: var(--fs-caption); }
input { width: 100%; }
button { width: 100%; min-height: 48px; margin-top: var(--space-4); border: 0; border-radius: var(--radius-control); background: var(--accent); color: var(--on-accent); font-weight: 600; }
button:disabled, input:disabled { cursor: not-allowed; opacity: 0.65; }
.error-message { margin: var(--space-2) 0 0; color: var(--red); font-size: var(--fs-caption); }
.sent-message { margin: 0 0 var(--space-2); color: var(--green); font-size: var(--fs-title); }
.sent-hint { margin: 0; color: var(--muted); font-size: var(--fs-sm); overflow-wrap: anywhere; }
</style>
