import { computed, ref, watch } from 'vue'
import { browserTimeZone, dateKey, formatDate, ledgerDateKey } from '../utils/date'
import { formatMoney } from '../utils/money'
import { isGroupHidden, isKeyHidden, parseHidden, toggleHiddenKey } from '../utils/hiddenItems'

export const textSizes = [{ value: 'sm', label: 'Nhỏ' }, { value: 'md', label: 'Vừa' }, { value: 'lg', label: 'Lớn' }]

/** Lựa chọn hiển thị lưu trên thiết bị, cùng các hàm định dạng phụ thuộc vào chúng. */
export function usePreferences() {
  const balancesHidden = ref(false)
  // Các mục (ví, khoản nợ) được ẩn riêng; xem utils/hiddenItems.js.
  const hiddenItems = ref([])
  const theme = ref('system')
  const darkQuery = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-color-scheme: dark)') : null
  const systemDark = ref(Boolean(darkQuery?.matches))
  const isDark = computed(() => theme.value === 'system' ? systemDark.value : theme.value === 'dark')
  darkQuery?.addEventListener('change', (event) => { systemDark.value = event.matches })
  // Múi giờ của app (tên cũ giữ theo khoá đã lưu). Chưa chọn thì đi theo hệ thống.
  const dayResetTimeZone = ref(browserTimeZone())
  const followsSystemTimeZone = ref(true)
  const dayResetHour = ref(0)
  const moneyUnit = ref('k')
  const textSize = ref('md')

  // tokens.css đổi cỡ chữ gốc theo thuộc tính này, nên mọi đơn vị rem co giãn theo.
  function applyTextSize() {
    if (typeof document !== 'undefined') document.documentElement.dataset.textSize = textSize.value
  }

  watch(isDark, (dark) => {
    if (typeof document !== 'undefined') document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, { immediate: true })

  function loadPreferences() {
    try {
      balancesHidden.value = localStorage.getItem('dmoney-balances-hidden') === 'true'
      hiddenItems.value = parseHidden(localStorage.getItem('dmoney-hidden-items'))
      // Giữ lựa chọn cũ: khoá riêng của Android, hoặc giao diện "Đêm neon" trên web.
      const savedTheme = localStorage.getItem('dmoney-theme') || localStorage.getItem('dmoney-mobile-theme')
      if (['system', 'light', 'dark'].includes(savedTheme)) theme.value = savedTheme
      else if (localStorage.getItem('dmoney-appearance') === 'midnight') theme.value = 'dark'
      const savedDayResetTimeZone = localStorage.getItem('dmoney-day-reset-time-zone')
      if (savedDayResetTimeZone) {
        dayResetTimeZone.value = savedDayResetTimeZone
        followsSystemTimeZone.value = false
      }
      const savedResetHour = Number(localStorage.getItem('dmoney-day-reset-hour'))
      if (Number.isInteger(savedResetHour) && savedResetHour >= 0 && savedResetHour <= 12) dayResetHour.value = savedResetHour
      const savedMoneyUnit = localStorage.getItem('dmoney-money-unit')
      if (savedMoneyUnit === 'k' || savedMoneyUnit === 'vnd') moneyUnit.value = savedMoneyUnit
      const savedTextSize = localStorage.getItem('dmoney-text-size')
      if (textSizes.some((size) => size.value === savedTextSize)) textSize.value = savedTextSize
    } catch (e) {
      // Giữ trạng thái mặc định nếu trình duyệt chặn localStorage.
    }
    applyTextSize()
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

  const isHidden = (key) => isKeyHidden(hiddenItems.value, balancesHidden.value, key)
  const isGroupMasked = (prefix) => isGroupHidden(hiddenItems.value, balancesHidden.value, prefix)

  function setHiddenItems(list) {
    hiddenItems.value = list
    savePreference('dmoney-hidden-items', JSON.stringify(list))
  }

  function toggleHidden(key) {
    setHiddenItems(toggleHiddenKey(hiddenItems.value, key))
  }

  function setTheme(value) {
    theme.value = value
    savePreference('dmoney-theme', value)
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

  function setTextSize(value) {
    textSize.value = value
    applyTextSize()
    savePreference('dmoney-text-size', value)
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
    balancesHidden, hiddenItems, isHidden, isGroupMasked, toggleHidden, setHiddenItems, theme, isDark, dayResetTimeZone, followsSystemTimeZone, dayResetHour, moneyUnit, textSize, currentDate,
    loadPreferences, toggleBalances, setTheme, setDayResetTimeZone, setDayResetHour, setMoneyUnit, setTextSize,
    fmt, utcDateKey, calendarDateKey, isSameUtcDay, fmtTime
  }
}
