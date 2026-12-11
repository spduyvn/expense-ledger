import { computed, ref, watch } from 'vue'
import { crossedLimits, defaultSpendAlert, normalizeSpendAlert } from '../utils/spendAlert'

const KEY = 'dmoney-spend-alert'

/** Ngưỡng chi tiêu theo ngày/tháng và cảnh báo khi vừa vượt. `notify` là nơi phát cảnh báo ngoài toast (thông báo hệ thống trên Android). */
export function useSpendAlert({ ledger, preferences, notifications, notify }) {
  const settings = ref({ ...defaultSpendAlert })
  try {
    settings.value = normalizeSpendAlert(JSON.parse(localStorage.getItem(KEY)))
  } catch { /* giữ mặc định */ }

  function setSpendAlert(next) {
    settings.value = normalizeSpendAlert(next)
    try { localStorage.setItem(KEY, JSON.stringify(settings.value)) } catch { /* vẫn áp dụng trong phiên này */ }
  }

  const monthExpense = computed(() => {
    const month = preferences.utcDateKey(new Date()).slice(0, 7)
    return ledger.withBalance.value.reduce((sum, row) => {
      const amount = Number(row.amount)
      return amount < 0 && ledger.isCountedTowardDaily(row) && preferences.utcDateKey(row.created_at).slice(0, 7) === month ? sum - amount : sum
    }, 0)
  })

  // Mốc so sánh chỉ lập sau khi tải xong, để dữ liệu có sẵn khi mở app không bị coi là vừa vượt.
  let baseline = null
  watch([() => ledger.dailyExpense.value, monthExpense, () => ledger.loading.value], ([daily, monthly, loading]) => {
    if (loading) { baseline = null; return }
    const after = { daily, monthly }
    for (const hit of crossedLimits(baseline, after, settings.value)) {
      const text = `Đã chi ${preferences.fmt(hit.spent)} ${hit.label}, vượt ngưỡng ${preferences.fmt(hit.limit)}.`
      notifications.notifyError(text)
      notify?.('Vượt ngưỡng chi tiêu', text)
    }
    baseline = after
  }, { immediate: true })

  return { spendAlert: settings, setSpendAlert }
}
