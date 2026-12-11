<script setup>
import { ref } from 'vue'
import { useApp } from '../app'

const { notifications, dataExchange } = useApp()
const picker = ref(null)
const busy = () => Boolean(notifications.actionLoading.value.import)

function pick(event) {
  const file = event.target.files[0]
  event.target.value = ''
  if (file) dataExchange.importFile(file)
}
</script>

<template>
  <section class="card stack">
    <div>
      <b>Xuất / nhập giao dịch</b>
      <p class="muted">Xuất giao dịch ra CSV để mở bằng Excel, hoặc nhập lại từ file CSV/JSON đã xuất. Nhập chỉ thêm giao dịch chưa có; giao dịch của sự kiện và khoản nợ không được nhập.</p>
    </div>
    <button type="button" class="btn" :disabled="busy()" @click="dataExchange.exportCsv">Xuất CSV</button>
    <button type="button" class="btn" :disabled="busy()" @click="picker.click()">{{ busy() ? 'Đang xử lý…' : 'Nhập từ file CSV / JSON' }}</button>
    <input ref="picker" type="file" hidden accept=".csv,.json,text/csv,application/json" aria-label="Chọn file nhập" @change="pick">
  </section>
</template>
