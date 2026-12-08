<script setup>
defineProps({ toasts: { type: Array, required: true } })
defineEmits(['dismiss'])
</script>

<template>
  <TransitionGroup tag="div" name="toast" class="toast-stack" aria-live="polite">
    <div v-for="toast in toasts" :key="toast.id" class="toast" :class="`toast-${toast.type}`" :role="toast.type === 'error' ? 'alert' : 'status'">
      <svg class="toast-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path :d="toast.type === 'success' ? 'M5 12.5l4.5 4.5L19 7.5' : 'M12 7v6M12 17h0'" />
      </svg>
      <span class="toast-message">{{ toast.message }}</span>
      <button type="button" class="toast-close" aria-label="Đóng thông báo" @click="$emit('dismiss', toast.id)">×</button>
    </div>
  </TransitionGroup>
</template>

<!-- Dùng chung web và Android. Màu cố định để popup đọc được trên mọi giao diện nền. -->
<style>
.toast-stack { position: fixed; z-index: 100; top: calc(12px + var(--safe-top, env(safe-area-inset-top, 0px))); left: 50%; transform: translateX(-50%); display: flex; flex-direction: column; gap: 8px; width: min(420px, calc(100% - 32px)); pointer-events: none; }
.toast { display: flex; align-items: center; gap: 12px; padding: 4px 4px 4px 16px; border-radius: var(--radius-control); background: #25221e; color: #fff; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.28); font: 500 var(--fs-sm)/1.4 var(--font-ui); pointer-events: auto; }
.toast-icon { flex: 0 0 auto; width: 24px; height: 24px; padding: 3px; border-radius: 50%; color: #25221e; }
.toast-success .toast-icon { background: #7ed9b3; }
.toast-error .toast-icon { background: #ffa585; }
.toast-message { flex: 1; min-width: 0; padding: 8px 0; overflow-wrap: anywhere; }
.toast .toast-close { flex: 0 0 auto; width: 44px; height: 44px; margin: 0; padding: 0; border: 0; border-radius: 50%; background: transparent; color: #d8d3ca; font-size: 1.5rem; line-height: 1; cursor: pointer; }
.toast .toast-close:focus-visible { outline: 2px solid #fff; outline-offset: -4px; }
:root[data-theme='dark'] .toast { background: #2a3547; }
:root[data-theme='dark'] .toast .toast-icon { color: #06182e; }
.toast-enter-active, .toast-leave-active, .toast-move { transition: opacity 0.2s ease, transform 0.2s ease; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(-12px); }
@media (prefers-reduced-motion: reduce) {
  .toast-enter-active, .toast-leave-active, .toast-move { transition: none; }
}
</style>
