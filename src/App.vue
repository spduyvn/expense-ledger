<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import Login from './components/Login.vue'
import LedgerHeader from './components/LedgerHeader.vue'
import EntryForm from './components/EntryForm.vue'
import TodayPage from './components/TodayPage.vue'
import HistoryPage from './components/HistoryPage.vue'
import AppDialogs from './components/AppDialogs.vue'
import SettingsModal from './components/SettingsModal.vue'
import DebtManager from './components/DebtManager.vue'
import DebtSchedule from './components/DebtSchedule.vue'
import EventsPage from './components/EventsPage.vue'
import MonthlyReport from './components/MonthlyReport.vue'
import ToastStack from './components/ToastStack.vue'
import EntryEditDialog from './components/EntryEditDialog.vue'
import BudgetPanel from './components/BudgetPanel.vue'
import TrendChart from './components/TrendChart.vue'
import DebtSummary from './components/DebtSummary.vue'
import Icon from './components/Icon.vue'
import { accountTypes, balanceAccountTypes, accountLabel } from './core/accounts'
import { useNotifications } from './core/useNotifications'
import { usePreferences } from './core/usePreferences'
import { useLedgerData } from './core/useLedgerData'
import { useSession } from './core/useSession'
import { useEntries } from './core/useEntries'
import { useTags } from './core/useTags'
import { useDebts } from './core/useDebts'
import { useEvents } from './core/useEvents'
import { useHistory } from './core/useHistory'
import { useMonthlyReport } from './core/useMonthlyReport'
import { useSpendAlert } from './core/useSpendAlert'
import { useBudgets } from './core/useBudgets'
import { useDataExchange } from './core/useDataExchange'

// App.vue chỉ giữ trạng thái của giao diện web; nghiệp vụ nằm trong src/core để bản Android dùng chung.
const isLocalEnvironment = import.meta.env.VITE_APP_ENV === 'local'
const pageSize = 10

const activeView = ref('today')
const navItems = [
  { key: 'today', label: 'Sổ cái', icon: 'book' },
  { key: 'report', label: 'Báo cáo', icon: 'chart' },
  { key: 'events', label: 'Sự kiện', icon: 'flag' }
]
// Lịch sử là chế độ con của Sổ cái.
const section = computed(() => ['report', 'events'].includes(activeView.value) ? activeView.value : 'today')
const todayPage = ref(1)
const detailRows = ref([])
const detailTitle = ref('')
const detailPage = ref(1)
const selectedEntryDetail = ref(null)
const debtManagerOpen = ref(false)
const debtScheduleOpen = ref(false)
const settingsOpen = ref(false)
const dailyInfoOpen = ref(false)
const dailyInfoRef = ref(null)
let dailyInfoTimer

const notifications = useNotifications()
const { toasts, error, actionLoading, notifyError, dismissToast } = notifications

const preferences = usePreferences()
const {
  balancesHidden, hiddenItems, toggleHidden, theme, dayResetTimeZone, moneyUnit, textSize, currentDate,
  loadPreferences, toggleBalances, setTheme, setDayResetTimeZone, setMoneyUnit, setTextSize,
  fmt, isSameUtcDay, fmtTime
} = preferences

const ledger = useLedgerData({ notifications, preferences })
const { entries, tags, events, loading, currentBalance, balancesByAccount, todayRows, dailyBalance, dailyIncome, dailyExpense } = ledger

const { session, authLoading, localAuthError, startSession, stopSession, endSession } = useSession({ isLocalEnvironment, ledger, notifications })

const {
  historyPeriod, historyMode, searchQuery, dateSearchMode, dateFrom, dateTo, currentPage, initCalendar,
  historyRows, dailySummaries, paginatedDailySummaries, dailySummaryPages, dailySummaryRange,
  chartBuckets, chartMax, chartIncomeTotal, chartExpenseTotal,
  calendarCells, calendarWeekdays, calendarTitle, calendarCanNext, moveCalendar, resetDateSearch
} = useHistory({ ledger, preferences, pageSize })

const {
  input, note, selectedAccountType, selectedTag, entryDirection, countsTowardDaily, transferMode, transferAccountType,
  editingBalance, balanceInput, savingBalance, confirmingEntry, editingEntry, frequentSuggestions,
  isEditableEntry, startEdit, closeEdit, saveEdit, applySuggestion,
  submit, startBalanceEdit, cancelBalanceEdit, saveBalance, cancelRemove, confirmRemove
} = useEntries({
  ledger,
  notifications,
  preferences,
  onSaved: () => {
    currentPage.value = 1
    todayPage.value = 1
  }
})

const { tagModalOpen, tagInput, editingTagId, editingTagName, openTagModal, closeTagModal, startTagEdit, cancelTagEdit, submitTag, saveTag, removeTag } = useTags({ ledger, notifications, selectedTag })

const {
  debts, currentDebt, currentLent, currentMonthDebt, nextMonthDebt, debtSchedule,
  createDebt, increaseDebt, submitDebtPayment, editDebt, removeDebt, updateDebtPlan, removeDebtPlan
} = useDebts({ ledger, notifications, preferences, onCreated: closeDebtManager })

const {
  selectedEvent, eventName, eventStart, eventEnd, eventNote, eventAmount, eventEntryNote, eventEntryDate, eventDirection, eventAccountType,
  createEvent, addEventEntry, removeEvent
} = useEvents({ ledger, notifications, preferences })

const { monthlyReport, trend, reportMonthLabel, reportCanMoveNext, moveReportMonth } = useMonthlyReport({ ledger, preferences })

const { spendAlert, setSpendAlert } = useSpendAlert({ ledger, preferences, notifications })

const { budgetsAvailable, budgetProgress, submitBudget, removeBudget } = useBudgets({ ledger, notifications, monthlyReport })

const { exportCsv, exportBackup, importFile } = useDataExchange({ ledger, notifications, preferences })

onMounted(async () => {
  document.addEventListener('keydown', handleKeydown)
  document.addEventListener('pointerdown', handleOutsidePointerDown)
  initCalendar()
  loadPreferences()
  await startSession()
})

onUnmounted(() => {
  stopSession()
  clearTimeout(dailyInfoTimer)
  document.removeEventListener('keydown', handleKeydown)
  document.removeEventListener('pointerdown', handleOutsidePointerDown)
})

async function handleSignOut() {
  settingsOpen.value = false
  await endSession()
}

const todayTotalPages = computed(() => Math.max(1, Math.ceil(todayRows.value.length / pageSize)))
const paginatedTodayRows = computed(() => {
  const start = (todayPage.value - 1) * pageSize
  return todayRows.value.slice(start, start + pageSize)
})
const todayVisibleRange = computed(() => {
  if (!todayRows.value.length) return ''
  const start = (todayPage.value - 1) * pageSize + 1
  const end = Math.min(start + pageSize - 1, todayRows.value.length)
  return `${start}–${end} trên ${todayRows.value.length} giao dịch`
})
watch(todayTotalPages, (pages) => {
  if (todayPage.value > pages) todayPage.value = pages
})

function requestRemove(entry) {
  if (activeView.value !== 'today' || !isSameUtcDay(entry.created_at, new Date())) {
    notifyError('Chỉ có thể xoá giao dịch hôm nay trong tab Hôm nay.')
    return
  }
  confirmingEntry.value = entry
}

function openDebtManager() {
  error.value = ''
  debtManagerOpen.value = true
}

function closeDebtManager() {
  debtManagerOpen.value = false
}

function openDebtSchedule() {
  debtScheduleOpen.value = true
}

function closeDebtSchedule() {
  debtScheduleOpen.value = false
}

function openDetails(rows, title) {
  detailRows.value = rows
  detailTitle.value = title
  detailPage.value = 1
}

function closeDetails() {
  detailRows.value = []
  detailTitle.value = ''
}

function openEntryDetail(row) {
  selectedEntryDetail.value = row
}

function requestRemoveDetail() {
  if (!selectedEntryDetail.value) return
  const entry = selectedEntryDetail.value
  selectedEntryDetail.value = null
  confirmingEntry.value = entry
}

function closeEntryDetail() {
  selectedEntryDetail.value = null
}

const selectedEntryEditable = computed(() => isEditableEntry(selectedEntryDetail.value))

function requestEditDetail() {
  if (!selectedEntryEditable.value) return
  startEdit(selectedEntryDetail.value)
  selectedEntryDetail.value = null
}

function closeDailyInfo() {
  dailyInfoOpen.value = false
  clearTimeout(dailyInfoTimer)
}

function toggleDailyInfo() {
  if (dailyInfoOpen.value) {
    closeDailyInfo()
    return
  }
  dailyInfoOpen.value = true
  clearTimeout(dailyInfoTimer)
  dailyInfoTimer = setTimeout(closeDailyInfo, 3000)
}

function handleOutsidePointerDown(event) {
  if (dailyInfoOpen.value && !dailyInfoRef.value?.contains(event.target)) closeDailyInfo()
}

function handleKeydown(event) {
  if (event.key !== 'Escape') return
  if (dailyInfoOpen.value) closeDailyInfo()
  else if (editingEntry.value) closeEdit()
  else if (selectedEntryDetail.value) closeEntryDetail()
  else if (detailTitle.value) closeDetails()
}

const detailTotalPages = computed(() => Math.max(1, Math.ceil(detailRows.value.length / pageSize)))
const paginatedDetailRows = computed(() => detailRows.value.slice((detailPage.value - 1) * pageSize, detailPage.value * pageSize))
const detailVisibleRange = computed(() => {
  if (!detailRows.value.length) return ''
  const start = (detailPage.value - 1) * pageSize + 1
  return `${start}–${Math.min(start + pageSize - 1, detailRows.value.length)} trên ${detailRows.value.length} giao dịch`
})
</script>

<template>
  <div v-if="authLoading" class="auth-loading">Đang kiểm tra đăng nhập…</div>
  <div v-else-if="localAuthError" class="auth-loading auth-error" role="alert">{{ localAuthError }}</div>
  <Login v-else-if="!session" />
  <div v-else class="app">
    <header class="app-bar">
      <div class="brand"><img class="brand-mark" src="/icon-192.png" alt="" /><span><h1>DMoney</h1><span class="muted">{{ currentDate }}<template v-if="isLocalEnvironment"> · bản thử</template></span></span></div>
      <nav class="main-nav" aria-label="Khu vực ứng dụng">
        <button v-for="item in navItems" :key="item.key" type="button" :class="{ active: section === item.key }" :aria-current="section === item.key ? 'page' : undefined" @click="activeView = item.key"><Icon :name="item.icon" :size="20" />{{ item.label }}</button>
      </nav>
      <button type="button" class="icon-btn settings-btn" aria-label="Mở cài đặt" title="Cài đặt" @click="settingsOpen = true"><Icon name="gear" :size="22" /></button>
    </header>

    <main class="layout" :data-section="section">
      <div class="area-hero">
        <LedgerHeader
          :balances-hidden="balancesHidden"
          :hidden-items="hiddenItems"
          :current-balance="currentBalance"
          :balances-by-account="balancesByAccount"
          :balance-account-types="balanceAccountTypes"
          :format-amount="fmt"
          @toggle-balances="toggleBalances"
          @start-balance-edit="startBalanceEdit"
        />
        <form v-if="editingBalance" class="card balance-form" @submit.prevent="saveBalance">
          <label for="balance-input">Đặt số dư hiện tại của {{ accountLabel(selectedAccountType) }}</label>
          <input
            id="balance-input"
            v-model="balanceInput"
            class="amount-input"
            type="text"
            inputmode="decimal"
            aria-label="Số dư hiện tại"
          />
          <button type="submit" class="save-balance-btn" :disabled="savingBalance || actionLoading.balance">
            {{ savingBalance ? 'Đang lưu…' : 'Lưu số dư' }}
          </button>
          <button type="button" class="cancel-balance-btn" :disabled="savingBalance" @click="cancelBalanceEdit">
            Huỷ
          </button>
          <p class="balance-help">Chênh lệch sẽ được ghi vào sổ để số dư luôn tính luỹ kế.</p>
        </form>
      </div>

      <div class="area-form">
        <EntryForm
          v-model:input="input"
          v-model:note="note"
          v-model:selected-account-type="selectedAccountType"
          v-model:selected-tag="selectedTag"
          v-model:entry-direction="entryDirection"
          v-model:counts-toward-daily="countsTowardDaily"
          v-model:transfer-mode="transferMode"
          v-model:transfer-account-type="transferAccountType"
          :loading="actionLoading.entry"
          :money-unit="moneyUnit"
          :account-types="accountTypes"
          :tags="tags"
          :suggestions="frequentSuggestions"
          :format-amount="fmt"
          @apply-suggestion="applySuggestion"
          @submit="submit"
        />
      </div>

      <div class="area-content">
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <nav v-if="section === 'today'" class="segmented ledger-subtabs" aria-label="Chế độ sổ cái">
          <button type="button" :class="{ active: activeView === 'today' }" @click="activeView = 'today'">Hôm nay</button>
          <button type="button" :class="{ active: activeView === 'history' }" @click="activeView = 'history'">Lịch sử</button>
        </nav>

        <div class="ledger" v-if="!loading">
          <TodayPage
            v-if="activeView === 'today'"
            v-model:page="todayPage"
            :daily-balance="dailyBalance"
            :daily-income="dailyIncome"
            :daily-expense="dailyExpense"
            :today-rows="todayRows"
            :paginated-rows="paginatedTodayRows"
            :total-pages="todayTotalPages"
            :visible-range="todayVisibleRange"
            :page-size="pageSize"
            :format-amount="fmt"
            :format-time="fmtTime"
            :account-label="accountLabel"
            :deleting-entry-id="actionLoading['delete-entry']"
            @request-remove="requestRemove"
            @open-entry-detail="openEntryDetail"
          />


          <HistoryPage
            v-else-if="activeView === 'history'"
            v-model:history-period="historyPeriod"
            v-model:search-query="searchQuery"
            v-model:date-search-mode="dateSearchMode"
            v-model:date-from="dateFrom"
            v-model:date-to="dateTo"
            v-model:current-page="currentPage"
            :entries="entries"
            :history-rows="historyRows"
            :daily-summaries="dailySummaries"
            :paginated-daily-summaries="paginatedDailySummaries"
            :chart-buckets="chartBuckets"
            :chart-max="chartMax"
            :chart-income-total="chartIncomeTotal"
            :chart-expense-total="chartExpenseTotal"
            :daily-summary-pages="dailySummaryPages"
            :daily-summary-range="dailySummaryRange"
            :page-size="pageSize"
            :format-amount="fmt"
            :history-mode="historyMode"
            :calendar-cells="calendarCells"
            :calendar-weekdays="calendarWeekdays"
            :calendar-title="calendarTitle"
            :calendar-can-next="calendarCanNext"
            @reset-date-search="resetDateSearch"
            @open-details="openDetails"
            @update:history-mode="historyMode = $event"
            @move-calendar="moveCalendar"
          />

          <MonthlyReport
            v-else-if="activeView === 'report'"
            :month-label="reportMonthLabel"
            :can-move-next="reportCanMoveNext"
            :report="monthlyReport"
            :format-amount="fmt"
            @move-month="moveReportMonth"
          >
            <section class="card trend-card" aria-labelledby="trend-title">
              <h3 id="trend-title">Xu hướng 6 tháng</h3>
              <TrendChart :trend="trend" :format-amount="fmt" />
            </section>
            <BudgetPanel
              :available="budgetsAvailable"
              :progress="budgetProgress"
              :tags="tags"
              :money-unit="moneyUnit"
              :saving="Boolean(actionLoading.budget)"
              :format-amount="fmt"
              @save="submitBudget"
              @delete="removeBudget"
            />
          </MonthlyReport>

          <EventsPage
            v-else
            v-model:selected-event="selectedEvent"
            v-model:event-name="eventName"
            v-model:event-start="eventStart"
            v-model:event-end="eventEnd"
            v-model:event-note="eventNote"
            v-model:event-amount="eventAmount"
            v-model:event-entry-note="eventEntryNote"
            v-model:event-entry-date="eventEntryDate"
            v-model:event-direction="eventDirection"
            v-model:event-account-type="eventAccountType"
            :events="events"
            :account-types="accountTypes"
            :format-amount="fmt"
            @create-event="createEvent"
            @add-event-entry="addEventEntry"
            @delete-event="removeEvent"
          />

        </div>
        <div v-else class="loading">Đang mở sổ…</div>
      </div>

      <div class="area-debt">
        <DebtSummary
          :balances-hidden="balancesHidden"
          :hidden-items="hiddenItems"
          :current-month-debt="currentMonthDebt"
          :next-month-debt="nextMonthDebt"
          :current-debt="currentDebt"
          :current-lent="currentLent"
          :format-amount="fmt"
          @open-debt-manager="openDebtManager"
          @open-debt-schedule="openDebtSchedule"
        />
      </div>
    </main>

    <AppDialogs
      v-model:tag-input="tagInput"
      v-model:editing-tag-name="editingTagName"
      v-model:detail-page="detailPage"
      :confirming-entry="confirmingEntry"
      :tag-modal-open="tagModalOpen"
      :tags="tags"
      :editing-tag-id="editingTagId"
      :detail-title="detailTitle"
      :paginated-detail-rows="paginatedDetailRows"
      :detail-rows="detailRows"
      :detail-total-pages="detailTotalPages"
      :detail-visible-range="detailVisibleRange"
      :page-size="pageSize"
      :selected-entry-detail="selectedEntryDetail"
      :entry-editable="selectedEntryEditable"
      :balances-hidden="balancesHidden"
      :error="error"
      :format-amount="fmt"
      :money-unit="moneyUnit"
      :format-time="fmtTime"
      :account-label="accountLabel"
      @cancel-remove="cancelRemove"
      @confirm-remove="confirmRemove"
      @close-tag-modal="closeTagModal"
      @submit-tag="submitTag"
      @start-tag-edit="startTagEdit"
      @save-tag="saveTag"
      @cancel-tag-edit="cancelTagEdit"
      @remove-tag="removeTag"
      @close-details="closeDetails"
      @open-entry-detail="openEntryDetail"
      @close-entry-detail="closeEntryDetail"
      @request-remove-detail="requestRemoveDetail"
      @request-edit-detail="requestEditDetail"
    />
    <EntryEditDialog
      v-if="editingEntry"
      :key="editingEntry.id"
      :entry="editingEntry"
      :account-types="accountTypes"
      :tags="tags"
      :money-unit="moneyUnit"
      :time-zone="dayResetTimeZone"
      :saving="Boolean(actionLoading['edit-entry'])"
      @close="closeEdit"
      @save="saveEdit"
    />
    <DebtManager
      :open="debtManagerOpen"
      :debts="debts"
      :balances-hidden="balancesHidden"
      :hidden-items="hiddenItems"
      :format-amount="fmt"
      :money-unit="moneyUnit"
      :error="error"
      @close="closeDebtManager"
      @create="createDebt"
      @increase="increaseDebt"
      @pay="submitDebtPayment"
      @edit="editDebt"
      @delete="removeDebt"
      @save-plan="updateDebtPlan"
      @delete-plan="removeDebtPlan"
    />
    <DebtSchedule
      :open="debtScheduleOpen"
      :schedule="debtSchedule"
      :balances-hidden="balancesHidden"
      :hidden-items="hiddenItems"
      :format-amount="fmt"
      @close="closeDebtSchedule"
    />
    <SettingsModal
      :open="settingsOpen"
      :is-local-environment="isLocalEnvironment"
      :hidden-items="hiddenItems"
      :debts="debts"
      @toggle-hidden="toggleHidden"
      :spend-alert="spendAlert"
      @update:spend-alert="setSpendAlert"
      :theme="theme"
          :day-reset-time-zone="dayResetTimeZone"
          :money-unit="moneyUnit"
      @close="settingsOpen = false"
      @update:theme="setTheme"
          @update:day-reset-time-zone="setDayResetTimeZone"
          @update:money-unit="setMoneyUnit"
      :text-size="textSize"
      :busy="Boolean(actionLoading.import)"
      @update:text-size="setTextSize"
      @export-csv="exportCsv"
      @export-json="exportBackup"
      @import-file="importFile"
      @open-tag-manager="settingsOpen = false; openTagModal()"
      @sign-out="handleSignOut"
    />
    <ToastStack :toasts="toasts" @dismiss="dismissToast" />

  </div>
</template>
