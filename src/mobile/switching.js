// Nhớ rằng người dùng đang chuyển sang đồng bộ, vì link đăng nhập có thể mở lại app từ đầu.
const KEY = 'dmoney-switching'

export const switchingToSync = () => localStorage.getItem(KEY) === 'sync'
export const setSwitchingToSync = (value) => {
  if (value) localStorage.setItem(KEY, 'sync')
  else localStorage.removeItem(KEY)
}
