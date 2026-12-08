import { computed, ref, watch } from 'vue'
import { addDays, monthKey, weekStartKey } from '../utils/date'
import { searchEntries } from '../utils/ledger'
import { accountLabel } from './accounts'

/** Bộ lọc, tìm kiếm, lịch, biểu đồ và phân trang của lịch sử giao dịch. */
export function useHistory({ ledger, preferences, pageSize }) {
  const { withBalance, isCountedTowardDaily } = ledger
  const { dayResetTimeZone, utcDateKey, fmt } = preferences

  // "Tuần này" và "tháng này" tính theo ngày sổ hôm nay.
  const currentMonthKey = () => utcDateKey(new Date()).slice(0, 7)
  const currentWeekStart = () => weekStartKey(`${utcDateKey(new Date())}T12:00:00Z`, 'UTC')

  const historyPeriod = ref('month')
  const historyMode = ref('calendar')
  const calendarAnchorKey = ref('')
  const searchQuery = ref('')
  const dateSearchMode = ref('day')
  const dateFrom = ref('')
  const dateTo = ref('')
  const currentPage = ref(1)

  function initCalendar() {
    calendarAnchorKey.value = utcDateKey(new Date())
  }

  function isInHistoryPeriod(value) {
    const rowKey = utcDateKey(value)
    const today = utcDateKey()

    if (historyPeriod.value === 'day') return true

    if (historyPeriod.value === 'week') {
      return rowKey >= currentWeekStart() && rowKey <= today
    }

    return rowKey.slice(0, 7) === currentMonthKey()
  }

  const filteredRows = computed(() => {
    return searchEntries(withBalance.value, searchQuery.value, { formatAmount: fmt, accountLabel })
  })

  function matchesDateSearch(row) {
    const day = utcDateKey(row.created_at)
    if (dateSearchMode.value === 'day') return !dateFrom.value || day === dateFrom.value
    if (dateFrom.value && day < dateFrom.value) return false
    if (dateTo.value && day > dateTo.value) return false
    return true
  }

  const hasDateSearch = computed(() => Boolean(dateFrom.value || dateTo.value))
  const historyRows = computed(() => filteredRows.value.filter((row) => (
    matchesDateSearch(row) && (hasDateSearch.value ? true : isInHistoryPeriod(row.created_at))
  )))

  const dailySummaries = computed(() => {
    const summaryByDay = new Map()
    for (const row of historyRows.value) {
      const key = utcDateKey(row.created_at)
      if (!summaryByDay.has(key)) {
        summaryByDay.set(key, { key, rows: [], income: 0, expense: 0 })
      }
      const summary = summaryByDay.get(key)
      summary.rows.push(row)
      if (isCountedTowardDaily(row)) {
        if (Number(row.amount) >= 0) summary.income += Number(row.amount)
        else summary.expense += Math.abs(Number(row.amount))
      }
    }
    return [...summaryByDay.values()].map((summary) => ({
      ...summary,
      net: summary.income - summary.expense,
      label: formatDayLabel(summary.key)
    }))
  })

  const chartBuckets = computed(() => {
    const now = new Date()
    let start = utcDateKey(now)
    const buckets = []
    let count = 7
    if (historyPeriod.value !== 'week') {
      const [year, month] = currentMonthKey().split('-').map(Number)
      count = new Date(Date.UTC(year, month, 0)).getUTCDate()
    }
    if (hasDateSearch.value) {
      const firstKey = dateFrom.value || utcDateKey(historyRows.value.at(-1)?.created_at || now)
      const lastKey = dateTo.value || utcDateKey(historyRows.value[0]?.created_at || now)
      const [startYear, startMonth, startDay] = firstKey.split('-').map(Number)
      const [endYear, endMonth, endDay] = lastKey.split('-').map(Number)
      start = `${startYear}-${String(startMonth).padStart(2, '0')}-${String(startDay).padStart(2, '0')}`
      const end = `${endYear}-${String(endMonth).padStart(2, '0')}-${String(endDay).padStart(2, '0')}`
      count = Math.max(1, Math.round((new Date(`${end}T00:00:00Z`) - new Date(`${start}T00:00:00Z`)) / 86400000) + 1)
    } else if (historyPeriod.value === 'week') {
      start = currentWeekStart()
    } else {
      start = `${currentMonthKey()}-01`
    }
    for (let index = 0; index < count; index += 1) {
      const key = addDays(start, index)
      const rows = historyRows.value.filter((row) => utcDateKey(row.created_at) === key)
      const income = rows.filter((row) => isCountedTowardDaily(row) && Number(row.amount) > 0).reduce((sum, row) => sum + Number(row.amount), 0)
      const expense = rows.filter((row) => isCountedTowardDaily(row) && Number(row.amount) < 0).reduce((sum, row) => sum + Math.abs(Number(row.amount)), 0)
      buckets.push({ key, rows, income, expense, label: historyPeriod.value === 'week' ? formatWeekday(key) : String(index + 1) })
    }
    return buckets
  })
  const chartMax = computed(() => Math.max(1, ...chartBuckets.value.flatMap((bucket) => [bucket.income, bucket.expense])))
  const chartIncomeTotal = computed(() => chartBuckets.value.reduce((sum, bucket) => sum + bucket.income, 0))
  const chartExpenseTotal = computed(() => chartBuckets.value.reduce((sum, bucket) => sum + bucket.expense, 0))

  const calendarCells = computed(() => {
    const anchorKey = calendarAnchorKey.value || utcDateKey(new Date())
    const now = new Date(`${anchorKey}T12:00:00Z`)
    let keys = []
    if (historyPeriod.value === 'day') {
      const currentMonth = monthKey(now, dayResetTimeZone.value)
      const [year, month] = currentMonth.split('-').map(Number)
      const days = new Date(Date.UTC(year, month, 0)).getUTCDate()
      keys = Array.from({ length: days }, (_, index) => `${currentMonth}-${String(index + 1).padStart(2, '0')}`)
    } else if (historyPeriod.value === 'week') {
      const start = weekStartKey(now, dayResetTimeZone.value)
      keys = Array.from({ length: 7 }, (_, index) => addDays(start, index))
    } else {
      const year = Number(anchorKey.slice(0, 4))
      keys = Array.from({ length: 12 }, (_, index) => `${year}-${String(index + 1).padStart(2, '0')}`)
    }
    return keys.map((key) => {
      const rows = withBalance.value.filter((row) => {
        const rowKey = utcDateKey(row.created_at)
        return historyPeriod.value === 'month' ? rowKey.startsWith(key) : rowKey === key
      }).filter((row) => matchesDateSearch(row) && (!searchQuery.value || filteredRows.value.some((item) => item.id === row.id)))
      const income = rows.filter((row) => isCountedTowardDaily(row) && Number(row.amount) > 0).reduce((sum, row) => sum + Number(row.amount), 0)
      const expense = rows.filter((row) => isCountedTowardDaily(row) && Number(row.amount) < 0).reduce((sum, row) => sum + Math.abs(Number(row.amount)), 0)
      const [year, month, day] = key.split('-').map(Number)
      const label = historyPeriod.value === 'month' ? new Intl.DateTimeFormat('vi-VN', { month: 'long' }).format(new Date(Date.UTC(year, month - 1, 1))) : (historyPeriod.value === 'week' ? formatWeekday(key) : String(day))
      const firstDay = historyPeriod.value === 'day'
        ? (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7
        : 0
      return { key, label, dayNumber: historyPeriod.value === 'day' ? day : null, rows, income, expense, net: income - expense, isToday: key === anchorKey, firstDay }
    })
  })
  const calendarWeekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
  const calendarTitle = computed(() => {
    const anchor = new Date(`${calendarAnchorKey.value || utcDateKey(new Date())}T12:00:00Z`)
    if (historyPeriod.value === 'month') return String(anchor.getUTCFullYear())
    if (historyPeriod.value === 'week') {
      const start = weekStartKey(anchor, dayResetTimeZone.value)
      return `${formatDayLabel(start)} – ${formatDayLabel(addDays(start, 6))}`
    }
    return new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), 1)))
  })
  const calendarCanNext = computed(() => calendarAnchorKey.value < utcDateKey(new Date()))
  function moveCalendar(direction) {
    const anchor = new Date(`${calendarAnchorKey.value || utcDateKey(new Date())}T12:00:00Z`)
    if (historyPeriod.value === 'month') anchor.setUTCFullYear(anchor.getUTCFullYear() + direction)
    else if (historyPeriod.value === 'week') calendarAnchorKey.value = addDays(calendarAnchorKey.value, direction * 7)
    else anchor.setUTCMonth(anchor.getUTCMonth() + direction)
    if (historyPeriod.value !== 'week') calendarAnchorKey.value = `${anchor.getUTCFullYear()}-${String(anchor.getUTCMonth() + 1).padStart(2, '0')}-01`
    if (calendarAnchorKey.value > utcDateKey(new Date())) calendarAnchorKey.value = utcDateKey(new Date())
  }

  const totalPages = computed(() => Math.max(1, Math.ceil(historyRows.value.length / pageSize)))
  const dailySummaryPages = computed(() => Math.max(1, Math.ceil(dailySummaries.value.length / pageSize)))
  const paginatedDailySummaries = computed(() => dailySummaries.value.slice((currentPage.value - 1) * pageSize, currentPage.value * pageSize))
  const dailySummaryRange = computed(() => {
    if (!dailySummaries.value.length) return ''
    const start = (currentPage.value - 1) * pageSize + 1
    return `${start}–${Math.min(start + pageSize - 1, dailySummaries.value.length)} trên ${dailySummaries.value.length} ngày`
  })

  watch(searchQuery, () => {
    currentPage.value = 1
  })

  watch([dateSearchMode, dateFrom, dateTo], () => {
    currentPage.value = 1
  })

  watch(historyPeriod, () => {
    currentPage.value = 1
  })

  watch(totalPages, (pages) => {
    if (currentPage.value > pages) currentPage.value = pages
  })

  watch(dailySummaryPages, (pages) => {
    if (historyPeriod.value === 'day' && currentPage.value > pages) currentPage.value = pages
  })


  function formatDayLabel(key) {
    const [year, month, day] = key.split('-').map(Number)
    return new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'UTC' })
      .format(new Date(Date.UTC(year, month - 1, day)))
  }

  function formatWeekday(key) {
    const [year, month, day] = key.split('-').map(Number)
    return new Intl.DateTimeFormat('vi-VN', { weekday: 'short', timeZone: 'UTC' })
      .format(new Date(Date.UTC(year, month - 1, day)))
  }

  function resetDateSearch() {
    dateFrom.value = ''
    dateTo.value = ''
  }

  return {
    historyPeriod, historyMode, searchQuery, dateSearchMode, dateFrom, dateTo, currentPage, initCalendar,
    historyRows, dailySummaries, paginatedDailySummaries, dailySummaryPages, dailySummaryRange,
    chartBuckets, chartMax, chartIncomeTotal, chartExpenseTotal,
    calendarCells, calendarWeekdays, calendarTitle, calendarCanNext, moveCalendar, resetDateSearch
  }
}
