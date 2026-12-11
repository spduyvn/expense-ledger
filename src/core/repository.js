// Composables lấy và ghi dữ liệu qua đây. Web luôn dùng Supabase;
// app Android đổi sang kho trên máy khi người dùng chọn chế độ đó (trước khi mount).
import * as remote from '../supabase'

let backend = remote
export function useBackend(next) {
  backend = next
}

const forward = (name) => (...args) => backend[name](...args)

export const getSession = forward('getSession')
export const signInAnonymously = forward('signInAnonymously')
export const signOut = forward('signOut')
export const onAuthStateChange = forward('onAuthStateChange')
export const fetchEntries = forward('fetchEntries')
export const fetchEventEntries = forward('fetchEventEntries')
export const fetchEvents = forward('fetchEvents')
export const fetchTags = forward('fetchTags')
export const fetchDebtData = forward('fetchDebtData')
export const addEntry = forward('addEntry')
export const deleteEntry = forward('deleteEntry')
export const updateEntry = forward('updateEntry')
export const importEntries = forward('importEntries')
export const fetchBudgets = forward('fetchBudgets')
export const saveBudget = forward('saveBudget')
export const deleteBudget = forward('deleteBudget')
export const addEvent = forward('addEvent')
export const deleteEvent = forward('deleteEvent')
export const addTags = forward('addTags')
export const updateTag = forward('updateTag')
export const deleteTag = forward('deleteTag')
export const createDebtAccount = forward('createDebtAccount')
export const addDebtIncrease = forward('addDebtIncrease')
export const payDebt = forward('payDebt')
export const updateDebtAccount = forward('updateDebtAccount')
export const deleteDebtAccount = forward('deleteDebtAccount')
export const saveDebtPlan = forward('saveDebtPlan')
export const deleteDebtPlan = forward('deleteDebtPlan')
