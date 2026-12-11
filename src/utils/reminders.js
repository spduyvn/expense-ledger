// Nhắc nhở cục bộ: tính danh sách thông báo cần đặt lịch. Giờ là giờ trên đồng hồ của thiết bị.

export const defaultReminderSettings = { daily: false, dailyTime: '21:00', debts: false }

const MAX_REMINDERS = 60 // Android giới hạn số báo thức đang chờ; chừa dư cho hệ thống.
const DEBT_HOUR = 9
const DAILY_ID = 1000
const DEBT_ID = 2000

const pad = (value) => String(value).padStart(2, '0')

export function localDateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Đọc cài đặt đã lưu, bỏ giá trị sai về mặc định. */
export function normalizeReminderSettings(raw) {
  const settings = raw && typeof raw === 'object' ? raw : {}
  return {
    daily: settings.daily === true,
    dailyTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(settings.dailyTime) ? settings.dailyTime : defaultReminderSettings.dailyTime,
    debts: settings.debts === true
  }
}

function at(dateKey, hour, minute = 0) {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(year, month - 1, day, hour, minute)
}

function addDaysLocal(dateKey, days) {
  const [year, month, day] = dateKey.split('-').map(Number)
  return localDateKey(new Date(year, month - 1, day + days))
}

/**
 * Các thông báo cần đặt, sắp theo thời gian.
 * - Nhắc ghi sổ mỗi ngày trong `days` ngày tới; hôm nay bỏ qua nếu đã có giao dịch (app đặt lại lịch mỗi lần mở).
 * - Nhắc khoản nợ có ngày đến hạn: 9 giờ hôm trước và 9 giờ đúng ngày.
 */
export function buildReminders({ settings, now = new Date(), loggedToday = false, debts = [], formatAmount = String, days = 14 }) {
  const reminders = []
  const today = localDateKey(now)

  if (settings.daily) {
    const [hour, minute] = settings.dailyTime.split(':').map(Number)
    for (let offset = 0; offset < days; offset += 1) {
      if (offset === 0 && loggedToday) continue
      const when = at(addDaysLocal(today, offset), hour, minute)
      if (when > now) reminders.push({ id: DAILY_ID + offset, at: when, kind: 'daily', title: 'Ghi sổ hôm nay', body: 'Hôm nay bạn đã ghi thu chi chưa?' })
    }
  }

  if (settings.debts) {
    const dated = debts.filter((debt) => debt.due_date && Number(debt.balance) > 0).sort((a, b) => String(a.id).localeCompare(String(b.id)))
    dated.forEach((debt, index) => {
      const due = String(debt.due_date).slice(0, 10)
      const lent = debt.debt_type === 'lent'
      const amount = formatAmount(debt.balance)
      const subject = lent ? `Khoản cho vay “${debt.name}”` : `Khoản nợ “${debt.name}”`
      const items = [
        [addDaysLocal(due, -1), `${subject} đến hạn vào ngày mai (${amount}).`],
        [due, `${subject} đến hạn hôm nay (${amount}).`]
      ]
      items.forEach(([key, body], part) => {
        const when = at(key, DEBT_HOUR)
        if (when > now) reminders.push({ id: DEBT_ID + index * 2 + part, at: when, kind: 'debt', title: lent ? 'Đến hạn thu' : 'Đến hạn trả nợ', body })
      })
    })
  }

  return reminders.sort((a, b) => a.at - b.at || a.id - b.id).slice(0, MAX_REMINDERS)
}
