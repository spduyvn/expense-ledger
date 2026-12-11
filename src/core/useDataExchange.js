import { buildBackup, entriesToCsv, prepareImport, readImportFile } from '../utils/exchange'
import { addTags, importEntries } from './repository'

const MAX_IMPORT_BYTES = 10 * 1024 * 1024

function downloadFile(filename, content, mime) {
  const url = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Xuất giao dịch ra CSV, sao lưu JSON và nhập lại từ file (chỉ giao dịch độc lập, nhập lại không bị trùng). */
export function useDataExchange({ ledger, notifications, preferences, saveFile = downloadFile, confirm = (message) => window.confirm(message) }) {
  const { entries, tags, events, debtAccounts, debtEntries, debtPlans, debtLedgerEntryIds } = ledger
  const { notifyError, notifySuccess, setActionLoading } = notifications

  async function exportCsv() {
    // BOM để Excel đọc đúng tiếng Việt có dấu.
    await saveFile(`dmoney-giao-dich-${preferences.utcDateKey()}.csv`, `\uFEFF${entriesToCsv(entries.value, debtLedgerEntryIds.value)}`, 'text/csv')
  }

  async function exportBackup() {
    const backup = buildBackup({
      entries: entries.value, tags: tags.value, events: events.value,
      debtAccounts: debtAccounts.value, debtEntries: debtEntries.value, debtPlans: debtPlans.value
    })
    await saveFile(`dmoney-sao-luu-${preferences.utcDateKey()}.json`, JSON.stringify(backup, null, 2), 'application/json')
  }

  async function importFile(file) {
    if (file.size > MAX_IMPORT_BYTES) return notifyError('File quá lớn (tối đa 10 MB).')
    setActionLoading('import', true)
    try {
      let rows
      try {
        rows = readImportFile(file.name, await file.text())
      } catch (e) {
        return notifyError(e.message || 'Không đọc được file.')
      }
      const { valid, skipped } = prepareImport(rows, { existingIds: new Set(entries.value.map((entry) => entry.id)) })
      const skippedTotal = skipped.invalid + skipped.duplicate + skipped.event + skipped.debt
      if (!valid.length) {
        return notifyError(skippedTotal ? `Không có giao dịch mới để nhập (bỏ qua ${skippedTotal} dòng).` : 'File không có giao dịch nào.')
      }
      const details = [
        skipped.duplicate && `${skipped.duplicate} đã có`,
        skipped.invalid && `${skipped.invalid} không hợp lệ`,
        skipped.event && `${skipped.event} thuộc sự kiện`,
        skipped.debt && `${skipped.debt} gắn khoản nợ`
      ].filter(Boolean).join(', ')
      if (!await confirm(`Nhập ${valid.length} giao dịch mới vào sổ?${details ? ` Bỏ qua: ${details}.` : ''}`)) return

      const normalize = (value) => String(value ?? '').toLocaleLowerCase('vi-VN').trim()
      const known = new Set(tags.value.map((tag) => normalize(tag.name)))
      const newTags = [...new Set(valid.map((row) => row.tag).filter((name) => name && !known.has(normalize(name))))]
      if (newTags.length) await addTags(newTags)
      await importEntries(valid)
      await ledger.load()
      notifySuccess(`Đã nhập ${valid.length} giao dịch`)
    } catch (e) {
      notifyError('Nhập dữ liệu thất bại. Một phần dữ liệu có thể đã được thêm; nhập lại cùng file sẽ không tạo bản trùng.')
    } finally {
      setActionLoading('import', false)
    }
  }

  return { exportCsv, exportBackup, importFile }
}
