// Gửi và tải dữ liệu của chế độ đồng bộ. Mọi lệnh ghi đều gửi lại được mà không bị trùng.
import * as api from '../supabase'

async function send(query, { duplicateIsDone = false } = {}) {
  const { error, status } = await query
  if (!error || (duplicateIsDone && error.code === '23505')) return
  // 401, 404 (chưa chạy migration), 408, 429, 5xx và lỗi mạng đều thử lại được.
  const rejected = status >= 400 && status < 500 && ![401, 404, 408, 429].includes(status)
  const message = status === 404 ? 'Database chưa được cập nhật để đồng bộ (chạy lại supabase_schema.sql).'
    : status === 401 ? 'Cần đăng nhập lại.'
      : !status ? 'Không kết nối được, hãy kiểm tra mạng.'
        : error.message
  throw Object.assign(new Error(message), { rejected })
}

const table = (name) => api.supabase.from(name)
const rpc = (name, args) => api.supabase.rpc(name, args)
const insertOnce = (name, rows, onConflict = 'id') => table(name).upsert(rows, { onConflict, ignoreDuplicates: true })

const entryRow = ({ args, ids, at }) => ({
  id: ids[0],
  amount: args.amount,
  note: args.note ?? null,
  account_type: args.accountType,
  tag: args.tag ?? null,
  entry_type: args.entryType ?? 'transaction',
  counts_toward_daily: args.countsTowardDaily ?? true,
  event_id: args.eventId ?? null,
  transfer_id: args.transferId ?? null,
  created_at: args.createdAt ?? at
})

const senders = {
  updateEntry: ({ args }) => send(table('entries').update(args.changes).eq('id', args.id)),
  importEntries: async ({ args }) => {
    for (let from = 0; from < args.rows.length; from += 500) await send(insertOnce('entries', args.rows.slice(from, from + 500)))
  },
  saveBudget: ({ args, ids }) => send(table('budgets').upsert({ id: args.id ?? ids[0], tag: args.tag, monthly_amount: args.amount }, { onConflict: 'user_id,tag' })),
  deleteBudget: ({ args }) => send(table('budgets').delete().eq('id', args.id)),
  deleteEntry: ({ args }) => send(table('entries').delete().eq('id', args.id)),
  addEvent: ({ args, ids, at }) => send(insertOnce('events', { id: ids[0], name: args.name, start_date: args.startDate, end_date: args.endDate, note: args.note ?? null, created_at: at })),
  deleteEvent: ({ args }) => send(table('events').delete().eq('id', args.id)),
  addTags: ({ args, ids }) => send(insertOnce('tags', args.names.map((name, index) => ({ name, ...(ids.length === args.names.length && { id: ids[index] }) })), 'user_id,name'), { duplicateIsDone: true }),
  updateTag: ({ args }) => send(table('tags').update({ name: args.name }).eq('id', args.id)),
  deleteTag: ({ args }) => send(table('tags').delete().eq('id', args.id)),
  createDebtAccount: ({ opId, args, ids, at }) => {
    const lent = args.debtType === 'lent'
    return send(rpc('create_debt_account_v2', {
      p_op_id: opId,
      p_occurred_at: at,
      p_debt_id: ids[0],
      p_ledger_entry_id: lent ? ids[1] : null,
      p_debt_entry_id: ids[lent ? 2 : 1],
      p_name: args.name,
      p_note: args.note,
      p_opening_amount: args.openingAmount,
      p_plans: args.plans ?? [],
      p_debt_type: args.debtType ?? 'owed',
      p_due_date: args.dueDate ?? null
    }))
  },
  addDebtIncrease: ({ opId, args, ids, at }) => send(rpc('add_debt_increase_v2', { p_op_id: opId, p_occurred_at: at, p_debt_entry_id: ids[0], p_debt_id: args.debtId, p_amount: args.amount, p_note: args.note, p_plans: args.plans ?? [] })),
  payDebt: ({ opId, args, ids, at }) => send(rpc('pay_debt_v2', { p_op_id: opId, p_occurred_at: at, p_ledger_entry_id: ids[0], p_debt_entry_id: ids[1], p_debt_id: args.debtId, p_amount: args.amount, p_account_type: args.accountType, p_note: args.note })),
  updateDebtAccount: ({ args }) => send(rpc('update_debt_account', { p_debt_id: args.debtId, p_name: args.name, p_note: args.note })),
  deleteDebtAccount: ({ args }) => send(rpc('delete_debt_account_v2', { p_debt_id: args.debtId })),
  saveDebtPlan: ({ args }) => send(rpc('save_debt_plan', { p_debt_id: args.debtId, p_month: args.month, p_amount: args.amount })),
  deleteDebtPlan: ({ args }) => send(table('debt_month_plans').delete().eq('debt_id', args.debtId).eq('month', args.month))
}

/** Chắc chắn database đã có phần dành cho đồng bộ trước khi chuyển dữ liệu lên. */
export const checkServer = () => send(table('applied_ops').select('op_id').limit(1))

async function pull() {
  // Bảng budgets là migration mới: chưa chạy SQL thì coi như chưa có ngân sách, không chặn đồng bộ.
  const [entries, tags, events, debts, budgets] = await Promise.all([api.fetchEntries(), api.fetchTags(), api.fetchEvents(), api.fetchDebtData(), api.fetchBudgets().catch(() => [])])
  return { entries, tags, events, debtAccounts: debts.accounts, debtEntries: debts.entries, debtPlans: debts.plans, budgets }
}

/** Tải toàn bộ dữ liệu trên máy lên tài khoản, giữ nguyên ID. Chạy lại được nếu đứt giữa chừng. */
export async function uploadData(data) {
  // Cột user_id để database tự điền theo người đang đăng nhập.
  const strip = (rows) => rows.map(({ user_id, ...row }) => row)
  // Thẻ và lịch trả trùng nhau theo tên hoặc tháng, không theo ID (thẻ có thể đã đổi tên).
  const withoutId = (rows) => rows.map(({ id, ...row }) => row)
  const steps = [
    ['events', data.events], ['tags', withoutId(data.tags), 'user_id,name'], ['entries', data.entries],
    ['debt_accounts', data.debtAccounts], ['debt_entries', data.debtEntries], ['debt_month_plans', withoutId(data.debtPlans), 'debt_id,month']
  ]
  // Ngân sách chỉ tải lên khi database đã có bảng budgets.
  if ((data.budgets || []).length) steps.push(['budgets', withoutId(data.budgets), 'user_id,tag'])
  for (const [name, rows, onConflict] of steps) {
    for (let from = 0; from < rows.length; from += 500) {
      await send(insertOnce(name, strip(rows.slice(from, from + 500)), onConflict))
    }
  }

  // Dòng trùng ID của tài khoản khác sẽ bị bỏ qua lặng lẽ, nên phải đối chiếu lại.
  const uploaded = await pull()
  const keys = {
    events: (row) => row.id, tags: (row) => row.name, entries: (row) => row.id,
    debtAccounts: (row) => row.id, debtEntries: (row) => row.id, debtPlans: (row) => `${row.debt_id} ${row.month}`
  }
  for (const [name, key] of Object.entries(keys)) {
    const present = new Set(uploaded[name].map(key))
    if (data[name].some((row) => !present.has(key(row)))) throw new Error('Tài khoản chưa nhận đủ dữ liệu. Dữ liệu trên máy vẫn giữ nguyên.')
  }
}

export const syncRemote = {
  getSession: api.getSession,
  signInAnonymously: api.signInAnonymously,
  // scope local: đăng xuất máy này được cả khi mất mạng, không đăng xuất bản web.
  signOut: () => api.signOut({ scope: 'local' }),
  onAuthStateChange: api.onAuthStateChange,
  pull,
  push(ops) {
    // Hai dòng chuyển tiền đi trong một lệnh insert.
    if (ops[0].name === 'addEntry') return send(insertOnce('entries', ops.map(entryRow)))
    return senders[ops[0].name](ops[0])
  }
}
