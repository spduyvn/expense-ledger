<script setup>
import { computed } from 'vue'
import { accountLabel } from '../../core/accounts'
import { entryStyle } from '../../utils/category'
import CategoryIcon from '../../components/CategoryIcon.vue'
import { useApp } from '../app'

const props = defineProps({ row: { type: Object, required: true }, showDate: Boolean })
const { preferences, openEntry } = useApp()
const { fmt, fmtTime, utcDateKey } = preferences

const neutral = computed(() => ['transfer', 'adjustment'].includes(props.row.entry_type))
const style = computed(() => entryStyle(props.row))
const title = computed(() => props.row.note || props.row.tag || (Number(props.row.amount) < 0 ? 'Khoản chi' : 'Khoản thu'))
const meta = computed(() => [
  props.showDate ? utcDateKey(props.row.created_at).split('-').reverse().join('/') : fmtTime(props.row.created_at),
  accountLabel(props.row.account_type),
  props.row.tag,
  props.row.entry_type !== 'transaction' || props.row.counts_toward_daily !== false ? null : 'Không tính ngày'
].filter(Boolean).join(' · '))
</script>

<template>
  <button type="button" class="row" @click="openEntry(row)">
    <CategoryIcon :icon="style.icon" :color="style.color" />
    <span class="row-main"><span class="row-title">{{ title }}</span><span class="muted">{{ meta }}</span></span>
    <span class="row-amount" :class="neutral ? '' : row.amount < 0 ? 'neg' : 'pos'">{{ row.amount < 0 ? '' : '+' }}{{ fmt(row.amount) }}</span>
  </button>
</template>
