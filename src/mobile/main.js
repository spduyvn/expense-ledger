import { createApp } from 'vue'
import { useBackend } from '../core/repository'
import { handleAuthLinks } from './auth'
import { localBackend, readMode, syncBackend } from './local'
import MobileApp from './MobileApp.vue'
import ModeChoice from './screens/ModeChoice.vue'
import '../styles/tokens.css'
import './mobile.css'

const mode = readMode()
if (mode) {
  useBackend(mode === 'local' ? localBackend : syncBackend)
  // Xin trình duyệt không tự dọn dữ liệu khi máy thiếu bộ nhớ.
  navigator.storage?.persist?.().catch(() => {})
  handleAuthLinks()
}

createApp(mode ? MobileApp : ModeChoice).mount('#app')
