import { ref } from 'vue'
import { parseMoney } from '../utils/money'
import { addEntry, addEvent, deleteEvent } from './repository'

export function useEvents({ ledger, notifications, preferences, confirm = (message) => window.confirm(message) }) {
  const { entries, events, load } = ledger
  const { notifyError, notifySuccess } = notifications
  const { moneyUnit } = preferences

  const selectedEvent = ref(null)
  const eventName = ref('')
  const eventStart = ref('')
  const eventEnd = ref('')
  const eventNote = ref('')
  const eventAmount = ref('')
  const eventEntryNote = ref('')
  const eventEntryDate = ref('')
  const eventDirection = ref(-1)
  const eventAccountType = ref('cash')

  async function createEvent() {
    if (!eventName.value.trim() || !eventStart.value || !eventEnd.value || eventEnd.value < eventStart.value) return notifyError('Kiểm tra tên và khoảng thời gian sự kiện')
    try {
      const created = await addEvent(eventName.value.trim(), eventStart.value, eventEnd.value, eventNote.value.trim() || null)
      events.value = [{ ...created, entries: [] }, ...events.value]
      eventName.value = ''
      eventStart.value = ''
      eventEnd.value = ''
      eventNote.value = ''
      notifySuccess('Đã tạo sự kiện')
    } catch (e) {
      notifyError('Không thể tạo sự kiện. Thử lại.')
    }
  }

  async function addEventEntry() {
    const amount = parseMoney(eventAmount.value.trim(), moneyUnit.value)
    if (!amount || !selectedEvent.value || !eventEntryDate.value) return notifyError('Nhập số tiền và ngày giao dịch hợp lệ')
    if (!eventAccountType.value) return notifyError('Chọn nguồn tiền trước khi ghi giao dịch sự kiện')
    if (eventEntryDate.value < selectedEvent.value.start_date || eventEntryDate.value > selectedEvent.value.end_date) return notifyError('Ngày giao dịch phải nằm trong thời gian sự kiện')
    try {
      const created = await addEntry(amount * eventDirection.value, eventEntryNote.value.trim() || null, eventAccountType.value, null, 'transaction', false, selectedEvent.value.id, `${eventEntryDate.value}T12:00:00.000Z`)
      events.value = events.value.map((event) => event.id === selectedEvent.value.id ? { ...event, entries: [created, ...(event.entries || [])] } : event)
      entries.value = [created, ...entries.value]
      eventAmount.value = ''
      eventEntryNote.value = ''
      eventDirection.value = -1
      notifySuccess('Đã ghi giao dịch sự kiện')
    } catch (e) {
      notifyError('Không thể lưu giao dịch sự kiện. Thử lại.')
    }
  }

  async function removeEvent(event) {
    if (!await confirm(`Xoá sự kiện “${event.name}” và các giao dịch bên trong?`)) return
    try {
      await deleteEvent(event.id)
      events.value = events.value.filter((item) => item.id !== event.id)
      if (selectedEvent.value?.id === event.id) selectedEvent.value = null
      await load()
      notifySuccess('Đã xoá sự kiện')
    } catch (e) {
      notifyError('Không thể xoá sự kiện.')
    }
  }

  return {
    selectedEvent, eventName, eventStart, eventEnd, eventNote, eventAmount, eventEntryNote, eventEntryDate, eventDirection, eventAccountType,
    createEvent, addEventEntry, removeEvent
  }
}
