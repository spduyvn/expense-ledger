<script setup>
import { computed } from 'vue'

const props = defineProps({
  // [{ name, share (0..1), color }] — phần chú thích bằng chữ do nơi dùng hiển thị.
  items: { type: Array, required: true },
  label: { type: String, required: true },
  value: { type: String, required: true }
})

const segments = computed(() => {
  let offset = 0
  return props.items.map((item) => {
    const length = item.share * 100
    const segment = { ...item, length: Math.max(0, length - (props.items.length > 1 ? 0.8 : 0)), offset: -offset }
    offset += length
    return segment
  })
})
</script>

<template>
  <div class="donut">
    <svg viewBox="0 0 42 42" aria-hidden="true">
      <circle class="donut-track" cx="21" cy="21" r="15.9155" />
      <circle v-for="segment in segments" :key="segment.name" cx="21" cy="21" r="15.9155" :stroke="segment.color" :stroke-dasharray="`${segment.length} ${100 - segment.length}`" :stroke-dashoffset="segment.offset" />
    </svg>
    <div class="donut-center"><span>{{ label }}</span><strong>{{ value }}</strong></div>
  </div>
</template>

<style>
.donut { position: relative; width: min(220px, 100%); margin: 0 auto; aspect-ratio: 1; }
.donut svg { width: 100%; height: 100%; transform: rotate(-90deg); }
.donut circle { fill: none; stroke-width: 5; }
.donut .donut-track { stroke: var(--soft); }
.donut-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 0 18%; }
.donut-center span { color: var(--muted); font-size: var(--fs-caption); }
.donut-center strong { font-size: var(--fs-title); overflow-wrap: anywhere; }
</style>
