import { ref, watch } from 'vue'
import { buildReminders, localDateKey } from '../utils/reminders'
import { notificationsAllowed, readReminderSettings, remindersSupported, saveReminderSettings, scheduleReminders } from './reminders'

/** Cài đặt nhắc nhở và đặt lại lịch mỗi khi sổ, khoản nợ hoặc cài đặt đổi. */
export function useReminders({ ledger, debts, preferences, notifications }) {
  const settings = ref(readReminderSettings())
  const denied = ref(false)
  let timer

  async function refresh({ ask = false } = {}) {
    if (!remindersSupported) return
    try {
      const wanted = settings.value.daily || settings.value.debts
      if (wanted && !await notificationsAllowed({ ask })) {
        // Quyền chưa được cấp: không đặt lịch, chỉ báo khi người dùng vừa bật.
        denied.value = ask || denied.value
        if (ask) notifications.notifyError('Cần cho phép thông báo trong cài đặt của điện thoại để nhận nhắc nhở.')
        await scheduleReminders([])
        return
      }
      denied.value = false
      const now = new Date()
      const today = localDateKey(now)
      await scheduleReminders(wanted ? buildReminders({
        settings: settings.value,
        now,
        loggedToday: ledger.entries.value.some((entry) => localDateKey(new Date(entry.created_at)) === today),
        debts: debts.value,
        formatAmount: preferences.fmt
      }) : [])
    } catch {
      notifications.notifyError('Không đặt được lịch nhắc nhở.')
    }
  }

  function update(changes) {
    settings.value = { ...settings.value, ...changes }
    saveReminderSettings(settings.value)
    refresh({ ask: true })
  }

  // Sổ hoặc nợ đổi (kể cả vừa ghi giao dịch hôm nay) thì đặt lại lịch, gom các thay đổi liên tiếp.
  watch([ledger.entries, debts], () => {
    clearTimeout(timer)
    timer = setTimeout(() => refresh(), 800)
  })

  return { settings, denied, supported: remindersSupported, update, refresh }
}
