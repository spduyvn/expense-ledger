<script setup>
import { ref } from 'vue'
import { authError, sendLoginLink } from '../auth'

const email = ref('')
const sending = ref(false)
const sent = ref(false)
const error = ref('')

async function submit() {
  const address = email.value.trim()
  if (!/^\S+@\S+\.\S+$/.test(address)) {
    error.value = 'Vui lòng nhập địa chỉ email hợp lệ.'
    return
  }
  sending.value = true
  error.value = ''
  authError.value = ''
  try {
    await sendLoginLink(address)
    sent.value = true
  } catch {
    error.value = 'Không gửi được link đăng nhập. Kiểm tra mạng rồi thử lại.'
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <form class="stack" @submit.prevent="submit">
    <label class="field">Email<input v-model="email" class="input" type="email" autocomplete="email" placeholder="ban@example.com"></label>
    <button type="submit" class="btn primary" :disabled="sending">{{ sending ? 'Đang gửi…' : sent ? 'Gửi lại link' : 'Gửi link đăng nhập' }}</button>
    <p v-if="sent" role="status">Đã gửi. Hãy mở email trên chính điện thoại này và bấm link.</p>
    <p v-if="error || authError" class="neg" role="alert">{{ error || authError }}</p>
  </form>
</template>
