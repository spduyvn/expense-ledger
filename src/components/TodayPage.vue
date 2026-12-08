<script setup>
import EntryLine from './EntryLine.vue'
import Icon from './Icon.vue'

defineProps({
  dailyBalance: { type: Number, required: true }, dailyIncome: { type: Number, required: true }, dailyExpense: { type: Number, required: true },
  todayRows: { type: Array, required: true }, paginatedRows: { type: Array, required: true }, page: { type: Number, required: true }, totalPages: { type: Number, required: true }, visibleRange: { type: String, required: true }, pageSize: { type: Number, required: true },
  formatAmount: { type: Function, required: true }, formatTime: { type: Function, required: true }, accountLabel: { type: Function, required: true },
  deletingEntryId: { type: String, default: null }
})
defineEmits(['update:page', 'open-entry-detail'])
</script>

<template>
  <section class="today-page">
    <div class="day-stats">
      <div class="card stat"><span>Thu nhập ngày</span><strong :class="dailyBalance < 0 ? 'neg' : 'pos'">{{ dailyBalance < 0 ? '' : '+' }}{{ formatAmount(dailyBalance) }}</strong></div>
      <div class="card stat"><span>Thu hôm nay</span><strong class="pos">{{ formatAmount(dailyIncome) }}</strong></div>
      <div class="card stat"><span>Chi hôm nay</span><strong class="neg">{{ formatAmount(dailyExpense) }}</strong></div>
    </div>
    <div v-if="!todayRows.length" class="card empty-state"><span class="empty-state-icon"><Icon name="receipt" :size="28" /></span><strong>Hôm nay chưa có giao dịch</strong><p>Nhập số tiền rồi chọn <b>Ghi sổ</b> để thêm giao dịch đầu tiên.</p></div>
    <div v-else class="card list-card">
      <div class="card-head"><h2>Giao dịch hôm nay</h2><span class="muted">{{ todayRows.length }} giao dịch</span></div>
      <EntryLine v-for="row in paginatedRows" :key="row.id" :row="row" :format-amount="formatAmount" :format-time="formatTime" :account-label="accountLabel" :disabled="deletingEntryId === row.id" @click="$emit('open-entry-detail', row)" />
    </div>
    <nav v-if="todayRows.length > pageSize" class="pagination" aria-label="Phân trang giao dịch hôm nay"><span>{{ visibleRange }}</span><div class="pagination-controls"><button type="button" :disabled="page === 1" @click="$emit('update:page', page - 1)">Trước</button><span>Trang {{ page }} / {{ totalPages }}</span><button type="button" :disabled="page === totalPages" @click="$emit('update:page', page + 1)">Sau</button></div></nav>
  </section>
</template>
