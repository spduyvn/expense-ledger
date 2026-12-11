import { parseMoney, toMoneyInput } from './money.js'
import { zonedDateTimeParts, zonedDateTimeToIso } from './date.js'

/** Giá trị ban đầu của form sửa giao dịch, dùng chung cho web và Android. */
export function entryToForm(entry, unit, timeZone) {
  const { date, time } = zonedDateTimeParts(entry.created_at, timeZone)
  return {
    direction: Number(entry.amount) < 0 ? -1 : 1,
    amountText: toMoneyInput(Math.abs(Number(entry.amount)), unit),
    note: entry.note || '',
    accountType: entry.account_type || 'cash',
    tag: entry.tag || null,
    countsTowardDaily: entry.counts_toward_daily !== false,
    date,
    time
  }
}

/**
 * Kiểm tra form và trả về các cột cần cập nhật, hoặc { error }.
 * Chỉ đổi thời gian khi người dùng sửa ngày/giờ, để giữ nguyên giây của giao dịch gốc.
 */
export function formToChanges(form, initial, unit, timeZone) {
  const amount = parseMoney(form.amountText, unit)
  if (!amount) return { error: 'Nhập số tiền hợp lệ' }
  if (!form.date || !form.time) return { error: 'Chọn ngày và giờ giao dịch' }
  const changes = {
    amount: amount * form.direction,
    note: form.note.trim() || null,
    account_type: form.accountType,
    tag: form.tag,
    counts_toward_daily: form.countsTowardDaily
  }
  if (form.date !== initial.date || form.time !== initial.time) {
    changes.created_at = zonedDateTimeToIso(form.date, form.time, timeZone)
  }
  return { changes }
}
