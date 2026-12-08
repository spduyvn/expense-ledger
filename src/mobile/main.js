import { createApp } from 'vue'
import { useBackend } from '../core/repository'
import { localBackend, readMode } from './local'
import MobileApp from './MobileApp.vue'
import ModeChoice from './screens/ModeChoice.vue'
import './mobile.css'

const mode = readMode()
if (mode === 'local') {
  useBackend(localBackend)
  // Xin trình duyệt không tự dọn dữ liệu khi máy thiếu bộ nhớ.
  navigator.storage?.persist?.().catch(() => {})
}

createApp(mode ? MobileApp : ModeChoice).mount('#app')
