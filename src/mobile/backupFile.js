import { Capacitor, registerPlugin } from '@capacitor/core'

// Plugin riêng của app, xem android/app/src/main/java/com/spduyvn/dmoney/BackupFilePlugin.java.
const BackupFile = registerPlugin('BackupFile')

/** Lưu file do người dùng chọn chỗ. Trả về false nếu họ bỏ giữa chừng. */
export async function saveBackupFile(name, content, mime = 'application/json') {
  if (Capacitor.isNativePlatform()) {
    await BackupFile.prepare({ content })
    return (await BackupFile.save({ name, mime })).saved
  }
  const url = URL.createObjectURL(new Blob([content], { type: mime }))
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}
