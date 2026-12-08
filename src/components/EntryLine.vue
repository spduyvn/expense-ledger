<script setup>
import { computed } from 'vue'
import { entryStyle } from '../utils/category'
import CategoryIcon from './CategoryIcon.vue'

const props = defineProps({
  row: { type: Object, required: true },
  formatAmount: { type: Function, required: true },
  formatTime: { type: Function, required: true },
  accountLabel: { type: Function, required: true }
})

const style = computed(() => entryStyle(props.row))
const neutral = computed(() => ['transfer', 'adjustment'].includes(props.row.entry_type))
const title = computed(() => props.row.note || props.row.tag || (Number(props.row.amount) < 0 ? 'Khoản chi' : 'Khoản thu'))
const meta = computed(() => [
  props.formatTime(props.row.created_at),
  props.accountLabel(props.row.account_type),
  props.row.note ? props.row.tag : null,
  props.row.entry_type === 'adjustment' ? 'Điều chỉnh' : props.row.entry_type !== 'transfer' && props.row.counts_toward_daily === false ? 'Không tính ngày' : null
].filter(Boolean).join(' · '))
</script>

<template>
  <button type="button" class="row" :aria-label="`Xem chi tiết: ${title}, ${formatAmount(row.amount)}`">
    <CategoryIcon :icon="style.icon" :color="style.color" />
    <span class="row-main"><span class="row-title">{{ title }}</span><span class="row-meta">{{ meta }}</span></span>
    <span class="row-end">
      <span class="row-amount" :class="neutral ? '' : row.amount < 0 ? 'neg' : 'pos'">{{ row.amount < 0 ? '' : '+' }}{{ formatAmount(row.amount) }}</span>
      <slot />
    </span>
  </button>
</template>
