// File sao lưu của chế độ chỉ trên máy.
import { emptyData } from './localLedger.js'

const FORMAT = 1

export function createBackup(data, exportedAt = new Date().toISOString()) {
  return JSON.stringify({ app: 'dmoney', format: FORMAT, exportedAt, data }, null, 1)
}

const isText = (value) => typeof value === 'string' && value !== ''
const isDate = (value) => isText(value) && !Number.isNaN(Date.parse(value))
const isMoney = (value) => typeof value === 'number' && Number.isFinite(value)
const oneOf = (...allowed) => (value) => allowed.includes(value)

// Chỉ kiểm tra những trường mà app dựa vào để tính toán; trường khác giữ nguyên.
const rules = {
  entries: { id: isText, amount: isMoney, created_at: isDate, account_type: oneOf('cash', 'bank', 'wallet'), entry_type: oneOf('transaction', 'adjustment', 'transfer') },
  tags: { id: isText, name: isText },
  events: { id: isText, name: isText, start_date: isDate, end_date: isDate },
  debtAccounts: { id: isText, name: isText, debt_type: oneOf('owed', 'lent'), created_at: isDate },
  debtEntries: { id: isText, debt_id: isText, amount: isMoney, occurred_at: isDate },
  debtPlans: { id: isText, debt_id: isText, month: isDate, planned_amount: isMoney }
}

/** Đọc file sao lưu. Ném lỗi bằng tiếng Việt để hiện thẳng cho người dùng. */
export function parseBackup(content) {
  let backup
  try {
    backup = JSON.parse(content)
  } catch {
    throw new Error('File này không phải file sao lưu DMoney.')
  }
  if (backup?.app !== 'dmoney' || !backup.data) throw new Error('File này không phải file sao lưu DMoney.')
  if (backup.format !== FORMAT) throw new Error('File sao lưu từ phiên bản khác, app này chưa đọc được.')

  const data = emptyData()
  for (const [name, fields] of Object.entries(rules)) {
    const rows = backup.data[name]
    const valid = Array.isArray(rows) && rows.every((row) => row && Object.entries(fields).every(([field, test]) => test(row[field])))
    if (!valid) throw new Error('File sao lưu bị hỏng hoặc thiếu dữ liệu.')
    data[name] = rows
  }
  // Ngân sách là phần mới nên file sao lưu cũ có thể chưa có.
  data.budgets = Array.isArray(backup.data.budgets) && backup.data.budgets.every((row) => row && isText(row.id) && isText(row.tag) && isMoney(row.monthly_amount)) ? backup.data.budgets : []
  const debtIds = new Set(data.debtAccounts.map((account) => account.id))
  if ([...data.debtEntries, ...data.debtPlans].some((row) => !debtIds.has(row.debt_id))) throw new Error('File sao lưu bị hỏng hoặc thiếu dữ liệu.')
  return { data, exportedAt: backup.exportedAt }
}
