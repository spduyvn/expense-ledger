<script setup>
import { computed, ref } from 'vue'
import { accountTypes } from '../../core/accounts'
import { accountIcons } from '../../utils/category'
import CategoryIcon from '../../components/CategoryIcon.vue'
import { useApp } from '../app'
import { accountKey } from '../../utils/hiddenItems'
import { syncLabel } from '../logic'
import Icon from '../../components/Icon.vue'
import Sheet from '../components/Sheet.vue'
import EntryRow from '../components/EntryRow.vue'

const { openEvents, localMode, syncStatus, tab, overlay, today, preferences, ledger, entryActions, debtActions, notifications } = useApp()
const { balancesHidden, isHidden, isGroupMasked, isDark, dayResetTimeZone, moneyUnit, toggleBalances, fmt, utcDateKey, calendarDateKey } = preferences
const { loading, entries, events, currentBalance, balancesByAccount, todayRows, dailyIncome, dailyExpense, load } = ledger
const { currentMonthDebt, nextMonthDebt } = debtActions
const { selectedAccountType, editingBalance, balanceInput, savingBalance, startBalanceEdit, saveBalance, cancelBalanceEdit } = entryActions

const dateLabel = computed(() => new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: dayResetTimeZone.value }).format(today.value))
// Trước giờ reset thì số "hôm nay" vẫn là của ngày sổ hôm trước: ghi rõ ngày đó.
const dayName = computed(() => {
  const key = utcDateKey(today.value)
  return key === calendarDateKey(today.value) ? 'Hôm nay' : `Ngày ${key.slice(8)}/${key.slice(5, 7)}`
})
const money = (value, hidden = balancesHidden.value) => hidden ? '••••••' : fmt(value)
const accountHidden = (type) => isHidden(accountKey(type))
const totalHidden = computed(() => isGroupMasked('account:'))
const debtHidden = computed(() => isGroupMasked('debt:'))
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
      <div style="flex: 1; min-width: 0"><p class="muted">{{ dateLabel }}</p><h1>DMoney</h1></div>
      <button v-if="syncText" type="button" class="chip" :class="{ neg: syncStatus.failed }" @click="overlay = 'settings'">{{ syncText }}</button>
      <button type="button" class="icon-btn filled" aria-label="Cài đặt" @click="overlay = 'settings'"><Icon name="gear" /></button>
    </div>

    <section class="hero">
      <div>
        <div class="line"><span class="muted">Tổng số dư</span><button type="button" class="icon-btn" :aria-label="balancesHidden ? 'Hiện số dư' : 'Ẩn số dư'" :aria-pressed="balancesHidden" @click="toggleBalances"><Icon :name="balancesHidden ? 'eyeOff' : 'eye'" :size="22" /></button></div>
        <p class="hero-total">{{ money(currentBalance, totalHidden) }}</p>
      </div>
      <div class="section" style="gap: 8px">
      <p class="muted">{{ dayName }}</p>
      <div class="hero-split">
        <div><i class="income-ink"><Icon name="down" :size="16" /></i><span><span class="muted">Thu</span><b class="income-ink">+{{ fmt(dailyIncome) }}</b></span></div>
        <div><i class="expense-ink"><Icon name="up" :size="16" /></i><span><span class="muted">Chi</span><b class="expense-ink">−{{ fmt(dailyExpense) }}</b></span></div>
      </div>
      </div>
    </section>

    <div class="grid3">
      <button v-for="account in accountTypes" :key="account.value" type="button" class="card account" :aria-label="`${account.label}, chạm để đặt số dư`" @click="adjust(account.value)">
        <CategoryIcon :icon="accountIcons[account.value]" :color="isDark ? '#3f82d6' : '#8a6420'" :size="36" />
        <span class="muted">{{ account.label }}</span>
        <b :class="{ neg: !accountHidden(account.value) && balancesByAccount[account.value] < 0 }">{{ money(balancesByAccount[account.value], accountHidden(account.value)) }}</b>
      </button>
    </div>

    <div class="section">
      <button type="button" class="card nav-card" @click="tab = 'debts'">
        <CategoryIcon icon="card" color="#b4572f" />
        <span class="row-main"><span class="muted">Cần trả tháng này</span><b>{{ money(currentMonthDebt, debtHidden) }}</b><span class="muted">Tháng sau {{ money(nextMonthDebt, debtHidden) }}</span></span>
        <Icon name="right" :size="20" />
      </button>
      <button type="button" class="card nav-card" @click="openEvents">
        <CategoryIcon icon="flag" color="#4f63c8" />
        <span class="row-main"><b>Sự kiện</b><span class="muted">{{ events.length ? `${events.length} sự kiện đang theo dõi` : 'Gom chi phí cho chuyến đi, dịp lễ' }}</span></span>
        <Icon name="right" :size="20" />
      </button>
    </div>

    <section class="section">
      <div class="section-head"><h2>{{ dayName }}</h2><button type="button" class="link-btn" @click="tab = 'entries'">Xem tất cả</button></div>
      <p v-if="loading && !entries.length" class="empty">Đang tải…</p>
      <div v-else-if="!todayRows.length" class="card empty-state">
        <span><Icon name="receipt" :size="28" /></span>
        <b>Chưa có giao dịch</b>
        <p class="muted">Chạm nút + ở dưới để ghi khoản đầu tiên.</p>
        <button v-if="!localMode && !entries.length" type="button" class="link-btn" @click="load">Tải lại dữ liệu</button>
      </div>
      <div v-else class="card list">
        <EntryRow v-for="row in todayRows.slice(0, limit)" :key="row.id" :row="row" />
        <button v-if="todayRows.length > limit" type="button" class="link-btn" @click="limit += 20">Xem thêm</button>
      </div>
    </section>

    <Sheet v-if="editingBalance" :title="`Đặt số dư ${adjusting?.label}`" @close="cancelBalanceEdit">
      <form class="stack" @submit.prevent="saveBalance">
        <label class="field">Số dư hiện tại ({{ moneyUnit === 'k' ? 'nghìn đồng' : 'đồng' }})<input v-model="balanceInput" class="input" type="text" inputmode="decimal"></label>
        <p class="muted">Chênh lệch sẽ được ghi vào sổ để số dư luôn tính luỹ kế.</p>
        <button type="submit" class="btn primary" :disabled="savingBalance">{{ savingBalance ? 'Đang lưu…' : 'Lưu số dư' }}</button>
      </form>
    </Sheet>
  </main>
</template>
