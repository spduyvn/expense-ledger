<script setup>
import { computed, ref } from 'vue'
import CategoryIcon from './CategoryIcon.vue'
import DonutChart from './DonutChart.vue'
import Icon from './Icon.vue'
import { categoryStyle } from '../utils/category'

const props = defineProps({
  monthLabel: { type: String, required: true },
  canMoveNext: { type: Boolean, required: true },
  report: { type: Object, required: true },
  formatAmount: { type: Function, required: true }
})
defineEmits(['move-month'])

const kind = ref('expense')
const breakdown = computed(() => (kind.value === 'expense' ? props.report.tagExpenses : props.report.tagIncomes)
  .map((tag) => ({ ...tag, ...categoryStyle(tag.name) })))
const breakdownTotal = computed(() => kind.value === 'expense' ? props.report.expense : props.report.income)
const cashflowMax = computed(() => Math.max(1, ...props.report.dailyCashflow.flatMap((day) => [day.income, day.expense])))
</script>

<template>
  <section class="monthly-report" aria-label="Báo cáo tháng">
    <div class="report-heading">
      <h2>Báo cáo tháng</h2>
      <div class="report-month-nav"><button type="button" class="icon-btn" aria-label="Tháng trước" @click="$emit('move-month', -1)"><Icon name="left" :size="20" /></button><strong>{{ monthLabel }}</strong><button type="button" class="icon-btn" aria-label="Tháng sau" :disabled="!canMoveNext" @click="$emit('move-month', 1)"><Icon name="right" :size="20" /></button></div>
    </div>
    <div class="day-stats">
      <article class="card stat"><span>Thu nhập</span><strong class="pos">+{{ formatAmount(report.income) }}</strong></article>
      <article class="card stat"><span>Chi tiêu</span><strong class="neg">−{{ formatAmount(report.expense) }}</strong></article>
      <article class="card stat"><span>Dòng tiền ròng</span><strong :class="report.net < 0 ? 'neg' : 'pos'">{{ report.net < 0 ? '−' : '+' }}{{ formatAmount(Math.abs(report.net)) }}</strong></article>
    </div>
    <section class="card tag-report" aria-label="Phân bổ theo thẻ">
      <div class="segmented" role="group" aria-label="Loại phân bổ"><button type="button" :class="{ active: kind === 'expense' }" @click="kind = 'expense'">Chi theo thẻ</button><button type="button" :class="{ active: kind === 'income' }" @click="kind = 'income'">Thu theo thẻ</button></div>
      <div v-if="breakdown.length" class="breakdown">
        <DonutChart :items="breakdown" :label="kind === 'expense' ? 'Tổng chi' : 'Tổng thu'" :value="formatAmount(breakdownTotal)" />
        <ul>
          <li v-for="tag in breakdown" :key="tag.name"><CategoryIcon :icon="tag.icon" :color="tag.color" :size="36" /><span class="row-main"><span class="row-title">{{ tag.name }}</span><span class="row-meta">{{ Math.round(tag.share * 100) }}%</span></span><strong>{{ formatAmount(tag.amount) }}</strong></li>
        </ul>
      </div>
      <p v-else class="empty">Chưa có khoản {{ kind === 'expense' ? 'chi' : 'thu' }} nào được tính trong tháng này.</p>
    </section>
    <section class="card cashflow-chart" aria-labelledby="cashflow-title">
      <div class="cashflow-chart-heading"><div><h3 id="cashflow-title">Dòng tiền theo ngày</h3><p>So sánh thu nhập và chi tiêu trong tháng.</p></div><div class="chart-legend" aria-label="Chú thích biểu đồ"><span><i class="legend-dot income-dot" aria-hidden="true"></i>Thu</span><span><i class="legend-dot expense-dot" aria-hidden="true"></i>Chi</span></div></div>
      <div class="cashflow-scroll" tabindex="0" aria-label="Biểu đồ cột thu chi theo ngày">
        <div class="cashflow-plot" :style="{ '--chart-max': cashflowMax }">
          <button v-for="day in report.dailyCashflow" :key="day.key" type="button" class="cashflow-day" :aria-label="`Ngày ${day.day}: thu ${formatAmount(day.income)}, chi ${formatAmount(day.expense)}, dòng tiền ròng ${day.net < 0 ? 'âm' : 'dương'} ${formatAmount(Math.abs(day.net))}`">
            <span class="cashflow-bars" aria-hidden="true"><i class="cashflow-bar income-bar" :style="{ height: `${(day.income / cashflowMax) * 100}%` }"></i><i class="cashflow-bar expense-bar" :style="{ height: `${(day.expense / cashflowMax) * 100}%` }"></i></span>
            <span class="cashflow-label">{{ day.day }}</span>
            <span class="cashflow-tooltip" role="tooltip"><strong>Ngày {{ day.day }}</strong><span>Thu <b>+{{ formatAmount(day.income) }}</b></span><span>Chi <b>−{{ formatAmount(day.expense) }}</b></span><span>Dòng tiền <b :class="day.net < 0 ? 'neg' : 'pos'">{{ day.net < 0 ? '−' : '+' }}{{ formatAmount(Math.abs(day.net)) }}</b></span></span>
          </button>
        </div>
      </div>
      <details class="cashflow-table"><summary>Xem bảng số liệu</summary><div class="cashflow-table-scroll"><table><caption class="sr-only">Dòng tiền theo từng ngày của {{ monthLabel }}</caption><thead><tr><th scope="col">Ngày</th><th scope="col">Thu</th><th scope="col">Chi</th><th scope="col">Dòng tiền</th></tr></thead><tbody><tr v-for="day in report.dailyCashflow" :key="day.key"><th scope="row">{{ day.day }}</th><td>+{{ formatAmount(day.income) }}</td><td>−{{ formatAmount(day.expense) }}</td><td :class="day.net < 0 ? 'neg' : 'pos'">{{ day.net < 0 ? '−' : '+' }}{{ formatAmount(Math.abs(day.net)) }}</td></tr></tbody></table></div></details>
    </section>
    <slot />
  </section>
</template>
