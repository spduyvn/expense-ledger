export function buildMonthlyReport(rows, reportMonth, getDateKey, isCountedTowardDaily) {
  const tags = new Map()
  const incomeTags = new Map()
  const [year, month] = reportMonth.split('-').map(Number)
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const dailyCashflow = Array.from({ length: daysInMonth }, (_, index) => ({
    key: `${reportMonth}-${String(index + 1).padStart(2, '0')}`,
    day: index + 1,
    income: 0,
    expense: 0,
    net: 0
  }))
  const dailyByKey = new Map(dailyCashflow.map((day) => [day.key, day]))
  let income = 0
  let expense = 0

  for (const row of rows) {
    const dayKey = getDateKey(row.created_at)
    if (dayKey.slice(0, 7) !== reportMonth || !isCountedTowardDaily(row)) continue
    const amount = Number(row.amount)
    const day = dailyByKey.get(dayKey)
    if (amount > 0) {
      income += amount
      if (day) day.income += amount
      const name = row.tag || 'Không gắn thẻ'
      incomeTags.set(name, (incomeTags.get(name) || 0) + amount)
    }
    if (amount < 0) {
      const value = Math.abs(amount)
      expense += value
      if (day) day.expense += value
      const name = row.tag || 'Không gắn thẻ'
      tags.set(name, (tags.get(name) || 0) + value)
    }
  }

  for (const day of dailyCashflow) day.net = day.income - day.expense

  const tagExpenses = [...tags.entries()]
    .map(([name, amount]) => ({ name, amount, share: expense ? amount / expense : 0 }))
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'vi'))
  const tagIncomes = [...incomeTags.entries()]
    .map(([name, amount]) => ({ name, amount, share: income ? amount / income : 0 }))
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'vi'))
  return { income, expense, net: income - expense, tagExpenses, tagIncomes, dailyCashflow }
}

const shiftMonth = (month, delta) => {
  const [year, value] = month.split('-').map(Number)
  const date = new Date(Date.UTC(year, value - 1 + delta, 1))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}

/**
 * Xu hướng `count` tháng kết thúc ở `endMonth` và so sánh tháng đó với tháng trước.
 * `tagChanges` liệt kê các thẻ chi biến động nhiều nhất (đồng, có dấu: dương là chi thêm).
 * `averageExpense` là trung bình chi của các tháng trước đó có phát sinh chi, null nếu chưa có.
 */
export function buildTrend(rows, endMonth, count, getDateKey, isCountedTowardDaily) {
  const months = Array.from({ length: count }, (_, index) => ({ month: shiftMonth(endMonth, index - count + 1), income: 0, expense: 0, net: 0, tags: new Map() }))
  const byMonth = new Map(months.map((item) => [item.month, item]))

  for (const row of rows) {
    const bucket = byMonth.get(getDateKey(row.created_at).slice(0, 7))
    if (!bucket || !isCountedTowardDaily(row)) continue
    const amount = Number(row.amount)
    if (amount > 0) bucket.income += amount
    if (amount < 0) {
      bucket.expense -= amount
      const name = row.tag || 'Không gắn thẻ'
      bucket.tags.set(name, (bucket.tags.get(name) || 0) - amount)
    }
  }
  for (const item of months) item.net = item.income - item.expense

  const current = months[months.length - 1]
  const previous = months[months.length - 2]
  const names = new Set([...(current?.tags.keys() || []), ...(previous?.tags.keys() || [])])
  const tagChanges = previous ? [...names]
    .map((name) => {
      const now = current.tags.get(name) || 0
      const before = previous.tags.get(name) || 0
      return { name, current: now, previous: before, delta: now - before }
    })
    .filter((item) => item.delta !== 0)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.name.localeCompare(b.name, 'vi'))
    .slice(0, 5) : []

  const earlier = months.slice(0, -1).filter((item) => item.expense > 0)
  const averageExpense = earlier.length ? earlier.reduce((sum, item) => sum + item.expense, 0) / earlier.length : null
  const strip = ({ tags, ...rest }) => rest
  return {
    months: months.map(strip),
    current: current ? strip(current) : null,
    previous: previous ? strip(previous) : null,
    expenseDelta: previous ? current.expense - previous.expense : 0,
    expenseChange: previous && previous.expense > 0 ? (current.expense - previous.expense) / previous.expense : null,
    averageExpense,
    tagChanges
  }
}
