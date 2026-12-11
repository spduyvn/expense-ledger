// Cảnh báo khi chi tiêu vượt ngưỡng do người dùng đặt (0 là tắt). Số tiền tính bằng đồng.
export const defaultSpendAlert = { daily: 0, monthly: 0 }

const limit = (value) => (Number.isFinite(Number(value)) && Number(value) > 0 ? Math.round(Number(value)) : 0)

export function normalizeSpendAlert(raw) {
  const value = raw && typeof raw === 'object' ? raw : {}
  return { daily: limit(value.daily), monthly: limit(value.monthly) }
}

/** Các ngưỡng vừa bị vượt: trước đó chưa quá, bây giờ quá. Lần tải đầu (chưa có `before`) không báo. */
export function crossedLimits(before, after, settings) {
  if (!before) return []
  return [['daily', 'hôm nay'], ['monthly', 'tháng này']]
    .filter(([key]) => settings[key] > 0 && before[key] <= settings[key] && after[key] > settings[key])
    .map(([key, label]) => ({ key, label, limit: settings[key], spent: after[key] }))
}
