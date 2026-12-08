<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { checkServer, syncRemote, uploadData } from '../../core/syncRemote'
import { createBackup } from '../../utils/backup'
import { useApp } from '../app'
import { saveBackupFile } from '../backupFile'
import { localBackend, saveMode } from '../local'
import { setSwitchingToSync } from '../switching'
import LoginForm from './LoginForm.vue'
import Sheet from './Sheet.vue'

const emit = defineEmits(['close'])
const { preferences } = useApp()
const { calendarDateKey } = preferences
const testBuild = import.meta.env.VITE_APP_ENV === 'local'

const step = ref('checking') // checking → login → upload | choose
const error = ref('')
const busy = ref(false)
const localCount = ref(0)
let subscription
let local

// Lỗi mạng của trình duyệt là tiếng Anh, thay bằng câu dễ hiểu.
const message = (e, fallback) => /fetch|network/i.test(e.message) ? 'Không kết nối được, hãy kiểm tra mạng.' : e.message || fallback

function close() {
  setSwitchingToSync(false)
  emit('close')
}

/** Đã đăng nhập: xem tài khoản đang có gì để quyết định bước tiếp. */
async function inspect() {
  step.value = 'checking'
  error.value = ''
  try {
    await checkServer()
    const remote = await syncRemote.pull()
    local = await localBackend.exportData()
    localCount.value = local.entries.length
    const accountHasData = remote.entries.length || remote.debtAccounts.length || remote.events.length
    step.value = accountHasData ? 'choose' : 'upload'
  } catch (e) {
    step.value = 'failed'
    error.value = message(e, 'Không kết nối được tài khoản.')
  }
}

async function finish(task) {
  busy.value = true
  error.value = ''
  try {
    if (await task() === false) return
    setSwitchingToSync(false)
    saveMode('sync')
  } catch (e) {
    error.value = message(e, 'Chưa chuyển được. Dữ liệu trên máy vẫn giữ nguyên.')
  } finally {
    busy.value = false
  }
}

const upload = () => finish(async () => uploadData(await localBackend.exportData()))
// Bỏ dữ liệu máy khỏi sổ đang dùng thì phải có file sao lưu trước.
const useAccountData = () => finish(async () =>
  saveBackupFile(`dmoney-truoc-dong-bo-${calendarDateKey(new Date())}.json`, createBackup(await localBackend.exportData())))

onMounted(async () => {
  setSwitchingToSync(true)
  subscription = syncRemote.onAuthStateChange((session) => {
    if (session && step.value === 'login') setTimeout(inspect)
  })
  try {
    let session = await syncRemote.getSession()
    if (!session && testBuild) session = await syncRemote.signInAnonymously()
    if (session) await inspect()
    else step.value = 'login'
  } catch {
    step.value = 'login'
  }
})
onUnmounted(() => subscription?.unsubscribe())
</script>

<template>
  <Sheet title="Chuyển sang đồng bộ" @close="close">
    <p v-if="step === 'checking'" class="empty">Đang kiểm tra tài khoản…</p>
    <template v-else-if="step === 'login'">
      <p class="muted">Dùng cùng email với bản web. Sổ trên máy chưa bị thay đổi.</p>
      <LoginForm />
    </template>
    <template v-else-if="step === 'upload'">
      <p>Tài khoản chưa có dữ liệu. Sổ trên máy ({{ localCount }} giao dịch) sẽ được tải lên.</p>
      <button type="button" class="btn primary" :disabled="busy" @click="upload">{{ busy ? 'Đang tải lên…' : 'Tải lên và đồng bộ' }}</button>
    </template>
    <template v-else-if="step === 'choose'">
      <p>Tài khoản đã có dữ liệu. Máy này đang có {{ localCount }} giao dịch.</p>
      <button type="button" class="btn" :disabled="busy" @click="upload">Gộp cả hai</button>
      <p class="muted">Giao dịch bạn đã nhập ở cả hai nơi sẽ bị trùng.</p>
      <button type="button" class="btn" :disabled="busy" @click="useAccountData">Dùng dữ liệu tài khoản</button>
      <p class="muted">Sổ trên máy được lưu ra file sao lưu trước.</p>
    </template>
    <button v-else type="button" class="btn" @click="inspect">Thử lại</button>
    <p v-if="error" class="neg" role="alert">{{ error }}</p>
  </Sheet>
</template>
