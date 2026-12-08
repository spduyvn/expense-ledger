import { computed, ref } from 'vue'
import { browserTimeZone, monthKey } from '../utils/date'
import { buildMonthlyReport } from '../utils/report'

export function useMonthlyReport({ ledger, preferences }) {
  const { withBalance, isCountedTowardDaily } = ledger
  const { dayResetTimeZone, utcDateKey } = preferences

  const reportMonth = ref(monthKey(new Date(), browserTimeZone()))
  const monthlyReport = computed(() => buildMonthlyReport(withBalance.value, reportMonth.value, utcDateKey, isCountedTowardDaily))
  const reportMonthLabel = computed(() => {
    const [year, month] = reportMonth.value.split('-').map(Number)
    return new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(Date.UTC(year, month - 1, 1)))
  })
  const reportCanMoveNext = computed(() => reportMonth.value < monthKey(new Date(), dayResetTimeZone.value))

  function moveReportMonth(direction) {
    const [year, month] = reportMonth.value.split('-').map(Number)
    const next = new Date(Date.UTC(year, month - 1 + direction, 1))
    const nextMonth = `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}`
    if (nextMonth <= monthKey(new Date(), dayResetTimeZone.value)) reportMonth.value = nextMonth
  }

  return { monthlyReport, reportMonthLabel, reportCanMoveNext, moveReportMonth }
}
