import { computed, ref } from 'vue'
import { browserTimeZone, dateKey, formatDate, ledgerDateKey } from '../utils/date'
import { formatMoney } from '../utils/money'

/** Lựa chọn hiển thị lưu trên thiết bị, cùng các hàm định dạng phụ thuộc vào chúng. */
export function usePreferences() {
  const balancesHidden = ref(false)
  const appearance = ref('dashboard')
  // Múi giờ của app (tên cũ giữ theo khoá đã lưu). Chưa chọn thì đi theo hệ thống.
  const dayResetTimeZone = ref(browserTimeZone())
  const followsSystemTimeZone = ref(true)
  const dayResetHour = ref(0)
  const moneyUnit = ref('k')

  function loadPreferences() {
    try {
      balancesHidden.value = localStorage.getItem('dmoney-balances-hidden') === 'true'
      const savedAppearance = localStorage.getItem('dmoney-appearance')
      if (['dashboard', 'ledger', 'modern', 'midnight', 'breeze'].includes(savedAppearance)) appearance.value = savedAppearance
      const savedDayResetTimeZone = localStorage.getItem('dmoney-day-reset-time-zone')
      if (savedDayResetTimeZone) {
        dayResetTimeZone.value = savedDayResetTimeZone
        followsSystemTimeZone.value = false
      }
      const savedResetHour = Number(localStorage.getItem('dmoney-day-reset-hour'))
      if (Number.isInteger(savedResetHour) && savedResetHour >= 0 && savedResetHour <= 12) dayResetHour.value = savedResetHour
      const savedMoneyUnit = localStorage.getItem('dmoney-money-unit')
      if (savedMoneyUnit === 'k' || savedMoneyUnit === 'vnd') moneyUnit.value = savedMoneyUnit
    } catch (e) {
      // Giữ trạng thái mặc định nếu trình duyệt chặn localStorage.
    }
  }

  function savePreference(key, value) {
    try {
      localStorage.setItem(key, value)
    } catch (e) {
      // Vẫn áp dụng trong phiên hiện tại nếu localStorage bị chặn.
    }
  }

  function toggleBalances() {
    balancesHidden.value = !balancesHidden.value
    savePreference('dmoney-balances-hidden', String(balancesHidden.value))
  }

  function setAppearance(value) {
    appearance.value = value
    savePreference('dmoney-appearance', value)
  }

  /** Giá trị rỗng nghĩa là đi theo múi giờ hệ thống. */
  function setDayResetTimeZone(value) {
    followsSystemTimeZone.value = !value
    dayResetTimeZone.value = value || browserTimeZone()
    savePreference('dmoney-day-reset-time-zone', value)
  }

  function setDayResetHour(value) {
    dayResetHour.value = Number(value)
    savePreference('dmoney-day-reset-hour', String(dayResetHour.value))
  }

  function setMoneyUnit(value) {
    moneyUnit.value = value
    savePreference('dmoney-money-unit', value)
  }

  const currentDate = computed(() => new Intl.DateTimeFormat('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: dayResetTimeZone.value
  }).format(new Date()))

  function fmt(n) {
    return formatMoney(n, moneyUnit.value)
  }

  // Ngày sổ, dùng cho mọi phép gộp và lọc theo ngày, tuần, tháng.
  function utcDateKey(value) {
    return ledgerDateKey(value, dayResetTimeZone.value, dayResetHour.value)
  }

  // Ngày trên lịch, dùng khi hiện thời điểm thật của một giao dịch.
  function calendarDateKey(value) {
    return dateKey(value, dayResetTimeZone.value)
  }

  function isSameUtcDay(value, date) {
    return utcDateKey(value) === utcDateKey(date)
  }

  function fmtTime(value) {
    return formatDate(value, dayResetTimeZone.value, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    })
  }

  return {
    balancesHidden, appearance, dayResetTimeZone, followsSystemTimeZone, dayResetHour, moneyUnit, currentDate,
    loadPreferences, toggleBalances, setAppearance, setDayResetTimeZone, setDayResetHour, setMoneyUnit,
    fmt, utcDateKey, calendarDateKey, isSameUtcDay, fmtTime
  }
}
