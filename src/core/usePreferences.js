import { computed, ref } from 'vue'
import { browserTimeZone, dateKey, formatDate, isSameDay } from '../utils/date'
import { formatMoney } from '../utils/money'

/** Lựa chọn hiển thị lưu trên thiết bị, cùng các hàm định dạng phụ thuộc vào chúng. */
export function usePreferences() {
  const balancesHidden = ref(false)
  const appearance = ref('dashboard')
  const dayResetTimeZone = ref(browserTimeZone())
  const moneyUnit = ref('k')

  function loadPreferences() {
    try {
      balancesHidden.value = localStorage.getItem('dmoney-balances-hidden') === 'true'
      const savedAppearance = localStorage.getItem('dmoney-appearance')
      if (['dashboard', 'ledger', 'modern', 'midnight', 'breeze'].includes(savedAppearance)) appearance.value = savedAppearance
      const savedDayResetTimeZone = localStorage.getItem('dmoney-day-reset-time-zone')
      if (savedDayResetTimeZone) dayResetTimeZone.value = savedDayResetTimeZone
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

  function setDayResetTimeZone(value) {
    dayResetTimeZone.value = value
    savePreference('dmoney-day-reset-time-zone', value)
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

  function utcDateKey(value) {
    return dateKey(value, dayResetTimeZone.value)
  }

  function isSameUtcDay(value, date) {
    return isSameDay(value, date, dayResetTimeZone.value)
  }

  function fmtTime(value) {
    return formatDate(value, dayResetTimeZone.value, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    })
  }

  return {
    balancesHidden, appearance, dayResetTimeZone, moneyUnit, currentDate,
    loadPreferences, toggleBalances, setAppearance, setDayResetTimeZone, setMoneyUnit,
    fmt, utcDateKey, isSameUtcDay, fmtTime
  }
}
