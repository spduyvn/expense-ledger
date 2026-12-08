<script setup>
import { computed, ref } from 'vue'
import { accountTypes } from '../../core/accounts'
import { useApp } from '../app'
import { syncLabel } from '../logic'
import Icon from '../components/Icon.vue'
import Sheet from '../components/Sheet.vue'
import EntryRow from '../components/EntryRow.vue'

const { openEvents, syncStatus, tab, overlay, today, preferences, ledger, entryActions, debtActions, notifications } = useApp()
const { balancesHidden, dayResetTimeZone, moneyUnit, toggleBalances, fmt, utcDateKey, calendarDateKey } = preferences
const { loading, entries, events, currentBalance, balancesByAccount, todayRows, dailyIncome, dailyExpense, load } = ledger
const { currentMonthDebt, nextMonthDebt } = debtActions
const { selectedAccountType, editingBalance, balanceInput, savingBalance, startBalanceEdit, saveBalance, cancelBalanceEdit } = entryActions

const dateLabel = computed(() => new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: dayResetTimeZone.value }).format(today.value))
// Trước giờ reset thì số "hôm nay" vẫn là của ngày sổ hôm trước: ghi rõ ngày đó.
const dayName = computed(() => {
  const key = utcDateKey(today.value)
  return key === calendarDateKey(today.value) ? 'Hôm nay' : `Ngày ${key.slice(8)}/${key.slice(5, 7)}`
})
const money = (value) => balancesHidden.value ? '••••••' : fmt(value)
const limit = ref(20)
const syncText = computed(() => syncLabel(syncStatus.value))
const adjusting = computed(() => accountTypes.find((account) => account.value === selectedAccountType.value))

function adjust(value) {
  selectedAccountType.value = value
  startBalanceEdit()
}
</script>

<template>
  <main class="screen">
    <div class="title-row">
      <div style="flex: 1"><p class="muted">{{ dateLabel }}</p><h1>DMoney</h1></div>
      <button v-if="syncText" type="button" class="chip" :class="{ neg: syncStatus.failed }" @click="overlay = 'settings'">{{ syncText }}</button>
      <button type="button" class="icon-btn" aria-label="Cài đặt" @click="overlay = 'settings'"><Icon name="gear" /></button>
    </div>

    <section class="hero">
      <div class="line"><span class="muted">Tổng số dư</span><button type="button" class="link-btn" style="color: #f2c46d" @click="toggleBalances">{{ balancesHidden ? 'Hiện' : 'Ẩn' }}</button></div>
      <p class="hero-total">{{ money(currentBalance) }}</p>
      <div class="muted">{{ dayName }} thu <b style="color: #8ee0bd">+{{ fmt(dailyIncome) }}</b> · chi <b style="color: #ffb59a">−{{ fmt(dailyExpense) }}</b></div>
    </section>

    <div class="grid3">
      <button v-for="account in accountTypes" :key="account.value" type="button" class="card" style="border: 0; text-align: left; padding: 12px" :aria-label="`${account.label}, chạm để đặt số dư`" @click="adjust(account.value)">
        <span class="muted">{{ account.label }}</span><br><b :class="{ neg: !balancesHidden && balancesByAccount[account.value] < 0 }">{{ money(balancesByAccount[account.value]) }}</b>
      </button>
    </div>

    <button type="button" class="card line" style="border: 0; text-align: left" @click="tab = 'debts'">
      <span><span class="muted">Cần trả tháng này</span><br><b>{{ money(currentMonthDebt) }}</b></span>
      <span><span class="muted">Tháng sau</span><br><b>{{ money(nextMonthDebt) }}</b></span>
      <span class="link-btn">Xem nợ</span>
    </button>

    <section class="card">
      <div class="line"><h2 style="font-size: var(--fs-body)">Hôm nay</h2><button type="button" class="link-btn" @click="tab = 'entries'">Tất cả</button></div>
      <p v-if="loading && !entries.length" class="empty">Đang tải…</p>
      <p v-else-if="!todayRows.length" class="empty">Hôm nay chưa có giao dịch.</p>
      <EntryRow v-for="row in todayRows.slice(0, limit)" :key="row.id" :row="row" />
      <button v-if="todayRows.length > limit" type="button" class="link-btn" @click="limit += 20">Xem thêm</button>
    </section>

    <button v-if="!loading && !entries.length" type="button" class="btn" @click="load">Tải lại dữ liệu</button>
    <button type="button" class="link-btn" style="align-self: flex-start" @click="openEvents">Sự kiện ({{ events.length }})</button>

    <Sheet v-if="editingBalance" :title="`Đặt số dư ${adjusting?.label}`" @close="cancelBalanceEdit">
      <form class="stack" @submit.prevent="saveBalance">
        <label class="field">Số dư hiện tại ({{ moneyUnit === 'k' ? 'nghìn đồng' : 'đồng' }})<input v-model="balanceInput" class="input" type="text" inputmode="decimal"></label>
        <p class="muted">Chênh lệch sẽ được ghi vào sổ để số dư luôn tính luỹ kế.</p>
        <button type="submit" class="btn primary" :disabled="savingBalance">{{ savingBalance ? 'Đang lưu…' : 'Lưu số dư' }}</button>
      </form>
    </Sheet>
  </main>
</template>
