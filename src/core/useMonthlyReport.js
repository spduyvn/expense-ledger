import { computed, ref } from 'vue'
import { buildMonthlyReport, buildTrend } from '../utils/report'

export function useMonthlyReport({ ledger, preferences }) {
  const { withBalance, isCountedTowardDaily } = ledger
  const { utcDateKey } = preferences
  const currentMonth = () => utcDateKey(new Date()).slice(0, 7)

  // Chưa chọn tháng thì theo tháng hiện tại, kể cả khi cài đặt ngày được tải sau.
  const pickedMonth = ref(null)
  const reportMonth = computed(() => pickedMonth.value || currentMonth())
  const monthlyReport = computed(() => buildMonthlyReport(withBalance.value, reportMonth.value, utcDateKey, isCountedTowardDaily))
  // 6 tháng kết thúc ở tháng đang xem, kèm so sánh với tháng trước.
  const trend = computed(() => buildTrend(withBalance.value, reportMonth.value, 6, utcDateKey, isCountedTowardDaily))
  const reportMonthLabel = computed(() => {
    const [year, month] = reportMonth.value.split('-').map(Number)
    return new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(Date.UTC(year, month - 1, 1)))
  })
  const reportCanMoveNext = computed(() => reportMonth.value < currentMonth())

  function moveReportMonth(direction) {
    const [year, month] = reportMonth.value.split('-').map(Number)
    const next = new Date(Date.UTC(year, month - 1 + direction, 1))
    const nextMonth = `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}`
    if (nextMonth <= currentMonth()) pickedMonth.value = nextMonth
  }

  return { monthlyReport, trend, reportMonthLabel, reportCanMoveNext, moveReportMonth }
}
