// Ẩn số tiền theo từng mục (ví hoặc khoản nợ), bổ sung cho công tắc ẩn toàn bộ.
export const accountKey = (type) => `account:${type}`
export const debtKey = (id) => `debt:${id}`

/** Đọc danh sách đã lưu; dữ liệu hỏng thì coi như chưa ẩn mục nào. */
export function parseHidden(raw) {
  try {
    const list = JSON.parse(raw)
    return Array.isArray(list) ? [...new Set(list.filter((item) => typeof item === 'string' && item))] : []
  } catch {
    return []
  }
}

export function toggleHiddenKey(list, key) {
  return list.includes(key) ? list.filter((item) => item !== key) : [...list, key]
}

/** Một mục bị ẩn khi bật ẩn toàn bộ hoặc chính nó được ẩn. */
export const isKeyHidden = (list, allHidden, key) => allHidden || list.includes(key)

/** Số gộp nhiều mục (tổng số dư, tổng nợ) phải ẩn khi bất kỳ mục nào bị ẩn, nếu không sẽ suy ngược ra được. */
export const isGroupHidden = (list, allHidden, prefix) => allHidden || list.some((item) => item.startsWith(prefix))

/** Bỏ khoá của khoản nợ đã không còn để danh sách không phình mãi. */
export const pruneDebtKeys = (list, debtIds) => list.filter((item) => !item.startsWith('debt:') || debtIds.has(item.slice(5)))
