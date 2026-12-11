// Nghiệp vụ ghi sổ khi dữ liệu nằm trên máy. Mỗi hàm làm đúng việc của câu lệnh hoặc RPC
// tương ứng trong supabase_schema.sql; đổi một bên thì phải đổi bên kia.
// Dữ liệu truyền vào được sửa trực tiếp: nơi gọi đưa vào một bản sao và chỉ giữ lại khi không lỗi.

const accountTypes = ['cash', 'bank', 'wallet']
const entryTypes = ['transaction', 'adjustment', 'transfer']

export function emptyData() {
  return { entries: [], tags: [], events: [], debtAccounts: [], debtEntries: [], debtPlans: [], budgets: [] }
}

const defaults = { newId: () => crypto.randomUUID(), now: () => new Date().toISOString() }

function check(condition, message) {
  if (!condition) throw new Error(message)
}

const positive = (value) => Number.isFinite(value) && value > 0
const text = (value) => value ?? null

// Danh sách trả về theo cùng thứ tự với các truy vấn trong src/supabase.js.
const byTime = (column) => (a, b) => Date.parse(b[column]) - Date.parse(a[column]) || a.id.localeCompare(b.id)
export const listEntries = (data, eventId) => data.entries
  .filter((entry) => eventId === undefined || entry.event_id === eventId)
  .sort(byTime('created_at'))
export const listEvents = (data) => [...data.events].sort((a, b) => b.start_date.localeCompare(a.start_date) || a.id.localeCompare(b.id))
export const listTags = (data) => [...data.tags].sort((a, b) => a.name.localeCompare(b.name, 'vi'))
export const listDebtData = (data) => ({
  accounts: [...data.debtAccounts].sort(byTime('created_at')),
  entries: [...data.debtEntries].sort(byTime('occurred_at')),
  plans: [...data.debtPlans].sort((a, b) => a.month.localeCompare(b.month) || a.id.localeCompare(b.id))
})

export function addEntry(data, { amount, note, accountType, tag, entryType = 'transaction', countsTowardDaily = true, eventId = null, createdAt = null, transferId = null }, { newId, now } = defaults) {
  check(Number.isFinite(amount), 'Số tiền không hợp lệ')
  check(accountTypes.includes(accountType), 'Nguồn tiền không hợp lệ')
  check(entryTypes.includes(entryType), 'Loại giao dịch không hợp lệ')
  check(!eventId || data.events.some((event) => event.id === eventId), 'Không tìm thấy sự kiện')
  const entry = {
    id: newId(), amount, note: text(note), account_type: accountType, tag: text(tag), entry_type: entryType,
    counts_toward_daily: countsTowardDaily, event_id: eventId, transfer_id: transferId, created_at: createdAt || now()
  }
  data.entries.push(entry)
  return entry
}

/** Xoá giao dịch; lịch sử nợ trỏ tới nó vẫn còn, chỉ mất liên kết (on delete set null). */
function removeEntries(data, ids) {
  data.entries = data.entries.filter((entry) => !ids.has(entry.id))
  data.debtEntries = data.debtEntries.map((entry) => ids.has(entry.ledger_entry_id) ? { ...entry, ledger_entry_id: null } : entry)
}

export function deleteEntry(data, id) {
  removeEntries(data, new Set([id]))
}

const editableFields = ['amount', 'note', 'account_type', 'tag', 'counts_toward_daily', 'created_at']

/** Sửa giao dịch thường độc lập; điều chỉnh, chuyển tiền, giao dịch sự kiện và khoản nợ phải xoá rồi ghi lại. */
export function updateEntry(data, { id, changes }) {
  const entry = data.entries.find((item) => item.id === id)
  check(entry, 'Không tìm thấy giao dịch')
  check(entry.entry_type === 'transaction' && !entry.event_id && !data.debtEntries.some((debt) => debt.ledger_entry_id === id), 'Giao dịch này không sửa được')
  const next = { ...entry }
  for (const field of editableFields) if (field in changes) next[field] = changes[field] === undefined ? null : changes[field]
  check(Number.isFinite(next.amount) && next.amount !== 0, 'Số tiền không hợp lệ')
  check(accountTypes.includes(next.account_type), 'Nguồn tiền không hợp lệ')
  check(!Number.isNaN(Date.parse(next.created_at)), 'Thời gian không hợp lệ')
  Object.assign(entry, next)
  return entry
}

/** Nhập nhiều giao dịch có sẵn ID; ID đã có thì bỏ qua nên nhập lại không bị trùng. */
export function importEntries(data, { rows }) {
  const known = new Set(data.entries.map((entry) => entry.id))
  for (const row of rows) {
    check(Number.isFinite(row.amount) && accountTypes.includes(row.account_type) && entryTypes.includes(row.entry_type) && !Number.isNaN(Date.parse(row.created_at)) && row.id, 'Dòng nhập không hợp lệ')
    if (known.has(row.id)) continue
    known.add(row.id)
    data.entries.push({ event_id: null, transfer_id: null, note: null, tag: null, counts_toward_daily: true, ...row })
  }
}

export const listBudgets = (data) => [...(data.budgets ??= [])].sort((a, b) => a.tag.localeCompare(b.tag, 'vi'))

/** Đặt hạn mức chi hằng tháng cho một thẻ; có rồi thì cập nhật. */
export function saveBudget(data, { tag, amount, id }, { newId, now } = defaults) {
  check(String(tag ?? '').trim() && positive(amount), 'Ngân sách không hợp lệ')
  const budgets = (data.budgets ??= [])
  const existing = budgets.find((budget) => budget.tag === tag)
  if (existing) existing.monthly_amount = amount
  else budgets.push({ id: id || newId(), tag, monthly_amount: amount, created_at: now() })
}

export function deleteBudget(data, { id }) {
  data.budgets = (data.budgets ??= []).filter((budget) => budget.id !== id)
}

export function addEvent(data, { name, startDate, endDate, note }, { newId, now } = defaults) {
  check(name && startDate && endDate && endDate >= startDate, 'Sự kiện không hợp lệ')
  const event = { id: newId(), name, start_date: startDate, end_date: endDate, note: text(note), created_at: now() }
  data.events.push(event)
  return event
}

export function deleteEvent(data, id) {
  removeEntries(data, new Set(data.entries.filter((entry) => entry.event_id === id).map((entry) => entry.id)))
  data.events = data.events.filter((event) => event.id !== id)
}

/** Bỏ qua tên đã có, chỉ trả về các thẻ vừa tạo. */
export function addTags(data, names, { newId, now } = defaults) {
  const created = []
  for (const name of names) {
    if (data.tags.some((tag) => tag.name === name)) continue
    const tag = { id: newId(), name: String(name), created_at: now() }
    data.tags.push(tag)
    created.push(tag)
  }
  return created
}

export function updateTag(data, { id, name }) {
  const tag = data.tags.find((item) => item.id === id)
  check(tag, 'Không tìm thấy thẻ')
  check(!data.tags.some((item) => item.id !== id && item.name === name), 'Thẻ này đã tồn tại')
  tag.name = name
  return tag
}

export function deleteTag(data, id) {
  data.tags = data.tags.filter((tag) => tag.id !== id)
}

const findDebt = (data, debtId) => data.debtAccounts.find((account) => account.id === debtId)

function addPlans(data, debtId, plans, { newId, now }) {
  for (const plan of plans || []) {
    const month = String(plan.month)
    const amount = Number(plan.amount)
    check(/^\d{4}-\d{2}-01$/.test(month) && positive(amount), 'Lịch trả không hợp lệ')
    const existing = data.debtPlans.find((item) => item.debt_id === debtId && item.month === month)
    if (existing) existing.planned_amount += amount
    else data.debtPlans.push({ id: newId(), debt_id: debtId, month, planned_amount: amount, created_at: now() })
  }
}

function addDebtEntry(data, fields, { newId, now }) {
  const time = now()
  data.debtEntries.push({ id: newId(), ledger_entry_id: null, occurred_at: time, created_at: time, ...fields })
}

export function createDebtAccount(data, { name, note, openingAmount, plans, debtType = 'owed', dueDate = null }, deps = defaults) {
  const trimmed = String(name ?? '').trim()
  check(trimmed && positive(openingAmount) && ['owed', 'lent'].includes(debtType), 'Thông tin khoản nợ không hợp lệ')
  const lent = debtType === 'lent'
  const debtId = deps.newId()
  data.debtAccounts.push({ id: debtId, name: trimmed, note: text(note), debt_type: debtType, due_date: dueDate || null, created_at: deps.now(), closed_at: null })
  // Cho vay là tiền thật rời khỏi Tài khoản nên có dòng trong sổ.
  const ledgerEntry = lent
    ? addEntry(data, { amount: -openingAmount, note: note ?? `Cho vay: ${trimmed}`, accountType: 'bank' }, deps)
    : null
  addDebtEntry(data, { debt_id: debtId, amount: openingAmount, entry_type: 'opening', note: note ?? (lent ? 'Cho vay ban đầu' : 'Dư nợ ban đầu'), ledger_entry_id: ledgerEntry?.id ?? null }, deps)
  addPlans(data, debtId, plans, deps)
  return debtId
}

export function addDebtIncrease(data, { debtId, amount, note, plans }, deps = defaults) {
  check(positive(amount) && findDebt(data, debtId), 'Khoản nợ hoặc số tiền không hợp lệ')
  addDebtEntry(data, { debt_id: debtId, amount, entry_type: 'increase', note: text(note) }, deps)
  addPlans(data, debtId, plans, deps)
}

export function payDebt(data, { debtId, amount, accountType, note }, deps = defaults) {
  const debt = findDebt(data, debtId)
  const history = data.debtEntries.filter((entry) => entry.debt_id === debtId)
  const balance = history.reduce((total, entry) => total + Number(entry.amount), 0)
  check(positive(amount) && debt && history.length && amount <= balance, 'Số tiền trả không hợp lệ')
  check(accountTypes.includes(accountType), 'Nguồn tiền không hợp lệ')
  const lent = debt.debt_type === 'lent'
  const ledgerEntry = addEntry(data, {
    amount: lent ? amount : -amount,
    note: note ?? `${lent ? 'Thu hồi khoản vay: ' : 'Trả nợ: '}${debt.name}`,
    accountType,
    tag: lent ? null : 'Trả nợ'
  }, deps)
  addDebtEntry(data, { debt_id: debtId, amount: -amount, entry_type: 'payment', note: note ?? `${lent ? 'Thu hồi: ' : 'Thanh toán: '}${debt.name}`, ledger_entry_id: ledgerEntry.id }, deps)
}

export function updateDebtAccount(data, { debtId, name, note }) {
  const trimmed = String(name ?? '').trim()
  check(trimmed, 'Tên khoản nợ không hợp lệ')
  const debt = findDebt(data, debtId)
  check(debt, 'Không tìm thấy khoản nợ')
  debt.name = trimmed
  debt.note = text(note)
}

export function deleteDebtAccount(data, debtId) {
  check(findDebt(data, debtId), 'Không tìm thấy khoản nợ')
  removeEntries(data, new Set(data.debtEntries.filter((entry) => entry.debt_id === debtId && entry.ledger_entry_id).map((entry) => entry.ledger_entry_id)))
  data.debtAccounts = data.debtAccounts.filter((account) => account.id !== debtId)
  data.debtEntries = data.debtEntries.filter((entry) => entry.debt_id !== debtId)
  data.debtPlans = data.debtPlans.filter((plan) => plan.debt_id !== debtId)
}

export function saveDebtPlan(data, { debtId, month, amount }, { newId, now } = defaults) {
  check(positive(amount) && /^\d{4}-\d{2}-01$/.test(month) && findDebt(data, debtId), 'Lịch trả không hợp lệ')
  const existing = data.debtPlans.find((plan) => plan.debt_id === debtId && plan.month === month)
  if (existing) existing.planned_amount = amount
  else data.debtPlans.push({ id: newId(), debt_id: debtId, month, planned_amount: amount, created_at: now() })
}

export function deleteDebtPlan(data, { debtId, month }) {
  const remaining = data.debtPlans.filter((plan) => !(plan.debt_id === debtId && plan.month === month))
  check(remaining.length < data.debtPlans.length, 'Không tìm thấy lịch trả')
  data.debtPlans = remaining
}
