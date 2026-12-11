<script setup>
import { computed } from 'vue'

// Biểu đồ 6 tháng và so sánh với tháng trước; dùng chung cho web và Android.
const props = defineProps({
  trend: { type: Object, required: true },
  formatAmount: { type: Function, required: true }
})

const max = computed(() => Math.max(1, ...props.trend.months.flatMap((item) => [item.income, item.expense])))
const label = (month) => `T${Number(month.slice(5, 7))}`
const percent = (value) => `${Math.round(Math.abs(value) * 100)}%`
const summary = computed(() => {
  const { expenseDelta, expenseChange, previous } = props.trend
  if (!previous || (!previous.expense && !props.trend.current.expense)) return 'Chưa có dữ liệu chi để so sánh.'
  if (!expenseDelta) return 'Chi tiêu bằng tháng trước.'
  const direction = expenseDelta > 0 ? 'nhiều hơn' : 'ít hơn'
  const amount = props.formatAmount(Math.abs(expenseDelta))
  return expenseChange === null ? `Chi ${direction} tháng trước ${amount}.` : `Chi ${direction} tháng trước ${amount} (${percent(expenseChange)}).`
})
</script>

<template>
  <div class="trend">
    <p class="trend-summary" :class="trend.expenseDelta > 0 ? 'neg' : trend.expenseDelta < 0 ? 'pos' : ''">{{ summary }}</p>
    <p v-if="trend.averageExpense !== null" class="trend-note">Trung bình các tháng trước: {{ formatAmount(trend.averageExpense) }} / tháng.</p>
    <div class="trend-bars" role="img" :aria-label="`Thu chi ${trend.months.length} tháng gần nhất`">
      <div v-for="item in trend.months" :key="item.month" class="trend-col">
        <span class="trend-pair">
          <i class="trend-bar income-bar" :style="{ height: `${item.income / max * 100}%` }"></i>
          <i class="trend-bar expense-bar" :style="{ height: `${item.expense / max * 100}%` }"></i>
        </span>
        <span class="trend-month">{{ label(item.month) }}</span>
      </div>
    </div>
    <div class="trend-legend"><span><i class="income-dot"></i>Thu</span><span><i class="expense-dot"></i>Chi</span></div>
    <table class="trend-table">
      <caption class="sr-only">Thu chi theo tháng</caption>
      <thead><tr><th scope="col">Tháng</th><th scope="col">Thu</th><th scope="col">Chi</th><th scope="col">Ròng</th></tr></thead>
      <tbody><tr v-for="item in [...trend.months].reverse()" :key="item.month"><th scope="row">{{ label(item.month) }}</th><td>{{ formatAmount(item.income) }}</td><td>{{ formatAmount(item.expense) }}</td><td :class="item.net < 0 ? 'neg' : 'pos'">{{ item.net < 0 ? '−' : '' }}{{ formatAmount(Math.abs(item.net)) }}</td></tr></tbody>
    </table>
    <template v-if="trend.tagChanges.length">
      <h4 class="trend-sub">Thẻ biến động nhất so với tháng trước</h4>
      <ul class="trend-changes">
        <li v-for="item in trend.tagChanges" :key="item.name"><span>{{ item.name }}</span><b :class="item.delta > 0 ? 'neg' : 'pos'">{{ item.delta > 0 ? '+' : '−' }}{{ formatAmount(Math.abs(item.delta)) }}</b></li>
      </ul>
    </template>
  </div>
</template>
