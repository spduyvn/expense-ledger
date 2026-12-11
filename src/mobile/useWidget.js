import { watch } from 'vue'
import { updateWidget, widgetSupported } from './widget'

const MASK = '••••••'

/** Giữ widget màn hình chính khớp với sổ; số tiền bị ẩn trong app thì cũng bị che trên widget. */
export function useWidget({ ledger, preferences }) {
  if (!widgetSupported) return
  let timer
  const push = () => {
    if (ledger.loading.value) return
    const { fmt, isHidden, isGroupMasked, balancesHidden } = preferences
    const hidden = balancesHidden.value || isGroupMasked('account:')
    const key = preferences.utcDateKey(new Date())
    updateWidget({
      day: key === preferences.calendarDateKey(new Date()) ? 'Hôm nay' : `Ngày ${key.slice(8)}/${key.slice(5, 7)}`,
      balance: hidden ? MASK : `${fmt(ledger.currentBalance.value)} ₫`,
      income: hidden ? MASK : `+${fmt(ledger.dailyIncome.value)}`,
      expense: hidden ? MASK : `−${fmt(ledger.dailyExpense.value)}`
    })
  }
  watch(
    [ledger.currentBalance, ledger.dailyIncome, ledger.dailyExpense, ledger.loading, preferences.balancesHidden, preferences.hiddenItems, preferences.moneyUnit],
    () => { clearTimeout(timer); timer = setTimeout(push, 500) },
    { immediate: true }
  )
}
