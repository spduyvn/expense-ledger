import { parseSignedMoney } from './money.js'

const AMOUNT_TOKEN = /^[+-]?\d[\d.,]*(?:k|đ|d|tr)?$/i

function tokenToAmount(token, unit) {
  const sign = token.startsWith('-') ? -1 : token.startsWith('+') ? 1 : 0
  const body = token.replace(/^[+-]/, '')
  let amount
  if (/tr$/i.test(body)) {
    // 1tr = 1.000.000 đ; dấu phẩy/chấm là phần thập phân (1,5tr = 1.500.000 đ).
    amount = Math.round(Number(body.replace(/tr$/i, '').replace(',', '.')) * 1000000)
  } else {
    amount = parseSignedMoney(body.replace(/d$/i, 'đ'), unit)
  }
  if (!Number.isFinite(amount) || !amount) return null
  return { amount: Math.abs(amount), direction: sign }
}

/**
 * Tách "50k cà phê", "cà phê 50k", "+30k lương", "-25000 xăng" thành số tiền, hướng và ghi chú.
 * Số tiền là từ đầu hoặc từ cuối. direction: -1 chi, 1 thu, null nếu không ghi dấu.
 * Trả về null nếu không tìm thấy số tiền hợp lệ.
 */
export function parseQuickEntry(text, unit = 'k') {
  const tokens = String(text ?? '').trim().split(/\s+/).filter(Boolean)
  if (!tokens.length) return null
  const candidates = tokens.length === 1 ? [0] : [0, tokens.length - 1]
  for (const index of candidates) {
    if (!AMOUNT_TOKEN.test(tokens[index])) continue
    const parsed = tokenToAmount(tokens[index], unit)
    if (!parsed) continue
    return {
      amount: parsed.amount,
      direction: parsed.direction || null,
      note: tokens.filter((_, i) => i !== index).join(' ')
    }
  }
  return null
}

function normalize(value) {
  return String(value ?? '').toLocaleLowerCase('vi-VN').trim().replace(/\s+/g, ' ')
}

/** Gợi ý thẻ theo ghi chú: thẻ hay dùng nhất của các giao dịch có cùng ghi chú (hoặc bắt đầu giống). */
export function suggestTag(note, entries) {
  const target = normalize(note)
  if (!target) return null
  const exact = new Map()
  const loose = new Map()
  for (const entry of entries) {
    if (!entry.tag || entry.entry_type !== 'transaction') continue
    const other = normalize(entry.note)
    if (!other) continue
    if (other === target) exact.set(entry.tag, (exact.get(entry.tag) || 0) + 1)
    else if (other.startsWith(target) || target.startsWith(other)) loose.set(entry.tag, (loose.get(entry.tag) || 0) + 1)
  }
  const top = (counts) => [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
  return top(exact) ?? top(loose)
}

/**
 * Các giao dịch lặp lại nhiều nhất (theo ghi chú), kèm số tiền/thẻ/nguồn tiền gần nhất.
 * `entries` sắp xếp mới nhất trước. Bỏ qua điều chỉnh, chuyển tiền và giao dịch không tính ngày
 * (sự kiện, khoản nợ).
 */
export function frequentEntries(entries, limit = 6) {
  const groups = new Map()
  for (const entry of entries) {
    if (entry.entry_type !== 'transaction' || entry.counts_toward_daily === false) continue
    const key = normalize(entry.note)
    if (!key || Number(entry.amount) === 0) continue
    const group = groups.get(key)
    if (group) group.count += 1
    else groups.set(key, { note: entry.note.trim(), amount: Math.abs(Number(entry.amount)), direction: Number(entry.amount) < 0 ? -1 : 1, tag: entry.tag || null, account_type: entry.account_type || 'cash', count: 1 })
  }
  return [...groups.values()]
    .filter((group) => group.count >= 2)
    .sort((a, b) => b.count - a.count || a.note.localeCompare(b.note, 'vi'))
    .slice(0, limit)
}
