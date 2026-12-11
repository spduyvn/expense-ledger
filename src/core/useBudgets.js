import { computed } from 'vue'
import { buildBudgetProgress } from '../utils/budget'
import { deleteBudget, fetchBudgets, saveBudget } from './repository'

/** Ngân sách chi tiêu hằng tháng theo thẻ; tiến độ tính theo tháng đang xem trong báo cáo. */
export function useBudgets({ ledger, notifications, monthlyReport, confirm = (message) => window.confirm(message) }) {
  const { budgets, budgetsAvailable } = ledger
  const { notifyError, notifySuccess, setActionLoading } = notifications

  const budgetProgress = computed(() => buildBudgetProgress(budgets.value, monthlyReport.value.tagExpenses))

  async function reload() {
    budgets.value = await fetchBudgets()
  }

  async function submitBudget({ tag, amount }) {
    setActionLoading('budget', true)
    try {
      await saveBudget(tag, amount, budgets.value.find((item) => item.tag === tag)?.id)
      await reload()
      notifySuccess('Đã lưu ngân sách')
    } catch (e) {
      notifyError('Không lưu được ngân sách. Thử lại.')
    } finally {
      setActionLoading('budget', false)
    }
  }

  async function removeBudget(item) {
    if (!await confirm(`Xoá ngân sách thẻ “${item.tag}”?`)) return
    setActionLoading('budget', true)
    try {
      await deleteBudget(item.id)
      await reload()
    } catch (e) {
      notifyError('Không xoá được ngân sách. Thử lại.')
    } finally {
      setActionLoading('budget', false)
    }
  }

  return { budgets, budgetsAvailable, budgetProgress, submitBudget, removeBudget }
}
