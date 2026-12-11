function partsFor(value, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date(value))
  return Object.fromEntries(parts.filter(({ type }) => type !== 'literal').map(({ type, value: part }) => [type, part]))
}

export function dateKey(value = new Date(), timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const parts = partsFor(value, timeZone)
  return `${parts.year}-${parts.month}-${parts.day}`
}

/**
 * Ngày sổ: khoản ghi trước giờ reset vẫn tính cho ngày hôm trước.
 * resetHour = 0 thì trùng với ngày lịch.
 */
export function ledgerDateKey(value = new Date(), timeZone, resetHour = 0) {
  const key = dateKey(value, timeZone)
  if (!resetHour) return key
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' }).format(new Date(value)))
  return hour < resetHour ? addDays(key, -1) : key
}

export function isSameDay(a, b = new Date(), timeZone) {
  return dateKey(a, timeZone) === dateKey(b, timeZone)
}

export function addDays(key, days) {
  const [year, month, day] = key.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day + days))
  return date.toISOString().slice(0, 10)
}

export function monthKey(value = new Date(), timeZone) {
  return dateKey(value, timeZone).slice(0, 7)
}

export function weekStartKey(value = new Date(), timeZone) {
  const key = dateKey(value, timeZone)
  const [year, month, day] = key.split('-').map(Number)
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay() || 7
  return addDays(key, 1 - weekday)
}

export function formatDate(value, timeZone, options = {}) {
  return new Intl.DateTimeFormat('vi-VN', { ...options, timeZone }).format(new Date(value))
}

export function browserTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Ho_Chi_Minh'
}

function wallClockOffsetMs(timestamp, timeZone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
  }).formatToParts(new Date(timestamp)).filter(({ type }) => type !== 'literal').map(({ type, value }) => [type, Number(value)]))
  const wall = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
  return wall - Math.floor(timestamp / 1000) * 1000
}

/** Ngày giờ ghi trên đồng hồ ở múi giờ đã chọn (YYYY-MM-DD, HH:mm) → thời điểm ISO. */
export function zonedDateTimeToIso(dateText, timeText, timeZone) {
  const [year, month, day] = dateText.split('-').map(Number)
  const [hour, minute] = timeText.split(':').map(Number)
  const wall = Date.UTC(year, month - 1, day, hour, minute)
  const first = wall - wallClockOffsetMs(wall, timeZone)
  return new Date(wall - wallClockOffsetMs(first, timeZone)).toISOString()
}

/** Thời điểm → ngày và giờ:phút theo đồng hồ ở múi giờ đã chọn. */
export function zonedDateTimeParts(value, timeZone) {
  const wall = new Date(new Date(value).getTime() + wallClockOffsetMs(new Date(value).getTime(), timeZone))
  const iso = wall.toISOString()
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) }
}
