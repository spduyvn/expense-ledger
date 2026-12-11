<script setup>
import { computed, ref, watch } from 'vue'
import { useApp } from '../app'
import Icon from '../../components/Icon.vue'
import CategoryIcon from '../../components/CategoryIcon.vue'
import DonutChart from '../../components/DonutChart.vue'
import BudgetCard from '../components/BudgetCard.vue'
import TrendChart from '../../components/TrendChart.vue'
import { categoryStyle } from '../../utils/category'

const { preferences, report } = useApp()
const { fmt } = preferences
const { monthlyReport, trend, reportMonthLabel, reportCanMoveNext, moveReportMonth } = report

const picked = ref(null)
watch(reportMonthLabel, () => { picked.value = null })
const max = computed(() => Math.max(1, ...monthlyReport.value.dailyCashflow.flatMap((day) => [day.income, day.expense])))
const day = computed(() => monthlyReport.value.dailyCashflow.find((item) => item.day === picked.value))
const height = (value) => `${value / max.value * 100}%`
const kind = ref('expense')
const breakdown = computed(() => (kind.value === 'expense' ? monthlyReport.value.tagExpenses : monthlyReport.value.tagIncomes)
  .map((tag) => ({ ...tag, ...categoryStyle(tag.name) })))
</script>

<template>
  <main class="screen">
    <div class="title-row"><h1>Báo cáo</h1></div>
    <div class="month-nav">
      <button type="button" class="icon-btn filled" aria-label="Tháng trước" @click="moveReportMonth(-1)"><Icon name="left" /></button>
      <b>{{ reportMonthLabel }}</b>
      <button type="button" class="icon-btn filled" aria-label="Tháng sau" :disabled="!reportCanMoveNext" @click="moveReportMonth(1)"><Icon name="right" /></button>
    </div>

    <section class="hero">
      <div><p class="muted">Dòng tiền ròng</p><p class="hero-total">{{ monthlyReport.net < 0 ? '−' : '+' }}{{ fmt(Math.abs(monthlyReport.net)) }}</p></div>
      <div class="hero-split">
        <div><i class="income-ink"><Icon name="down" :size="16" /></i><span><span class="muted">Thu</span><b class="income-ink">+{{ fmt(monthlyReport.income) }}</b></span></div>
        <div><i class="expense-ink"><Icon name="up" :size="16" /></i><span><span class="muted">Chi</span><b class="expense-ink">−{{ fmt(monthlyReport.expense) }}</b></span></div>
      </div>
    </section>

    <section class="card stack">
      <div class="segmented" role="group" aria-label="Phân bổ theo thẻ">
        <button type="button" :class="{ on: kind === 'expense' }" :aria-pressed="kind === 'expense'" @click="kind = 'expense'">Chi theo thẻ</button>
        <button type="button" :class="{ on: kind === 'income' }" :aria-pressed="kind === 'income'" @click="kind = 'income'">Thu theo thẻ</button>
      </div>
      <p v-if="!breakdown.length" class="empty">Chưa có khoản nào được tính trong tháng.</p>
      <template v-else>
        <DonutChart :items="breakdown" :label="kind === 'expense' ? 'Tổng chi' : 'Tổng thu'" :value="fmt(kind === 'expense' ? monthlyReport.expense : monthlyReport.income)" />
        <div>
          <div v-for="tag in breakdown" :key="tag.name" class="row">
            <CategoryIcon :icon="tag.icon" :color="tag.color" :size="40" />
            <span class="row-main"><span class="row-title">{{ tag.name }}</span><span class="muted">{{ Math.round(tag.share * 100) }}%</span></span>
            <span class="row-amount">{{ fmt(tag.amount) }}</span>
          </div>
        </div>
      </template>
    </section>

    <section class="card stack">
      <b>Xu hướng 6 tháng</b>
      <TrendChart :trend="trend" :format-amount="fmt" />
    </section>

    <BudgetCard />

    <section class="card stack">
      <div><b>Dòng tiền theo ngày</b><p class="muted">{{ day ? `Ngày ${day.day}: thu ${fmt(day.income)} · chi ${fmt(day.expense)}` : 'Chạm vào cột để xem số. Xanh là thu, cam là chi.' }}</p></div>
      <div class="chart">
        <button v-for="item in monthlyReport.dailyCashflow" :key="item.key" type="button" :class="{ on: picked === item.day }" :aria-label="`Ngày ${item.day}: thu ${fmt(item.income)}, chi ${fmt(item.expense)}`" @click="picked = item.day">
          <span class="bars"><i :style="{ height: height(item.income), background: 'var(--green)' }"></i><i :style="{ height: height(item.expense), background: 'var(--red)' }"></i></span>
          <span>{{ item.day }}</span>
        </button>
      </div>
    </section>
  </main>
</template>
