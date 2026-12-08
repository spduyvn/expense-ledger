<script setup>
import { computed, ref } from 'vue'
import { createBackup } from '../../utils/backup'
import { useApp } from '../app'
import { saveBackupFile } from '../backupFile'
import { localBackend, saveMode, syncBackend } from '../local'
import { describeOperation, syncLabel } from '../logic'

const { isLocalEnvironment, syncStatus, overlay, preferences, sessionState, notifications, confirm } = useApp()
const { fmt, fmtTime, calendarDateKey } = preferences
const { pushToast } = notifications
const busy = ref(false)

const status = computed(() => syncStatus.value || syncBackend.status())
const syncedLabel = computed(() => status.value.syncedAt
  ? `Tải về lần cuối ${fmtTime(status.value.syncedAt)} · ${calendarDateKey(status.value.syncedAt).split('-').reverse().join('/')}`
  : 'Chưa tải được dữ liệu tài khoản.')

const problem = computed(() => /fetch|network/i.test(status.value.message) ? 'Không kết nối được, sẽ thử lại khi có mạng.' : status.value.message)

async function discard() {
  if (!await confirm(`${describeOperation(status.value.failed, fmt)} sẽ bị bỏ và không được gửi lên tài khoản.`, { title: 'Bỏ thao tác này?', okLabel: 'Bỏ' })) return
  await syncBackend.discard()
}

async function signOut() {
  const pending = status.value.pending
  const message = pending ? `Còn ${pending} thao tác chưa gửi lên tài khoản. Đăng xuất sẽ mất các thao tác đó.` : 'Đăng xuất khỏi thiết bị này?'
  if (!await confirm(message, { title: 'Đăng xuất', okLabel: 'Đăng xuất' })) return
  overlay.value = null
  await sessionState.endSession()
}

/** Giữ một bản dữ liệu tài khoản trên máy rồi đăng xuất. Dữ liệu trên tài khoản không bị xoá. */
async function switchToLocal() {
  busy.value = true
  try {
    await syncBackend.sync()
    const now = syncBackend.status()
    if (now.offline || now.pending) {
      pushToast(now.pending ? `Còn ${now.pending} thao tác chưa gửi. Cần đồng bộ xong trước.` : 'Cần có mạng để lấy dữ liệu mới nhất.')
      return
    }
    if (!await confirm('Máy sẽ giữ một bản sao dữ liệu tài khoản rồi đăng xuất. Thay đổi sau này trên điện thoại và trên web không còn liên quan nhau.', { title: 'Chuyển sang chỉ trên máy?', okLabel: 'Chuyển' })) return

    const data = await syncBackend.exportData()
    // Máy có thể còn sổ cũ chưa từng đưa lên tài khoản: xuất ra file trước khi thay.
    const previous = await localBackend.exportData()
    const known = new Set([...data.entries, ...data.debtAccounts].map((row) => row.id))
    if ([...previous.entries, ...previous.debtAccounts].some((row) => !known.has(row.id))) {
      pushToast('Máy còn sổ cũ không có trên tài khoản, hãy lưu file sao lưu của nó trước.')
      if (!await saveBackupFile(`dmoney-so-cu-${calendarDateKey(new Date())}.json`, createBackup(previous))) return
    }
    await localBackend.replaceData(data)
    await syncBackend.signOut()
    saveMode('local')
  } catch {
    pushToast('Chưa chuyển được, bạn vẫn đang ở chế độ đồng bộ.')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="card stack">
    <div class="line">
      <div><b>{{ syncLabel(status) }}</b><p class="muted">{{ syncedLabel }}</p></div>
      <button type="button" class="chip" :disabled="status.syncing" @click="syncBackend.sync()">Đồng bộ ngay</button>
    </div>
    <p v-if="problem" class="muted">{{ problem }}</p>
    <div v-if="status.failed" class="stack" role="alert">
      <p><b class="neg">Server từ chối:</b> {{ describeOperation(status.failed, fmt) }}</p>
      <p class="muted">{{ status.failed.error }}</p>
      <p class="muted">Các thao tác sau đang chờ.</p>
      <div class="actions">
        <button type="button" class="btn" @click="syncBackend.retry()">Thử lại</button>
        <button type="button" class="btn danger" @click="discard">Bỏ thao tác</button>
      </div>
    </div>
  </section>
  <p v-if="isLocalEnvironment" class="muted">Bản thử: đang dùng đăng nhập ẩn danh.</p>
  <button type="button" class="btn" :disabled="busy" @click="switchToLocal">Chuyển sang chỉ trên máy</button>
  <button v-if="!isLocalEnvironment" type="button" class="btn danger" @click="signOut">Đăng xuất</button>
</template>
