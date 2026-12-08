/**
 * Parse a whole-number VND amount; dots/commas/spaces are thousands separators.
 * Với đơn vị k, dấu chấm/phẩy cuối cùng theo sau bởi 1–2 chữ số là phần thập phân (12,5 = 12.500 đ).
 */
export function parseMoney(value, unit = 'vnd') {
  const amount = parseSignedMoney(value, unit)
  return amount !== null && amount > 0 ? amount : null
}

export function parseSignedMoney(value, unit = 'vnd') {
  const rawValue = String(value ?? '').trim().replace(/\s/g, '')
  // Hậu tố "đ" nghĩa là số đồng đầy đủ, kể cả khi đang dùng đơn vị k.
  const isDong = /đ$/i.test(rawValue)
  const hasK = /k$/i.test(rawValue)
  const raw = rawValue.replace(/[kđ]$/i, '')
  if (!raw) return null

  const inThousands = !isDong && (hasK || unit === 'k')
  const decimal = inThousands ? raw.match(/^(.*)[.,](\d{1,2})$/) : null
  const normalized = decimal
    ? `${decimal[1].replace(/[.,]/g, '')}.${decimal[2]}`
    : raw.replace(/[.,]/g, '')
  const amount = Math.round(Number(normalized) * (inThousands ? 1000 : 1))
  return Number.isFinite(amount) ? amount : null
}

/** Điền sẵn ô nhập sao cho parseSignedMoney đọc lại đúng số đồng ban đầu. */
export function toMoneyInput(value, unit = 'vnd') {
  const amount = Number(value) || 0
  if (unit !== 'k') return String(amount)
  // Đơn vị k chỉ ghi được tối đa 2 số lẻ; số lẻ hơn thì điền theo đồng.
  return amount % 10 === 0 ? String(amount / 1000).replace('.', ',') : `${amount}đ`
}

export function formatMoney(value, unit = 'vnd', locale = 'vi-VN') {
  const amount = Number(value) || 0
  if (unit === 'k') {
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(amount / 1000)}k`
  }
  return new Intl.NumberFormat(locale).format(amount)
}
