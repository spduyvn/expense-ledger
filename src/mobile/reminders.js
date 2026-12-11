// Lớp nối với thông báo cục bộ của Android. Chỉ chạy trên app; trên trình duyệt không làm gì.
import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { defaultReminderSettings, normalizeReminderSettings } from '../utils/reminders'

const SETTINGS_KEY = 'dmoney-reminders'
const CHANNEL_ID = 'reminders'

export const remindersSupported = Capacitor.isNativePlatform()

export function readReminderSettings() {
  try {
    return normalizeReminderSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY)))
  } catch {
    return { ...defaultReminderSettings }
  }
}

export function saveReminderSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch { /* vẫn áp dụng trong phiên này */ }
}

/** Trả về true khi được phép gửi thông báo. `ask` mới hiện hộp xin quyền; mở app thì chỉ kiểm tra. */
export async function notificationsAllowed({ ask = false } = {}) {
  let { display } = await LocalNotifications.checkPermissions()
  if (display === 'prompt' || display === 'prompt-with-rationale') {
    if (!ask) return false
    display = (await LocalNotifications.requestPermissions()).display
  }
  return display === 'granted'
}

async function cancelPending() {
  const { notifications } = await LocalNotifications.getPending()
  if (notifications.length) await LocalNotifications.cancel({ notifications: notifications.map(({ id }) => ({ id })) })
}

/** Thay toàn bộ lịch cũ bằng danh sách mới (danh sách rỗng nghĩa là xoá hết). */
export async function scheduleReminders(reminders) {
  await cancelPending()
  if (!reminders.length) return
  await LocalNotifications.createChannel({ id: CHANNEL_ID, name: 'Nhắc nhở', description: 'Nhắc ghi sổ và khoản nợ đến hạn', importance: 3 })
  await LocalNotifications.schedule({
    notifications: reminders.map((reminder) => ({
      id: reminder.id,
      title: reminder.title,
      body: reminder.body,
      channelId: CHANNEL_ID,
      // Không cần quyền báo thức chính xác: giờ nhắc có thể lệch vài phút.
      schedule: { at: reminder.at, allowWhileIdle: true }
    }))
  })
}
