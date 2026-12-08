<script setup>
import LoginForm from '../components/LoginForm.vue'
import { saveMode } from '../local'
</script>

<template>
  <main class="welcome">
    <div class="logo" aria-hidden="true">D</div>
    <h1>Đăng nhập để đồng bộ</h1>
    <p class="muted">Dùng cùng email với bản web để thấy cùng dữ liệu.</p>
    <LoginForm />
    <button type="button" class="link-btn" @click="saveMode(null)">Chọn lại nơi lưu sổ</button>
  </main>
</template>
