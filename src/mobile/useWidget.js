import { watch } from 'vue'
import { accountKey } from '../utils/hiddenItems'
import { buildTrend } from '../utils/report'
import { updateWidget, widgetSupported } from './widget'

const MASK = '••••••'

/** Giữ widget màn hình chính khớp với sổ. Mục ẩn riêng bị che hẳn; "Ẩn số dư" thì widget tự che và mở lại được bằng nút con mắt. */
export function useWidget({ ledger, preferences }) {
  if (!widgetSupported) return
  let timer
  const push = () => {
    if (ledger.loading.value) return
    const { fmt, hiddenItems, balancesHidden, utcDateKey } = preferences
    const signed = (value) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${fmt(Math.abs(value))}`
    const account = (type) => hiddenItems.value.includes(accountKey(type)) ? MASK : fmt(ledger.balancesByAccount.value[type])
    const key = utcDateKey(new Date())
    const net = ledger.dailyIncome.value - ledger.dailyExpense.value
    const month = buildTrend(ledger.withBalance.value, key.slice(0, 7), 1, utcDateKey, ledger.isCountedTowardDaily).current
    updateWidget({
      hidden: balancesHidden.value,
      day: `${key.slice(8)}/${key.slice(5, 7)}`,
      // Tổng lộ ra từng ví, nên che khi có ví được ẩn riêng.
      balance: hiddenItems.value.some((item) => item.startsWith('account:')) ? MASK : `${fmt(ledger.currentBalance.value)} ₫`,
      cash: account('cash'),
      bank: account('bank'),
      wallet: account('wallet'),
      income: `+${fmt(ledger.dailyIncome.value)}`,
      expense: `−${fmt(ledger.dailyExpense.value)}`,
      net: signed(net),
      netNegative: net < 0,
      month: `Tháng ${Number(key.slice(5, 7))}`,
      monthExpense: fmt(month.expense),
      monthNet: signed(month.net)
    })
  }
  watch(
    [ledger.entries, ledger.currentBalance, ledger.dailyIncome, ledger.dailyExpense, ledger.loading, preferences.balancesHidden, preferences.hiddenItems, preferences.moneyUnit],
    () => { clearTimeout(timer); timer = setTimeout(push, 500) },
    { immediate: true }
  )
}
