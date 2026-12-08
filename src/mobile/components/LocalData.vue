<script setup>
import { ref } from 'vue'
import { createBackup, parseBackup } from '../../utils/backup'
import { useApp } from '../app'
import { saveBackupFile } from '../backupFile'
import { localBackend } from '../local'
import { switchingToSync } from '../switching'
import SwitchToSync from './SwitchToSync.vue'

const { preferences, ledger, notifications, confirm } = useApp()
const { calendarDateKey } = preferences
const { pushToast } = notifications

const LAST_BACKUP_KEY = 'dmoney-last-backup'
const lastBackup = ref(localStorage.getItem(LAST_BACKUP_KEY))
const picker = ref(null)
const busy = ref(false)
const switching = ref(switchingToSync())
const dateLabel = (value) => calendarDateKey(value).split('-').reverse().join('/')

async function exportBackup() {
  busy.value = true
  try {
    const now = new Date().toISOString()
    const content = createBackup(await localBackend.exportData(), now)
    if (!await saveBackupFile(`dmoney-${calendarDateKey(now)}.json`, content)) return
    localStorage.setItem(LAST_BACKUP_KEY, now)
    lastBackup.value = now
    pushToast('Đã xuất file sao lưu')
  } catch {
    pushToast('Không xuất được file sao lưu')
  } finally {
    busy.value = false
  }
}

async function restore(event) {
  const file = event.target.files[0]
  event.target.value = ''
  if (!file) return
  let backup
  try {
    backup = parseBackup(await file.text())
  } catch (e) {
    pushToast(e.message)
    return
  }
  const from = backup.exportedAt ? ` ngày ${dateLabel(backup.exportedAt)}` : ''
  const accepted = await confirm(
    `File${from} có ${backup.data.entries.length} giao dịch và ${backup.data.debtAccounts.length} khoản nợ. Toàn bộ ${ledger.entries.value.length} giao dịch đang có trên máy sẽ bị thay thế.`,
    { title: 'Khôi phục dữ liệu?', okLabel: 'Thay thế' })
  if (!accepted) return
  busy.value = true
  try {
    await localBackend.replaceData(backup.data)
    await ledger.load()
    pushToast('Đã khôi phục dữ liệu')
  } catch {
    pushToast('Không khôi phục được, dữ liệu cũ vẫn giữ nguyên')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="card stack">
    <div>
      <b>Dữ liệu chỉ lưu trên máy này</b>
      <p class="muted">{{ lastBackup ? `Sao lưu gần nhất: ${dateLabel(lastBackup)}` : 'Chưa sao lưu lần nào. Gỡ app sẽ mất toàn bộ sổ.' }}</p>
    </div>
    <button type="button" class="btn primary" :disabled="busy" @click="exportBackup">Xuất file sao lưu</button>
    <button type="button" class="btn" :disabled="busy" @click="picker.click()">Khôi phục từ file</button>
    <input ref="picker" type="file" hidden aria-label="Chọn file sao lưu" @change="restore">
  </section>
  <button type="button" class="btn" @click="switching = true">Chuyển sang đồng bộ</button>
  <SwitchToSync v-if="switching" @close="switching = false" />
</template>
