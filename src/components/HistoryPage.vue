<script setup>
import Icon from './Icon.vue'

defineProps({ entries: { type: Array, required: true }, historyPeriod: { type: String, required: true }, historyMode: { type: String, required: true }, calendarCells: { type: Array, required: true }, calendarWeekdays: { type: Array, required: true }, calendarTitle: { type: String, required: true }, calendarCanNext: { type: Boolean, required: true }, searchQuery: { type: String, required: true }, historyRows: { type: Array, required: true }, dailySummaries: { type: Array, required: true }, formatAmount: { type: Function, required: true } })
defineEmits(['update:history-period', 'update:history-mode', 'update:search-query', 'open-details', 'move-calendar'])
</script>

<template>
  <section class="history-page">
    <div v-if="!entries.length" class="card empty-state"><span class="empty-state-icon"><Icon name="book" :size="28" /></span><strong>Sổ còn trống</strong><p>Ghi giao dịch đầu tiên để bắt đầu theo dõi thu chi của bạn.</p></div>
    <template v-else>
      <div class="history-controls">
        <div class="segmented" role="group" aria-label="Cách xem"><button type="button" :class="{ active: historyMode === 'calendar' }" @click="$emit('update:history-mode', 'calendar')">Dạng lịch</button><button type="button" :class="{ active: historyMode === 'list' }" @click="$emit('update:history-mode', 'list')">Danh sách</button></div>
        <div class="segmented" role="group" aria-label="Khoảng thời gian"><button v-for="period in [['day', 'Ngày'], ['week', 'Tuần'], ['month', 'Tháng']]" :key="period[0]" type="button" :class="{ active: historyPeriod === period[0] }" @click="$emit('update:history-period', period[0])">{{ period[1] }}</button></div>
      </div>
      <label class="search-field"><Icon name="search" :size="20" /><span class="sr-only">Tìm theo ghi chú, thẻ hoặc số tiền</span><input :value="searchQuery" type="search" placeholder="Tìm ghi chú, thẻ hoặc số tiền" @input="$emit('update:search-query', $event.target.value)" /></label>
      <div v-if="historyMode === 'calendar'" class="card calendar">
        <div class="calendar-toolbar"><button type="button" class="icon-btn" aria-label="Khoảng trước" @click="$emit('move-calendar', -1)"><Icon name="left" :size="20" /></button><strong>{{ calendarTitle }}</strong><button type="button" class="icon-btn" aria-label="Khoảng sau" :disabled="!calendarCanNext" @click="$emit('move-calendar', 1)"><Icon name="right" :size="20" /></button></div>
        <div v-if="historyPeriod === 'day'" class="calendar-header"><span v-for="wd in calendarWeekdays" :key="wd">{{ wd }}</span></div>
        <div class="calendar-grid" :class="`calendar-${historyPeriod}`">
          <template v-if="historyPeriod === 'day'"><span v-for="n in calendarCells[0]?.firstDay || 0" :key="`empty-${n}`"></span></template>
          <button v-for="cell in calendarCells" :key="cell.key" type="button" class="calendar-cell" :class="{ today: cell.isToday, 'has-entries': cell.rows.length }" :disabled="!cell.rows.length" @click="$emit('open-details', cell.rows, cell.label)">
            <strong class="day-num">{{ cell.dayNumber || cell.label }}</strong>
            <span v-if="cell.rows.length" class="cell-summary"><small v-if="cell.income" class="pos">+{{ formatAmount(cell.income) }}</small><small v-if="cell.expense" class="neg">−{{ formatAmount(cell.expense) }}</small></span>
          </button>
        </div>
      </div>
      <div v-else-if="dailySummaries.length" class="card list-card"><button v-for="summary in dailySummaries" :key="summary.key" type="button" class="row day-summary-row" @click="$emit('open-details', summary.rows, summary.label)"><span class="row-main"><span class="row-title">{{ summary.label }}</span><span class="row-meta">{{ summary.rows.length }} giao dịch</span></span><span class="row-amount" :class="summary.net < 0 ? 'neg' : 'pos'">{{ summary.net < 0 ? '' : '+' }}{{ formatAmount(summary.net) }}</span><Icon name="right" :size="18" /></button></div>
      <div v-else class="card empty-state"><span class="empty-state-icon"><Icon name="search" :size="28" /></span><strong>Không có giao dịch phù hợp</strong><p>Thử đổi khoảng thời gian hoặc xoá bớt điều kiện tìm kiếm.</p></div>
    </template>
  </section>
</template>
