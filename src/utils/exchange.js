// Xuất/nhập dữ liệu sổ: CSV cho giao dịch, JSON cho bản sao lưu đầy đủ.

export const CSV_COLUMNS = ['id', 'created_at', 'amount', 'account_type', 'entry_type', 'tag', 'note', 'counts_toward_daily', 'transfer_id', 'event_id', 'debt_linked']

const ACCOUNT_TYPES = ['cash', 'bank', 'wallet']
const ENTRY_TYPES = ['transaction', 'adjustment', 'transfer']
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function csvCell(value) {
  const text = value === null || value === undefined ? '' : String(value)
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function exportRow(entry, debtLinkedIds) {
  return {
    id: entry.id,
    created_at: entry.created_at,
    amount: Number(entry.amount),
    account_type: entry.account_type || 'cash',
    entry_type: entry.entry_type || 'transaction',
    tag: entry.tag ?? null,
    note: entry.note ?? null,
    counts_toward_daily: entry.counts_toward_daily !== false,
    transfer_id: entry.transfer_id ?? null,
    event_id: entry.event_id ?? null,
    debt_linked: debtLinkedIds.has(entry.id)
  }
}

export function entriesToCsv(entries, debtLinkedIds = new Set()) {
  const lines = [CSV_COLUMNS.join(',')]
  for (const entry of entries) {
    const row = exportRow(entry, debtLinkedIds)
    lines.push(CSV_COLUMNS.map((column) => csvCell(row[column])).join(','))
  }
  return lines.join('\r\n') + '\r\n'
}

/** Đọc CSV (hỗ trợ ô có dấu ngoặc kép, xuống dòng trong ô, BOM) thành mảng đối tượng theo tiêu đề. */
export function parseCsv(text) {
  const source = String(text ?? '').replace(/^﻿/, '')
  const records = []
  let record = []
  let cell = ''
  let quoted = false
  let touched = false

  const endCell = () => { record.push(cell); cell = ''; touched = true }
  const endRecord = () => {
    endCell()
    if (record.some((value) => value !== '')) records.push(record)
    record = []
    touched = false
  }

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]
    if (quoted) {
      if (char === '"') {
        if (source[index + 1] === '"') { cell += '"'; index += 1 } else quoted = false
      } else cell += char
    } else if (char === '"') {
      quoted = true
      touched = true
    } else if (char === ',') endCell()
    else if (char === '\r') {
      if (source[index + 1] === '\n') index += 1
      endRecord()
    } else if (char === '\n') endRecord()
    else { cell += char; touched = true }
  }
  if (touched || cell) endRecord()

  if (!records.length) return []
  const header = records[0].map((name) => name.trim().toLowerCase())
  return records.slice(1).map((values) => Object.fromEntries(header.map((name, i) => [name, values[i] ?? ''])))
}

export function buildBackup({ entries, tags, events, debtAccounts, debtEntries, debtPlans }, now = new Date()) {
  const debtLinkedIds = new Set(debtEntries.map((entry) => entry.ledger_entry_id).filter(Boolean))
  return {
    app: 'dmoney',
    version: 1,
    exported_at: now.toISOString(),
    entries: entries.map((entry) => exportRow(entry, debtLinkedIds)),
    tags: tags.map((tag) => tag.name),
    events: events.map(({ entries: _entries, ...event }) => event),
    debt_accounts: debtAccounts,
    debt_entries: debtEntries,
    debt_month_plans: debtPlans
  }
}

/** Nhận nội dung file nhập (CSV hoặc JSON sao lưu) và trả về danh sách dòng thô. */
export function readImportFile(name, text) {
  const isJson = /\.json$/i.test(name) || String(text).trimStart().startsWith('{') || String(text).trimStart().startsWith('[')
  if (!isJson) return parseCsv(text)
  let data
  try {
    data = JSON.parse(text)
  } catch (e) {
    throw new Error('File JSON không hợp lệ')
  }
  const rows = Array.isArray(data) ? data : data?.entries
  if (!Array.isArray(rows)) throw new Error('Không tìm thấy danh sách giao dịch trong file')
  return rows
}

function isTrue(value) {
  return value === true || /^(true|1|yes|có)$/i.test(String(value ?? '').trim())
}

/**
 * Chuẩn hoá và lọc các dòng nhập. Chỉ nhập giao dịch độc lập: giao dịch của sự kiện hoặc
 * gắn với khoản nợ bị bỏ qua vì phần dữ liệu liên quan không được nhập cùng.
 */
export function prepareImport(rows, { existingIds = new Set(), makeId = () => crypto.randomUUID() } = {}) {
  const valid = []
  const skipped = { invalid: 0, duplicate: 0, event: 0, debt: 0 }
  const seen = new Set(existingIds)

  for (const row of rows) {
    const amount = Number(String(row.amount ?? '').trim())
    const createdAt = new Date(String(row.created_at ?? '').trim())
    const accountType = String(row.account_type ?? '').trim() || 'cash'
    const entryType = String(row.entry_type ?? '').trim() || 'transaction'
    const transferId = String(row.transfer_id ?? '').trim() || null
    const providedId = String(row.id ?? '').trim()

    if (!Number.isFinite(amount) || amount === 0 || String(row.amount ?? '').trim() === ''
      || Number.isNaN(createdAt.getTime())
      || !ACCOUNT_TYPES.includes(accountType) || !ENTRY_TYPES.includes(entryType)
      || (entryType === 'transfer' && !transferId)
      || (providedId && !UUID_PATTERN.test(providedId))
      || (transferId && !UUID_PATTERN.test(transferId))) {
      skipped.invalid += 1
      continue
    }
    if (String(row.event_id ?? '').trim()) { skipped.event += 1; continue }
    if (isTrue(row.debt_linked)) { skipped.debt += 1; continue }

    const id = providedId ? providedId.toLowerCase() : makeId()
    if (seen.has(id)) { skipped.duplicate += 1; continue }
    seen.add(id)

    valid.push({
      id,
      created_at: createdAt.toISOString(),
      amount,
      account_type: accountType,
      entry_type: entryType,
      tag: String(row.tag ?? '').trim() || null,
      note: String(row.note ?? '').trim() || null,
      counts_toward_daily: entryType === 'transaction' ? !/^(false|0|no|không)$/i.test(String(row.counts_toward_daily ?? 'true').trim()) : false,
      transfer_id: transferId
    })
  }
  return { valid, skipped }
}
