<script setup>
import { computed, ref } from 'vue'
import { accountTypes } from '../../core/accounts'
import { useApp, useBackHandler } from '../app'
import Icon from '../../components/Icon.vue'
import Sheet from '../components/Sheet.vue'

const { closeEvents: close, preferences, ledger, eventActions } = useApp()
const { fmt, moneyUnit } = preferences
const { events } = ledger
const { selectedEvent, eventName, eventStart, eventEnd, eventNote, eventAmount, eventEntryNote, eventEntryDate, eventDirection, eventAccountType, createEvent, addEventEntry, removeEvent } = eventActions

const creating = ref(false)
useBackHandler(close)
const current = computed(() => events.value.find((event) => event.id === selectedEvent.value?.id) || null)
const dateLabel = (value) => value.slice(0, 10).split('-').reverse().join('/')

async function create() {
  await createEvent()
  // createEvent chỉ xoá ô tên khi lưu thành công.
  if (!eventName.value) creating.value = false
}
function open(event) {
  selectedEvent.value = event
  eventEntryDate.value = ''
}
</script>

<template>
  <div class="overlay" role="dialog" aria-modal="true" aria-label="Sự kiện">
    <header class="topbar"><button type="button" class="icon-btn" aria-label="Quay lại" @click="close"><Icon name="back" /></button><h1>Sự kiện</h1></header>
    <main class="screen">
      <p v-if="!events.length" class="empty">Tạo sự kiện để gom các khoản của chuyến đi, dự án hoặc dịp đặc biệt.</p>
      <button v-for="event in events" :key="event.id" type="button" class="card stack" style="border: 0; text-align: left; gap: 4px" @click="open(event)">
        <b>{{ event.name }}</b><span class="muted">{{ dateLabel(event.start_date) }} – {{ dateLabel(event.end_date) }} · {{ event.entries?.length || 0 }} giao dịch</span>
      </button>
      <button type="button" class="btn primary" @click="creating = true">Tạo sự kiện</button>
    </main>

    <Sheet v-if="creating" title="Tạo sự kiện" @close="creating = false">
      <form class="stack" @submit.prevent="create">
        <label class="field">Tên sự kiện<input v-model="eventName" class="input" type="text" required></label>
        <div class="grid2"><label class="field">Từ<input v-model="eventStart" class="input" type="date" required></label><label class="field">Đến<input v-model="eventEnd" class="input" type="date" required></label></div>
        <label class="field">Ghi chú<input v-model="eventNote" class="input" type="text" placeholder="Tuỳ chọn"></label>
        <button type="submit" class="btn primary">Tạo</button>
      </form>
    </Sheet>

    <Sheet v-if="current" :title="current.name" @close="selectedEvent = null">
      <p v-if="current.note" class="muted">{{ current.note }}</p>
      <form class="card stack" @submit.prevent="addEventEntry">
        <div class="chips"><button type="button" class="chip" :class="{ on: eventDirection === -1 }" @click="eventDirection = -1">Chi</button><button type="button" class="chip" :class="{ on: eventDirection === 1 }" @click="eventDirection = 1">Thu</button></div>
        <div class="chips"><button v-for="account in accountTypes" :key="account.value" type="button" class="chip" :class="{ on: eventAccountType === account.value }" @click="eventAccountType = account.value">{{ account.label }}</button></div>
        <label class="field">Số tiền ({{ moneyUnit === 'k' ? 'nghìn đồng' : 'đồng' }})<input v-model="eventAmount" class="input" type="text" inputmode="decimal" required></label>
        <label class="field">Ghi chú<input v-model="eventEntryNote" class="input" type="text"></label>
        <label class="field">Ngày<input v-model="eventEntryDate" class="input" type="date" :min="current.start_date" :max="current.end_date" required></label>
        <button type="submit" class="btn primary">Ghi giao dịch</button>
      </form>
      <div class="card">
        <p v-if="!current.entries?.length" class="empty">Sự kiện chưa có giao dịch.</p>
        <div v-for="entry in current.entries" :key="entry.id" class="row">
          <span class="row-main"><span class="row-title">{{ entry.note || 'Không có ghi chú' }}</span><span class="muted">{{ dateLabel(entry.created_at) }}</span></span>
          <b :class="entry.amount < 0 ? 'neg' : 'pos'">{{ entry.amount < 0 ? '' : '+' }}{{ fmt(entry.amount) }}</b>
        </div>
      </div>
      <button type="button" class="btn danger" @click="removeEvent(current)">Xoá sự kiện</button>
    </Sheet>
  </div>
</template>
