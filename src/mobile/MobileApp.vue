<script setup>
import { computed, nextTick, onMounted, onUnmounted, provide, ref, watch } from 'vue'
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { App as NativeApp } from '@capacitor/app'
import { accountLabel } from '../core/accounts'
import { useNotifications } from '../core/useNotifications'
import { usePreferences } from '../core/usePreferences'
import { useLedgerData } from '../core/useLedgerData'
import { useSession } from '../core/useSession'
import { useEntries } from '../core/useEntries'
import { useTags } from '../core/useTags'
import { useDebts } from '../core/useDebts'
import { useEvents } from '../core/useEvents'
import { useHistory } from '../core/useHistory'
import { useMonthlyReport } from '../core/useMonthlyReport'
import { useBudgets } from '../core/useBudgets'
import { useDataExchange } from '../core/useDataExchange'
import { appKey, closeTopLayer } from './app'
import { readMode, syncBackend } from './local'
import { saveBackupFile } from './backupFile'
import { useReminders } from './useReminders'
import { useSpendAlert } from '../core/useSpendAlert'
import { notifyNow } from './reminders'
import { useWidget } from './useWidget'
import { switchingToSync } from './switching'
import Icon from '../components/Icon.vue'
import Sheet from './components/Sheet.vue'
import EditEntrySheet from './components/EditEntrySheet.vue'
import ToastStack from '../components/ToastStack.vue'
import Overview from './screens/Overview.vue'
import Entries from './screens/Entries.vue'
import Debts from './screens/Debts.vue'
import Report from './screens/Report.vue'
import AddEntry from './screens/AddEntry.vue'
import Settings from './screens/Settings.vue'
import Events from './screens/Events.vue'
import Login from './screens/Login.vue'

const localMode = readMode() === 'local'
// Bản thử đăng nhập ẩn danh vào Supabase; không áp dụng khi dữ liệu nằm trên máy.
const isLocalEnvironment = !localMode && import.meta.env.VITE_APP_ENV === 'local'
const tabs = [
  { key: 'overview', label: 'Tổng quan', icon: 'home', view: Overview },
  { key: 'entries', label: 'Giao dịch', icon: 'list', view: Entries },
  { key: 'debts', label: 'Nợ', icon: 'card', view: Debts },
  { key: 'report', label: 'Báo cáo', icon: 'chart', view: Report }
]
const overlays = { add: AddEntry, settings: Settings, events: Events }

const tab = ref('overview')
const overlay = ref(null)
const detailEntry = ref(null)
const confirmation = ref(null)
const today = ref(new Date())

const notifications = useNotifications()
const preferences = usePreferences()
const ledger = useLedgerData({ notifications, preferences, ...(localMode && { loadErrorMessage: 'Không đọc được dữ liệu trên máy. Đừng xoá dữ liệu app, hãy đóng app rồi mở lại.' }) })
const sessionState = useSession({ isLocalEnvironment, ledger, notifications })
const entryActions = useEntries({ ledger, notifications, preferences, onSaved: () => { if (overlay.value === 'add') overlay.value = null } })

/** Hỏi xác nhận bằng bottom sheet; trả về true khi người dùng đồng ý. */
function confirm(message, { title = 'Xác nhận', okLabel = 'Đồng ý' } = {}) {
  confirmation.value?.resolve(false)
  return new Promise((resolve) => { confirmation.value = { message, title, okLabel, resolve } })
}
function answer(value) {
  confirmation.value?.resolve(value)
  confirmation.value = null
}

const tagActions = useTags({ ledger, notifications, selectedTag: entryActions.selectedTag, confirm: (message) => confirm(message, { title: 'Xoá thẻ?', okLabel: 'Xoá' }) })
const debtActions = useDebts({ ledger, notifications, preferences })
const eventActions = useEvents({ ledger, notifications, preferences, confirm: (message) => confirm(message, { title: 'Xoá sự kiện?', okLabel: 'Xoá' }) })
// Chế độ đồng bộ: theo dõi hàng đợi và tải lại sổ khi server có thay đổi.
const syncStatus = ref(null)
const syncNow = () => { if (!localMode && sessionState.session.value) syncBackend.sync() }
const stopSyncListeners = localMode ? [] : [
  syncBackend.onStatus((status) => { syncStatus.value = status }),
  syncBackend.onChange(() => ledger.load())
]
const history = useHistory({ ledger, preferences, pageSize: 10 })
const report = useMonthlyReport({ ledger, preferences })
const reminderActions = useReminders({ ledger, debts: debtActions.debts, preferences, notifications })
useWidget({ ledger, preferences })
const spendAlertActions = useSpendAlert({ ledger, preferences, notifications, notify: notifyNow })
const budgetActions = useBudgets({ ledger, notifications, monthlyReport: report.monthlyReport, confirm: (message) => confirm(message, { title: 'Xoá ngân sách?', okLabel: 'Xoá' }) })
const dataExchange = useDataExchange({
  ledger,
  notifications,
  preferences,
  confirm: (message) => confirm(message, { title: 'Nhập giao dịch?', okLabel: 'Nhập' }),
  saveFile: async (name, content, mime) => {
    try {
      if (await saveBackupFile(name, content, mime)) notifications.notifySuccess('Đã lưu file')
    } catch {
      notifications.notifyError('Không lưu được file')
    }
  }
})

watch(preferences.isDark, (dark) => {
  if (Capacitor.isNativePlatform()) SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {})
}, { immediate: true })

function openEntry(row) { detailEntry.value = row }

// Sự kiện mở được từ Tổng quan và từ Cài đặt; Back phải quay về đúng nơi đã mở.
let eventsReturnTo = null
function openEvents() {
  eventsReturnTo = overlay.value
  overlay.value = 'events'
}
function closeEvents() { overlay.value = eventsReturnTo }

function editEntry() {
  entryActions.startEdit(detailEntry.value)
  detailEntry.value = null
}

async function deleteEntry() {
  const entry = detailEntry.value
  const accepted = await confirm(`${entry.note || 'Giao dịch không có ghi chú'} · ${preferences.fmt(entry.amount)}. Thao tác này không thể hoàn tác.`, { title: 'Xoá giao dịch?', okLabel: 'Xoá' })
  if (!accepted) return
  detailEntry.value = null
  entryActions.confirmingEntry.value = entry
  await entryActions.confirmRemove()
}

function goBack() {
  if (closeTopLayer()) return
  if (tab.value !== 'overview') tab.value = 'overview'
  else if (Capacitor.isNativePlatform()) NativeApp.exitApp()
}

const onKeydown = (event) => { if (event.key === 'Escape') goBack() }
const nativeListeners = []

onMounted(async () => {
  document.addEventListener('keydown', onKeydown)
  if (Capacitor.isNativePlatform()) {
    nativeListeners.push(await NativeApp.addListener('backButton', goBack))
    // Nút + trên widget mở màn ghi giao dịch (khi app đang chạy hoặc vừa được mở từ widget).
    const openAdd = (url) => { if (url?.startsWith('com.spduyvn.dmoney://add')) overlay.value = 'add' }
    nativeListeners.push(await NativeApp.addListener('appUrlOpen', ({ url }) => openAdd(url)))
    openAdd((await NativeApp.getLaunchUrl())?.url)
    // App Android có thể ở nền nhiều ngày: tải lại để "Hôm nay" và số liệu không bị cũ.
    nativeListeners.push(await NativeApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) return
      today.value = new Date()
      if (!sessionState.session.value) return
      reminderActions.refresh()
      ledger.load()
      syncNow()
    }))
  }
  history.historyPeriod.value = 'day'
  preferences.loadPreferences()
  history.initCalendar()
  await nextTick()
  window.addEventListener('online', syncNow)
  // Đang dở việc chuyển sang đồng bộ (ví dụ vừa mở lại từ link đăng nhập).
  if (localMode && switchingToSync()) overlay.value = 'settings'
  await sessionState.startSession()
  syncNow()
})

onUnmounted(() => {
  document.removeEventListener('keydown', onKeydown)
  nativeListeners.forEach((listener) => listener.remove())
  sessionState.stopSession()
  window.removeEventListener('online', syncNow)
  stopSyncListeners.forEach((stop) => stop())
})

provide(appKey, {
  localMode, isLocalEnvironment, syncStatus, tab, overlay, today, openEntry, openEvents, closeEvents, confirm,
  notifications, preferences, ledger, sessionState, entryActions, tagActions, debtActions, eventActions, history, report, budgetActions, dataExchange, reminderActions, spendAlertActions
})

const { session, authLoading, localAuthError } = sessionState
const { toasts, dismissToast } = notifications
const currentView = computed(() => tabs.find((item) => item.key === tab.value).view)
const { fmt, fmtTime, calendarDateKey } = preferences
</script>

<template>
  <div v-if="authLoading" class="center">Đang mở sổ…</div>
  <div v-else-if="localAuthError" class="center" role="alert">{{ localAuthError }}</div>
  <Login v-else-if="!session" />
  <div v-else class="shell">
    <component :is="currentView" />
    <nav class="tabbar" aria-label="Khu vực ứng dụng">
      <template v-for="(item, index) in tabs" :key="item.key">
        <button v-if="index === 2" type="button" class="tab-add" aria-label="Ghi giao dịch" @click="overlay = 'add'"><span><Icon name="plus" :size="30" /></span></button>
        <button type="button" :class="{ on: tab === item.key }" :aria-current="tab === item.key ? 'page' : undefined" @click="tab = item.key">
          <Icon :name="item.icon" :size="24" />{{ item.label }}
        </button>
      </template>
    </nav>

    <component :is="overlays[overlay]" v-if="overlay" />

    <Sheet v-if="detailEntry" title="Chi tiết giao dịch" @close="detailEntry = null">
      <p class="amount-display" :class="detailEntry.amount < 0 ? 'neg' : 'pos'">{{ detailEntry.amount < 0 ? '' : '+' }}{{ fmt(detailEntry.amount) }}</p>
      <div class="card stack">
        <div class="line"><span class="muted">Ghi chú</span><span>{{ detailEntry.note || 'Không có ghi chú' }}</span></div>
        <div class="line"><span class="muted">Thời gian</span><span>{{ fmtTime(detailEntry.created_at) }} · {{ calendarDateKey(detailEntry.created_at).split('-').reverse().join('/') }}</span></div>
        <div class="line"><span class="muted">Nguồn tiền</span><span>{{ accountLabel(detailEntry.account_type) }}</span></div>
        <div v-if="detailEntry.tag" class="line"><span class="muted">Thẻ</span><span>{{ detailEntry.tag }}</span></div>
      </div>
      <button v-if="entryActions.isEditableEntry(detailEntry)" type="button" class="btn block" @click="editEntry">Sửa giao dịch</button>
      <button type="button" class="btn danger block" @click="deleteEntry">Xoá giao dịch</button>
    </Sheet>
  </div>

  <EditEntrySheet v-if="entryActions.editingEntry.value" :key="entryActions.editingEntry.value.id" />

  <Sheet v-if="confirmation" :title="confirmation.title" @close="answer(false)">
    <p>{{ confirmation.message }}</p>
    <div class="actions">
      <button type="button" class="btn" @click="answer(false)">Huỷ</button>
      <button type="button" class="btn primary" @click="answer(true)">{{ confirmation.okLabel }}</button>
    </div>
  </Sheet>

  <ToastStack :toasts="toasts" @dismiss="dismissToast" />
</template>
