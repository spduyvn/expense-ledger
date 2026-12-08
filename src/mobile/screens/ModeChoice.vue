<script setup>
import { onMounted } from 'vue'
import { saveMode } from '../local'

onMounted(() => {
  document.documentElement.dataset.theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
})
</script>

<template>
  <main class="welcome">
    <img class="logo" src="/icon-192.png" alt="" />
    <h1>Bạn muốn lưu sổ ở đâu?</h1>
    <button type="button" class="choice" @click="saveMode('local')">
      <b>Chỉ trên máy này</b>
      <span>Không cần tài khoản, dùng được khi không có mạng. Gỡ app là mất dữ liệu nếu chưa xuất file sao lưu.</span>
    </button>
    <button type="button" class="choice" @click="saveMode('sync')">
      <b>Đồng bộ với tài khoản</b>
      <span>Đăng nhập bằng email. Dữ liệu dùng chung với bản web, vẫn ghi sổ được khi mất mạng.</span>
    </button>
    <p class="muted">Có thể đổi lại trong Cài đặt.</p>
  </main>
</template>
