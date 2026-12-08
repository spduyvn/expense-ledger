import { computed } from 'vue'
import { addDebtIncrease, createDebtAccount, deleteDebtAccount, deleteDebtPlan, payDebt, saveDebtPlan, updateDebtAccount } from './repository'

/** Số liệu và thao tác khoản nợ. onCreated chạy sau khi tạo khoản mới. */
export function useDebts({ ledger, notifications, preferences, onCreated = () => {} }) {
  const { debtAccounts, debtEntries, debtPlans, load } = ledger
  const { error, notifyError, notifySuccess } = notifications
  const { utcDateKey } = preferences

  const currentDebtMonth = computed(() => `${utcDateKey(new Date()).slice(0, 7)}-01`)
  const nextDebtMonth = computed(() => {
    const [year, month] = currentDebtMonth.value.slice(0, 7).split('-').map(Number)
    return `${month === 12 ? year + 1 : year}-${String(month === 12 ? 1 : month + 1).padStart(2, '0')}-01`
  })
  const debts = computed(() => {
    const entriesByDebt = new Map()
    const plansByDebt = new Map()
    for (const entry of debtEntries.value) {
      if (!entriesByDebt.has(entry.debt_id)) entriesByDebt.set(entry.debt_id, [])
      entriesByDebt.get(entry.debt_id).push(entry)
    }
    for (const plan of debtPlans.value) {
      if (!plansByDebt.has(plan.debt_id)) plansByDebt.set(plan.debt_id, [])
      plansByDebt.get(plan.debt_id).push(plan)
    }
    return debtAccounts.value.map((account) => {
    const entries = entriesByDebt.get(account.id) || []
    const plans = plansByDebt.get(account.id) || []
    const balance = entries.reduce((total, entry) => total + Number(entry.amount), 0)
    const paidByMonth = entries.filter((entry) => entry.entry_type === 'payment').reduce((result, entry) => {
      const month = String(entry.occurred_at).slice(0, 7)
      result[month] = (result[month] || 0) + Math.abs(Number(entry.amount))
      return result
    }, {})
    const normalizedPlans = plans.map((plan) => {
      const month = String(plan.month).slice(0, 7)
      const amount = Number(plan.planned_amount)
      const paid = paidByMonth[month] || 0
      return { month: plan.month, amount, paid, remaining: Math.max(0, amount - paid) }
    })
    const monthPlanned = normalizedPlans.filter((plan) => plan.month === currentDebtMonth.value).reduce((total, plan) => total + plan.amount, 0)
    const monthPaid = paidByMonth[currentDebtMonth.value.slice(0, 7)] || 0
    const previousPaid = Object.entries(paidByMonth).filter(([month]) => month < currentDebtMonth.value.slice(0, 7)).reduce((total, [, paid]) => total + paid, 0)
    const upcomingDue = normalizedPlans.filter((plan) => plan.month > currentDebtMonth.value).reduce((total, plan) => total + plan.remaining, 0)
    return { ...account, entries, plans: normalizedPlans, balance, monthPlanned, monthPaid, monthRemaining: Math.max(0, monthPlanned - monthPaid), previousPaid, upcomingDue }
    }).filter((debt) => debt.balance > 0)
  })
  const owedDebts = computed(() => debts.value.filter((debt) => debt.debt_type !== 'lent'))
  // Tổng trên toàn bộ dữ liệu khoản nợ, không phụ thuộc vào danh sách đang hiển thị
  // (danh sách `debts` loại các khoản đã tất toán).
  const debtBalances = computed(() => {
    const balances = new Map(debtAccounts.value.map((account) => [account.id, 0]))
    for (const entry of debtEntries.value) {
      balances.set(entry.debt_id, (balances.get(entry.debt_id) || 0) + Number(entry.amount))
    }
    return new Map(debtAccounts.value.map((account) => [account.id, Math.max(0, balances.get(account.id) || 0)]))
  })
  const currentDebt = computed(() => debtAccounts.value
    .filter((account) => account.debt_type !== 'lent')
    .reduce((total, account) => total + (debtBalances.value.get(account.id) || 0), 0))
  const currentLent = computed(() => debtAccounts.value
    .filter((account) => account.debt_type === 'lent')
    .reduce((total, account) => total + (debtBalances.value.get(account.id) || 0), 0))
  const currentMonthDebt = computed(() => owedDebts.value.reduce((total, debt) => total + debt.monthRemaining, 0))
  const nextMonthDebt = computed(() => owedDebts.value.reduce((total, debt) => total + debt.plans
    .filter((plan) => plan.month === nextDebtMonth.value)
    .reduce((subtotal, plan) => subtotal + plan.remaining, 0), 0))
  const debtSchedule = computed(() => {
    const byMonth = new Map()
    for (const debt of owedDebts.value) {
      for (const plan of debt.plans) {
        const month = String(plan.month).slice(0, 7)
        if (month <= currentDebtMonth.value || plan.remaining <= 0) continue
        if (!byMonth.has(month)) byMonth.set(month, { key: month, total: 0, items: [] })
        const summary = byMonth.get(month)
        summary.total += plan.remaining
        summary.items.push({ debtId: debt.id, name: debt.name, amount: plan.remaining })
      }
    }
    return [...byMonth.values()].sort((a, b) => a.key.localeCompare(b.key))
  })

  // Mọi thao tác nợ đều tải lại sổ vì database ghi nhiều bảng cùng lúc.
  async function runDebtAction(action, successMessage, failureMessage, onSuccess) {
    error.value = ''
    try {
      await action()
      await load()
      notifySuccess(successMessage)
      onSuccess?.()
      return true
    } catch (e) {
      notifyError(failureMessage)
      return false
    }
  }

  const createDebt = (payload) => runDebtAction(
    () => createDebtAccount(payload.name, payload.note, payload.amount, payload.plans, payload.debtType, payload.dueDate),
    'Đã tạo khoản nợ', 'Không thể tạo khoản nợ. Vui lòng thử lại.', onCreated)
  const increaseDebt = (payload) => runDebtAction(
    () => addDebtIncrease(payload.debtId, payload.amount, payload.note, payload.plans),
    'Đã ghi phát sinh nợ', 'Không thể ghi phát sinh nợ. Vui lòng thử lại.')
  const submitDebtPayment = (payload) => runDebtAction(
    () => payDebt(payload.debtId, payload.amount, payload.accountType, payload.note),
    'Đã thanh toán nợ', 'Không thể thanh toán nợ. Kiểm tra số dư nợ rồi thử lại.')
  const editDebt = (payload) => runDebtAction(
    () => updateDebtAccount(payload.debtId, payload.name, payload.note),
    'Đã cập nhật khoản nợ', 'Không thể cập nhật khoản nợ. Vui lòng thử lại.')
  const removeDebt = (payload) => runDebtAction(
    () => deleteDebtAccount(payload.debtId),
    'Đã xoá khoản nợ', 'Không thể xoá khoản nợ. Vui lòng thử lại.')
  const updateDebtPlan = (payload) => runDebtAction(
    () => saveDebtPlan(payload.debtId, payload.month, payload.amount),
    'Đã lưu lịch trả', 'Không thể lưu lịch trả. Vui lòng thử lại.')
  const removeDebtPlan = (payload) => runDebtAction(
    () => deleteDebtPlan(payload.debtId, payload.month),
    'Đã xoá lịch trả', 'Không thể xoá lịch trả. Vui lòng thử lại.')

  return {
    debts, currentDebt, currentLent, currentMonthDebt, nextMonthDebt, debtSchedule,
    createDebt, increaseDebt, submitDebtPayment, editDebt, removeDebt, updateDebtPlan, removeDebtPlan
  }
}
