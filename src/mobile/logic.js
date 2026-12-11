const maxDigits = 12

/** Cập nhật chuỗi số tiền theo phím vừa bấm trên bàn phím của app. */
export function pressKey(current, key, unit) {
  if (key === 'back') return current.slice(0, -1)
  const [, decimals] = current.split(',')
  if (key === ',') {
    if (unit !== 'k' || decimals !== undefined) return current
    return `${current || '0'},`
  }
  if (decimals !== undefined && decimals.length + key.length > 2) return current
  if (current === '' && /^0+$/.test(key)) return current
  const next = current === '0' ? key : current + key
  return next.replace(',', '').length > maxDigits ? current : next
}

/** Hiển thị chuỗi đang nhập, chèn dấu chấm hàng nghìn. */
export function displayAmount(input, unit) {
  const [whole, decimals] = (input || '0').split(',')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${grouped}${decimals === undefined ? '' : `,${decimals}`}${unit === 'k' ? 'k' : ' đ'}`
}

/** Gom giao dịch (đã xếp mới nhất trước) theo ngày, kèm thu chi ròng được tính của ngày. */
export function groupByDay(rows, keyOf, isCounted) {
  const groups = []
  const byKey = new Map()
  for (const row of rows) {
    const key = keyOf(row.created_at)
    if (!byKey.has(key)) {
      byKey.set(key, { key, rows: [], net: 0 })
      groups.push(byKey.get(key))
    }
    const group = byKey.get(key)
    group.rows.push(row)
    if (isCounted(row)) group.net += Number(row.amount)
  }
  return groups
}

export function dayTitle(key, todayKey) {
  const [year, month, day] = key.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  const weekday = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', timeZone: 'UTC' }).format(date)
  const label = `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}`
  if (key === todayKey) return `Hôm nay · ${label}`
  return `${weekday} · ${label}${todayKey.startsWith(`${year}-`) ? '' : `/${year}`}`
}

/** Nhãn ngắn cho trạng thái đồng bộ; rỗng khi không dùng đồng bộ. */
export function syncLabel(status) {
  if (!status) return ''
  if (status.failed) return 'Lỗi đồng bộ'
  if (status.offline) return status.pending ? `Chờ gửi ${status.pending}` : 'Ngoại tuyến'
  if (status.syncing) return 'Đang đồng bộ'
  return status.pending ? `Chờ gửi ${status.pending}` : 'Đã đồng bộ'
}

const operationNames = {
  addEntry: 'Ghi giao dịch', deleteEntry: 'Xoá giao dịch', addEvent: 'Tạo sự kiện', deleteEvent: 'Xoá sự kiện',
  addTags: 'Thêm thẻ', updateTag: 'Đổi tên thẻ', deleteTag: 'Xoá thẻ', createDebtAccount: 'Tạo khoản nợ',
  addDebtIncrease: 'Ghi phát sinh nợ', payDebt: 'Thanh toán nợ', updateDebtAccount: 'Sửa khoản nợ',
  deleteDebtAccount: 'Xoá khoản nợ', saveDebtPlan: 'Lưu lịch trả', deleteDebtPlan: 'Xoá lịch trả',
  updateEntry: 'Sửa giao dịch', importEntries: 'Nhập giao dịch', saveBudget: 'Lưu ngân sách', deleteBudget: 'Xoá ngân sách'
}

/** Mô tả thao tác bị server từ chối để người dùng quyết định giữ hay bỏ. */
export function describeOperation({ name, args }, fmt) {
  const amount = args.amount ?? args.openingAmount
  const subject = args.name ?? args.note ?? args.tag ?? args.names?.join(', ') ?? (args.rows && `${args.rows.length} giao dịch`)
  return [operationNames[name] || name, subject, amount === undefined ? null : fmt(amount)].filter(Boolean).join(' · ')
}

