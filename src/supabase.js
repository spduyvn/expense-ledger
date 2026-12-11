import { createClient } from '@supabase/supabase-js'
import { fetchAllRows } from './utils/paginate'

// Set these in a .env file at project root (see README):
// VITE_SUPABASE_URL=...
// VITE_SUPABASE_ANON_KEY=...
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  // App Android nhận link đăng nhập qua deep link nên dùng PKCE; web giữ mặc định.
  import.meta.env.MODE === 'android' ? { auth: { flowType: 'pkce', detectSessionInUrl: false } } : undefined
)

export async function signInWithMagicLink(email, redirectTo = window.location.origin) {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: redirectTo
    }
  })
  if (error) throw error
}

export async function signInAnonymously() {
  const { data, error } = await supabase.auth.signInAnonymously()
  if (error) throw error
  return data.session
}

/** Đổi mã trong deep link đăng nhập lấy phiên. */
export async function exchangeAuthCode(code) {
  const { error } = await supabase.auth.exchangeCodeForSession(code)
  if (error) throw error
}

export async function signOut(options) {
  const { error } = await supabase.auth.signOut(options)
  if (error) throw error
}

export async function getSession() {
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  return data.session
}

export function onAuthStateChange(callback) {
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    callback(session, event)
  })
  return data.subscription
}

// Supabase giới hạn số dòng mỗi request nên mọi truy vấn danh sách phải tải theo trang.
// Thêm thứ tự theo id để ranh giới giữa các trang ổn định.
function selectAll(table, orderColumn, ascending, filter = (query) => query) {
  return fetchAllRows((from, to) => filter(supabase.from(table).select('*', { count: 'exact' }))
    .order(orderColumn, { ascending })
    .order('id', { ascending: true })
    .range(from, to))
}

export function fetchEvents() {
  return selectAll('events', 'start_date', false)
}

export async function addEvent(name, startDate, endDate, note) {
  const { data, error } = await supabase.from('events').insert({ name, start_date: startDate, end_date: endDate, note }).select().single()
  if (error) throw error
  return data
}

export async function deleteEvent(id) {
  const { error } = await supabase.from('events').delete().eq('id', id)
  if (error) throw error
}

export function fetchEntries() {
  return selectAll('entries', 'created_at', false)
}

export function fetchEventEntries(eventId) {
  return selectAll('entries', 'created_at', false, (query) => query.eq('event_id', eventId))
}

export async function addEntry(amount, note, accountType, tag, entryType = 'transaction', countsTowardDaily = true, eventId = null, createdAt = null, transferId = null) {
  const { data, error } = await supabase
    .from('entries')
    .insert({ amount, note, account_type: accountType, tag, entry_type: entryType, counts_toward_daily: countsTowardDaily, event_id: eventId, transfer_id: transferId, ...(createdAt ? { created_at: createdAt } : {}) })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateEntry(id, changes) {
  const { data, error } = await supabase.from('entries').update(changes).eq('id', id).select().single()
  if (error) throw error
  return data
}

// Nhập theo lô; id đã có thì bỏ qua nên nhập lại cùng một file không tạo bản trùng.
export async function importEntries(rows) {
  for (let start = 0; start < rows.length; start += 500) {
    const { error } = await supabase
      .from('entries')
      .upsert(rows.slice(start, start + 500), { onConflict: 'id', ignoreDuplicates: true })
    if (error) throw error
  }
}

export async function deleteEntry(id) {
  const { error } = await supabase.from('entries').delete().eq('id', id)
  if (error) throw error
}

export function fetchTags() {
  return selectAll('tags', 'name', true)
}

export async function addTags(names) {
  const { data, error } = await supabase
    .from('tags')
    .upsert(names.map((name) => ({ name })), { onConflict: 'user_id,name', ignoreDuplicates: true })
    .select()
  if (error) throw error
  return data
}

export async function updateTag(id, name) {
  const { data, error } = await supabase
    .from('tags')
    .update({ name })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteTag(id) {
  const { error } = await supabase.from('tags').delete().eq('id', id)
  if (error) throw error
}

export async function fetchDebtData() {
  const [accounts, entries, plans] = await Promise.all([
    selectAll('debt_accounts', 'created_at', false),
    selectAll('debt_entries', 'occurred_at', false),
    selectAll('debt_month_plans', 'month', true)
  ])
  return { accounts, entries, plans }
}

async function callDebtRpc(name, args) {
  const { error } = await supabase.rpc(name, args)
  if (error) throw error
}

export function createDebtAccount(name, note, openingAmount, plans, debtType = 'owed', dueDate = null) {
  return callDebtRpc('create_debt_account', {
    p_name: name,
    p_note: note,
    p_opening_amount: openingAmount,
    p_plans: plans,
    p_debt_type: debtType,
    p_due_date: dueDate
  })
}

export function addDebtIncrease(debtId, amount, note, plans) {
  return callDebtRpc('add_debt_increase', {
    p_debt_id: debtId,
    p_amount: amount,
    p_note: note,
    p_plans: plans
  })
}

export function payDebt(debtId, amount, accountType, note) {
  return callDebtRpc('pay_debt', {
    p_debt_id: debtId,
    p_amount: amount,
    p_account_type: accountType,
    p_note: note
  })
}

export function updateDebtAccount(debtId, name, note) {
  return callDebtRpc('update_debt_account', { p_debt_id: debtId, p_name: name, p_note: note })
}

export function deleteDebtAccount(debtId) {
  return callDebtRpc('delete_debt_account', { p_debt_id: debtId })
}

export function saveDebtPlan(debtId, month, amount) {
  return callDebtRpc('save_debt_plan', { p_debt_id: debtId, p_month: month, p_amount: amount })
}

export function deleteDebtPlan(debtId, month) {
  return callDebtRpc('delete_debt_plan', { p_debt_id: debtId, p_month: month })
}


export function fetchBudgets() {
  return selectAll('budgets', 'tag', true)
}

export async function saveBudget(tag, monthlyAmount) {
  const { data, error } = await supabase
    .from('budgets')
    .upsert({ tag, monthly_amount: monthlyAmount }, { onConflict: 'user_id,tag' })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteBudget(id) {
  const { error } = await supabase.from('budgets').delete().eq('id', id)
  if (error) throw error
}
