<script setup>
import { computed, ref, watch } from 'vue'
import { accountLabel } from '../../core/accounts'
import { searchEntries } from '../../utils/ledger'
import { useApp } from '../app'
import { dayTitle, groupByDay } from '../logic'
import Icon from '../../components/Icon.vue'
import Sheet from '../components/Sheet.vue'
import EntryRow from '../components/EntryRow.vue'

const { today, preferences, ledger, history } = useApp()
const { fmt, utcDateKey } = preferences
const { withBalance, isCountedTowardDaily } = ledger
const { calendarCells, calendarWeekdays, calendarTitle, calendarCanNext, moveCalendar } = history

const mode = ref('list')
const query = ref('')
const limit = ref(50)
const selectedDay = ref(null)
watch(query, () => { limit.value = 50 })

const matches = computed(() => searchEntries(withBalance.value, query.value, { formatAmount: fmt, accountLabel }))
const groups = computed(() => groupByDay(matches.value.slice(0, limit.value), utcDateKey, isCountedTowardDaily))
// Thu chi ròng của ngày phải tính trên cả ngày, kể cả phần chưa được cuộn tới.
const netByDay = computed(() => new Map(groupByDay(matches.value, utcDateKey, isCountedTowardDaily).map((group) => [group.key, group.net])))
const todayKey = computed(() => utcDateKey(today.value))
const signed = (value) => `${value < 0 ? '' : '+'}${fmt(value)}`
// Lấy lại từ sổ để danh sách trong sheet cập nhật sau khi xoá.
const dayRows = computed(() => selectedDay.value ? withBalance.value.filter((row) => utcDateKey(row.created_at) === selectedDay.value) : [])
</script>

<template>
  <main class="screen">
    <div class="title-row"><h1>Giao dịch</h1></div>
    <div class="segmented" role="group" aria-label="Cách xem">
      <button type="button" :class="{ on: mode === 'list' }" :aria-pressed="mode === 'list'" @click="mode = 'list'"><Icon name="list" :size="18" />Danh sách</button>
      <button type="button" :class="{ on: mode === 'calendar' }" :aria-pressed="mode === 'calendar'" @click="mode = 'calendar'"><Icon name="calendar" :size="18" />Lịch</button>
    </div>

    <template v-if="mode === 'list'">
      <div class="search"><Icon name="search" :size="20" /><input v-model="query" class="input" type="search" aria-label="Tìm giao dịch" placeholder="Tìm ghi chú, thẻ, số tiền"></div>
      <p v-if="!groups.length" class="empty">{{ query ? 'Không có giao dịch phù hợp.' : 'Sổ còn trống.' }}</p>
      <section v-for="group in groups" :key="group.key" class="section">
        <div class="section-head muted"><b>{{ dayTitle(group.key, todayKey) }}</b><b>{{ signed(netByDay.get(group.key)) }}</b></div>
        <div class="card list"><EntryRow v-for="row in group.rows" :key="row.id" :row="row" /></div>
      </section>
      <button v-if="matches.length > limit" type="button" class="btn" @click="limit += 50">Xem thêm</button>
    </template>

    <template v-else>
      <div class="month-nav">
        <button type="button" class="icon-btn filled" aria-label="Tháng trước" @click="moveCalendar(-1)"><Icon name="left" /></button>
        <b>{{ calendarTitle }}</b>
        <button type="button" class="icon-btn filled" aria-label="Tháng sau" :disabled="!calendarCanNext" @click="moveCalendar(1)"><Icon name="right" /></button>
      </div>
      <div class="calendar">
        <span v-for="weekday in calendarWeekdays" :key="weekday" class="muted">{{ weekday }}</span>
        <span v-for="n in calendarCells[0]?.firstDay || 0" :key="`empty-${n}`"></span>
        <button v-for="cell in calendarCells" :key="cell.key" type="button" :class="{ today: cell.key === todayKey }" :disabled="!cell.rows.length" @click="selectedDay = cell.key">
          <b>{{ cell.dayNumber }}</b>
          <small v-if="cell.income" class="pos">+{{ fmt(cell.income) }}</small>
          <small v-if="cell.expense" class="neg">−{{ fmt(cell.expense) }}</small>
        </button>
      </div>
    </template>

    <Sheet v-if="selectedDay" :title="dayTitle(selectedDay, todayKey)" @close="selectedDay = null">
      <div class="card list"><EntryRow v-for="row in dayRows" :key="row.id" :row="row" /><p v-if="!dayRows.length" class="empty">Không còn giao dịch.</p></div>
    </Sheet>
  </main>
</template>
