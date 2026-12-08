<script setup>
import { computed } from 'vue'

const props = defineProps({
  balancesHidden: { type: Boolean, required: true },
  currentMonthDebt: { type: Number, required: true },
  nextMonthDebt: { type: Number, required: true },
  currentDebt: { type: Number, required: true },
  currentLent: { type: Number, required: true },
  formatAmount: { type: Function, required: true }
})

defineEmits(['open-debt-manager', 'open-debt-schedule'])

const items = computed(() => [
  { label: 'Cần trả tháng này', value: props.currentMonthDebt },
  { label: 'Cần trả tháng sau', value: props.nextMonthDebt },
  { label: 'Tổng nợ', value: props.currentDebt },
  { label: 'Đang cho vay', value: props.currentLent, lent: true }
])
</script>

<template>
  <section class="card debt-card" aria-labelledby="debt-card-title">
    <div class="card-head">
      <h2 id="debt-card-title">Nợ và cho vay</h2>
      <button type="button" class="link-btn" @click="$emit('open-debt-schedule')">Lịch trả nợ</button>
    </div>
    <div class="debt-grid">
      <button v-for="item in items" :key="item.label" type="button" class="debt-tile" :class="{ lent: item.lent }" :aria-label="balancesHidden ? `${item.label}: số tiền đang được ẩn` : `${item.label}: ${formatAmount(item.value)} đồng`" @click="$emit('open-debt-manager')">
        <span>{{ item.label }}</span>
        <strong :class="{ masked: balancesHidden }">{{ balancesHidden ? '••••••' : formatAmount(item.value) }}</strong>
      </button>
    </div>
    <button type="button" class="btn-secondary" @click="$emit('open-debt-manager')">Quản lý khoản nợ</button>
  </section>
</template>
