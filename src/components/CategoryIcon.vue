<script setup>
import Icon from './Icon.vue'

// Màu nền là màu danh mục pha trong suốt (hậu tố hex), chạy được cả trên WebView cũ.
defineProps({
  icon: { type: String, required: true },
  color: { type: String, required: true },
  size: { type: Number, default: 44 }
})
</script>

<template>
  <span class="category-icon" :style="{ width: `${size}px`, height: `${size}px`, color, background: `${color}24` }">
    <Icon :name="icon" :size="Math.round(size / 2)" />
  </span>
</template>

<style>
.category-icon { display: inline-flex; flex: 0 0 auto; align-items: center; justify-content: center; border-radius: 34%; }
:root[data-theme='dark'] .category-icon svg { filter: brightness(1.45); }
</style>
