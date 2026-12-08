import { ref } from 'vue'
import { parseMoney, parseSignedMoney, toMoneyInput } from '../utils/money'
import { addEntry, deleteEntry } from './repository'

/** Ghi giao dịch, chuyển tiền, điều chỉnh số dư và xoá giao dịch. onSaved chạy sau khi ghi thành công. */
export function useEntries({ ledger, notifications, preferences, onSaved = () => {} }) {
  const { entries, balancesByAccount } = ledger
  const { error, notifyError, notifySuccess, setActionLoading } = notifications
  const { moneyUnit } = preferences

  const input = ref('')
  const note = ref('')
  const selectedAccountType = ref(null)
  const selectedTag = ref(null)
  const entryDirection = ref(-1)
  const countsTowardDaily = ref(true)
  const transferMode = ref(false)
  const transferAccountType = ref(null)
  const editingBalance = ref(false)
  const balanceInput = ref('')
  const savingBalance = ref(false)
  const confirmingEntry = ref(null)

  async function submit() {
    const raw = input.value.trim()
    if (!raw) return
    const amount = parseMoney(raw, moneyUnit.value)
    if (!amount) {
      notifyError('Nhập số dạng -25000 hoặc +30000')
      return
    }
    if (!selectedAccountType.value) {
      notifyError('Chọn nguồn tiền trước khi ghi sổ')
      return
    }
    if (transferMode.value && (!transferAccountType.value || transferAccountType.value === selectedAccountType.value)) {
      notifyError('Chọn tài khoản nhận khác tài khoản nguồn')
      return
    }
    error.value = ''
    setActionLoading('entry', true)
    try {
      if (transferMode.value) {
        const transferId = crypto.randomUUID()
        const transferNote = note.value.trim() || 'Chuyển tiền'
        const source = await addEntry(-amount, `${transferNote} (đi)`, selectedAccountType.value, null, 'transfer', false, null, null, transferId)
        try {
          const destination = await addEntry(amount, `${transferNote} (đến)`, transferAccountType.value, null, 'transfer', false, null, null, transferId)
          entries.value = [destination, source, ...entries.value]
        } catch (destinationError) {
          await deleteEntry(source.id).catch(() => {})
          throw destinationError
        }
      } else {
        const created = await addEntry(amount * entryDirection.value, note.value.trim() || null, selectedAccountType.value, selectedTag.value, 'transaction', countsTowardDaily.value)
        entries.value = [created, ...entries.value]
      }
      notifySuccess(transferMode.value ? 'Đã chuyển tiền' : 'Đã ghi sổ')
      input.value = ''
      note.value = ''
      selectedTag.value = null
      entryDirection.value = -1
      countsTowardDaily.value = true
      transferMode.value = false
      transferAccountType.value = null
      onSaved()
    } catch (e) {
      notifyError('Không lưu được. Thử lại.')
    } finally {
      setActionLoading('entry', false)
    }
  }

  function startBalanceEdit() {
    if (!selectedAccountType.value) {
      notifyError('Chọn nguồn tiền trước khi điều chỉnh số dư')
      return
    }
    balanceInput.value = toMoneyInput(balancesByAccount.value[selectedAccountType.value], moneyUnit.value)
    editingBalance.value = true
    error.value = ''
  }

  function cancelBalanceEdit() {
    editingBalance.value = false
    balanceInput.value = ''
  }

  async function saveBalance() {
    const raw = balanceInput.value.trim()
    const targetBalance = parseSignedMoney(raw, moneyUnit.value)
    if (targetBalance === null) {
      notifyError('Nhập số dư hợp lệ')
      return
    }

    if (!selectedAccountType.value) {
      notifyError('Chọn nguồn tiền trước khi điều chỉnh số dư')
      return
    }

    const adjustment = targetBalance - balancesByAccount.value[selectedAccountType.value]
    if (adjustment === 0) {
      cancelBalanceEdit()
      return
    }

    error.value = ''
    savingBalance.value = true
    setActionLoading('balance', true)
    try {
      const created = await addEntry(adjustment, 'Điều chỉnh số dư', selectedAccountType.value, null, 'adjustment')
      entries.value = [created, ...entries.value]
      cancelBalanceEdit()
      notifySuccess('Đã cập nhật số dư')
      onSaved()
    } catch (e) {
      notifyError('Không cập nhật được số dư. Thử lại.')
    } finally {
      savingBalance.value = false
      setActionLoading('balance', false)
    }
  }

  function cancelRemove() {
    confirmingEntry.value = null
  }

  async function confirmRemove() {
    const entry = confirmingEntry.value
    if (!entry) return

    confirmingEntry.value = null
    setActionLoading('delete-entry', entry.id)
    entries.value = entries.value.filter((e) => e.id !== entry.id)
    try {
      await deleteEntry(entry.id)
      if (entry.entry_type === 'transfer' && entry.transfer_id) {
        const counterpart = entries.value.find((e) => e.transfer_id === entry.transfer_id)
        if (counterpart) {
          entries.value = entries.value.filter((e) => e.id !== counterpart.id)
          await deleteEntry(counterpart.id)
        }
      }
      notifySuccess('Đã xoá giao dịch')
    } catch (e) {
      notifyError('Không xoá được trên máy chủ.')
      await ledger.load()
    } finally {
      setActionLoading('delete-entry', false)
    }
  }

  return {
    input, note, selectedAccountType, selectedTag, entryDirection, countsTowardDaily, transferMode, transferAccountType,
    editingBalance, balanceInput, savingBalance, confirmingEntry,
    submit, startBalanceEdit, cancelBalanceEdit, saveBalance, cancelRemove, confirmRemove
  }
}
