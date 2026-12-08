<script setup>
import { onMounted } from 'vue'
import { saveMode } from '../local'

// Đăng nhập trên Android chưa làm xong; chỉ bản thử (đăng nhập ẩn danh) dùng được chế độ đồng bộ.
const syncReady = import.meta.env.VITE_APP_ENV === 'local'

onMounted(() => {
  document.documentElement.dataset.theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
})
</script>

<template>
  <main class="welcome">
    <div class="logo" aria-hidden="true">D</div>
    <h1>Bạn muốn lưu sổ ở đâu?</h1>
    <button type="button" class="choice" @click="saveMode('local')">
      <b>Chỉ trên máy này</b>
      <span>Không cần tài khoản, dùng được khi không có mạng. Gỡ app là mất dữ liệu nếu chưa xuất file sao lưu.</span>
    </button>
    <button type="button" class="choice" :disabled="!syncReady" @click="saveMode('sync')">
      <b>Đồng bộ với tài khoản</b>
      <span>{{ syncReady ? 'Bản thử: đăng nhập ẩn danh, cần có mạng.' : 'Chưa dùng được trong bản này.' }}</span>
    </button>
  </main>
</template>
