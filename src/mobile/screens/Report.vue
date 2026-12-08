<script setup>
import { computed, ref, watch } from 'vue'
import { useApp } from '../app'
import Icon from '../components/Icon.vue'

const { preferences, report } = useApp()
const { fmt } = preferences
const { monthlyReport, reportMonthLabel, reportCanMoveNext, moveReportMonth } = report

const picked = ref(null)
watch(reportMonthLabel, () => { picked.value = null })
const max = computed(() => Math.max(1, ...monthlyReport.value.dailyCashflow.flatMap((day) => [day.income, day.expense])))
const day = computed(() => monthlyReport.value.dailyCashflow.find((item) => item.day === picked.value))
const height = (value) => `${value / max.value * 100}%`
const sections = computed(() => [
  { title: 'Chi theo thẻ', kind: 'expense', items: monthlyReport.value.tagExpenses },
  { title: 'Thu theo thẻ', kind: 'income', items: monthlyReport.value.tagIncomes }
])
</script>

<template>
  <main class="screen">
    <div class="title-row"><h1>Báo cáo</h1></div>
    <div class="line">
      <button type="button" class="icon-btn" aria-label="Tháng trước" @click="moveReportMonth(-1)"><Icon name="left" /></button>
      <b>{{ reportMonthLabel }}</b>
      <button type="button" class="icon-btn" aria-label="Tháng sau" :disabled="!reportCanMoveNext" @click="moveReportMonth(1)"><Icon name="right" /></button>
    </div>
    <div class="grid2">
      <div class="card"><p class="muted">Thu</p><p class="big pos">+{{ fmt(monthlyReport.income) }}</p></div>
      <div class="card"><p class="muted">Chi</p><p class="big neg">−{{ fmt(monthlyReport.expense) }}</p></div>
    </div>
    <div class="card line"><span class="muted">Dòng tiền ròng</span><b :class="monthlyReport.net < 0 ? 'neg' : 'pos'">{{ monthlyReport.net < 0 ? '−' : '+' }}{{ fmt(Math.abs(monthlyReport.net)) }}</b></div>
    <section class="card stack">
      <div><b>Dòng tiền theo ngày</b><p class="muted">{{ day ? `Ngày ${day.day}: thu ${fmt(day.income)} · chi ${fmt(day.expense)}` : 'Chạm vào cột để xem số. Xanh là thu, cam là chi.' }}</p></div>
      <div class="chart">
        <button v-for="item in monthlyReport.dailyCashflow" :key="item.key" type="button" :class="{ on: picked === item.day }" :aria-label="`Ngày ${item.day}: thu ${fmt(item.income)}, chi ${fmt(item.expense)}`" @click="picked = item.day">
          <span class="bars"><i :style="{ height: height(item.income), background: 'var(--green)' }"></i><i :style="{ height: height(item.expense), background: 'var(--red)' }"></i></span>
          <span>{{ item.day }}</span>
        </button>
      </div>
    </section>
    <section v-for="section in sections" :key="section.kind" class="card stack">
      <b>{{ section.title }}</b>
      <p v-if="!section.items.length" class="empty">Chưa có khoản nào được tính trong tháng.</p>
      <div v-for="tag in section.items" :key="tag.name">
        <div class="line" style="padding-bottom: 4px"><span>{{ tag.name }} <span class="muted">{{ Math.round(tag.share * 100) }}%</span></span><b>{{ fmt(tag.amount) }}</b></div>
        <div class="track" :class="section.kind"><i :style="{ width: `${tag.share * 100}%` }"></i></div>
      </div>
    </section>
  </main>
</template>
