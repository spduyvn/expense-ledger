import { computed, ref } from 'vue'
import { calculateBalances } from '../utils/ledger'
import { addTags, fetchBudgets, fetchDebtData, fetchEntries, fetchEventEntries, fetchEvents, fetchTags } from './repository'

const defaultTagNames = ['Ăn uống', 'Di chuyển', 'Mua sắm', 'Hoá đơn', 'Giải trí', 'Sức khoẻ', 'Khác']

/** Dữ liệu sổ đã tải cùng các số liệu suy ra từ toàn bộ lịch sử. */
export function useLedgerData({ notifications, preferences, loadErrorMessage = 'Không tải được sổ. Kiểm tra kết nối Supabase.' }) {
  const entries = ref([])
  const tags = ref([])
  const debtAccounts = ref([])
  const debtEntries = ref([])
  const debtPlans = ref([])
  const events = ref([])
  const budgets = ref([])
  // Bảng budgets là migration mới: chưa chạy SQL thì chỉ tắt ngân sách, không chặn cả sổ.
  const budgetsAvailable = ref(true)
  const loading = ref(true)
  let loadVersion = 0

  async function load() {
    const version = ++loadVersion
    loading.value = true
    try {
      const [loadedEntries, loadedTags, loadedDebtData, loadedEvents, loadedBudgets] = await Promise.all([fetchEntries(), fetchTags(), fetchDebtData(), fetchEvents(), fetchBudgets().catch(() => null)])
      if (version !== loadVersion) return
      budgetsAvailable.value = loadedBudgets !== null
      budgets.value = loadedBudgets || []
      entries.value = loadedEntries
      tags.value = loadedTags
      debtAccounts.value = loadedDebtData.accounts
      debtEntries.value = loadedDebtData.entries
      debtPlans.value = loadedDebtData.plans
      events.value = await Promise.all(loadedEvents.map(async (event) => ({ ...event, entries: await fetchEventEntries(event.id) })))
      await seedDefaultTags()
    } catch (e) {
      notifications.notifyError(loadErrorMessage)
    } finally {
      loading.value = false
    }
  }

  async function seedDefaultTags() {
    if (tags.value.length) return
    const createdTags = await addTags(defaultTagNames)
    tags.value = [...tags.value, ...createdTags].sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  }

  function clearData() {
    entries.value = []
    tags.value = []
    debtAccounts.value = []
    debtEntries.value = []
    debtPlans.value = []
    events.value = []
    budgets.value = []
    loading.value = false
    notifications.error.value = ''
  }

  // Số dư được tính luỹ kế trên toàn bộ sổ, từ giao dịch cũ nhất đến mới nhất.
  const withBalance = computed(() => calculateBalances(entries.value))

  const currentBalance = computed(() => entries.value.reduce((total, entry) => total + Number(entry.amount), 0))
  const balancesByAccount = computed(() => entries.value.reduce((balances, entry) => {
    const accountType = entry.account_type || 'cash'
    balances[accountType] += Number(entry.amount)
    return balances
  }, { cash: 0, bank: 0, wallet: 0 }))

  const debtLedgerEntryIds = computed(() => new Set(
    debtEntries.value.map((entry) => entry.ledger_entry_id).filter(Boolean)
  ))

  function isCountedTowardDaily(entry) {
    if (entry.entry_type === 'adjustment' || entry.entry_type === 'transfer') return false
    if (entry.counts_toward_daily !== false) return true
    // Debt-linked ledger entries are real income/expense and remain reportable.
    return debtLedgerEntryIds.value.has(entry.id)
  }

  const todayRows = computed(() => withBalance.value.filter((row) => preferences.isSameUtcDay(row.created_at, new Date())))
  const dailyBalance = computed(() => todayRows.value
    .filter(isCountedTowardDaily)
    .reduce((total, row) => total + Number(row.amount), 0))
  const dailyIncome = computed(() => todayRows.value
    .filter((row) => isCountedTowardDaily(row) && Number(row.amount) > 0)
    .reduce((total, row) => total + Number(row.amount), 0))
  const dailyExpense = computed(() => todayRows.value
    .filter((row) => isCountedTowardDaily(row) && Number(row.amount) < 0)
    .reduce((total, row) => total + Math.abs(Number(row.amount)), 0))

  return {
    entries, tags, debtAccounts, debtEntries, debtPlans, events, budgets, budgetsAvailable, loading, load, clearData,
    withBalance, currentBalance, balancesByAccount, isCountedTowardDaily, debtLedgerEntryIds,
    todayRows, dailyBalance, dailyIncome, dailyExpense
  }
}
