export const BUDGET_WARN_RATIO = 0.8

/**
 * Tiến độ ngân sách của một tháng. `tagExpenses` lấy từ báo cáo tháng
 * (đã loại giao dịch không tính vào thu chi ngày), nên khớp với số trong báo cáo.
 */
export function buildBudgetProgress(budgets, tagExpenses) {
  const spentByTag = new Map(tagExpenses.map((item) => [item.name, item.amount]))
  return budgets.map((budget) => {
    const limit = Number(budget.monthly_amount)
    const spent = spentByTag.get(budget.tag) || 0
    const ratio = limit > 0 ? spent / limit : 0
    return {
      id: budget.id,
      tag: budget.tag,
      limit,
      spent,
      remaining: limit - spent,
      ratio,
      status: ratio > 1 ? 'over' : ratio >= BUDGET_WARN_RATIO ? 'warn' : 'ok'
    }
  }).sort((a, b) => b.ratio - a.ratio || a.tag.localeCompare(b.tag, 'vi'))
}
