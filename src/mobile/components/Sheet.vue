<script setup>
import { useBackHandler } from '../app'
import Icon from '../../components/Icon.vue'

defineProps({ title: { type: String, required: true } })
const emit = defineEmits(['close'])
useBackHandler(() => emit('close'))
</script>

<template>
  <div class="backdrop" @click.self="emit('close')">
    <section class="sheet" role="dialog" aria-modal="true" :aria-label="title">
      <div class="sheet-head">
        <h2>{{ title }}</h2>
        <button type="button" class="icon-btn" aria-label="Đóng" @click="emit('close')"><Icon name="close" /></button>
      </div>
      <slot />
    </section>
  </div>
</template>
