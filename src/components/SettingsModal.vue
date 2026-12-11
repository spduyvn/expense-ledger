<script setup>
import { ref } from 'vue'
import { textSizes } from '../core/usePreferences'
import { accountKey, debtKey } from '../utils/hiddenItems'
import { accountTypes } from '../core/accounts'
import { parseMoney, toMoneyInput } from '../utils/money'

const zones = ['Asia/Ho_Chi_Minh', 'Asia/Bangkok', 'Asia/Singapore', 'Asia/Tokyo', 'America/Los_Angeles', 'America/New_York', 'Europe/London']
const themes = [{ value: 'system', label: 'Tự động' }, { value: 'light', label: 'Sáng' }, { value: 'dark', label: 'Tối' }]

const props = defineProps({
  busy: { type: Boolean, default: false },
  open: { type: Boolean, required: true },
  isLocalEnvironment: { type: Boolean, required: true },
  theme: { type: String, required: true },
  dayResetTimeZone: { type: String, required: true },
  moneyUnit: { type: String, required: true },
  textSize: { type: String, required: true },
  hiddenItems: { type: Array, default: () => [] },
  debts: { type: Array, default: () => [] },
  spendAlert: { type: Object, default: () => ({ daily: 0, monthly: 0 }) }
})

const emit = defineEmits(['close', 'update:theme', 'update:day-reset-time-zone', 'update:money-unit', 'update:text-size', 'toggle-hidden', 'update:spend-alert', 'open-tag-manager', 'sign-out', 'export-csv', 'export-json', 'import-file'])

const fileInput = ref(null)

// Ô trống hoặc không hợp lệ nghĩa là tắt ngưỡng đó.
const limitText = (value) => (value ? toMoneyInput(value, props.moneyUnit) : '')
function changeLimit(key, event) {
  emit('update:spend-alert', { ...props.spendAlert, [key]: parseMoney(event.target.value, props.moneyUnit) || 0 })
}

function pickFile(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (file) emit('import-file', file)
}
</script>

<template>
  <div v-if="open" class="dialog-backdrop" @click.self="$emit('close')">
    <section class="confirm-dialog settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <div class="debt-details-heading">
        <div>
          <h2 id="settings-title">Cài đặt</h2>
        </div>
        <button type="button" class="close-details-btn" aria-label="Đóng" @click="$emit('close')">×</button>
      </div>

      <section class="settings-section" aria-labelledby="theme-title">
        <h3 id="theme-title">Giao diện</h3>
        <div class="segmented" role="radiogroup" aria-label="Chế độ sáng tối">
          <button v-for="item in themes" :key="item.value" type="button" :class="{ active: theme === item.value }" role="radio" :aria-checked="theme === item.value" @click="$emit('update:theme', item.value)">{{ item.label }}</button>
        </div>
      </section>

      <section class="settings-section" aria-labelledby="text-size-title">
        <h3 id="text-size-title">Cỡ chữ</h3>
        <p>Xem trước: Phở bò buổi sáng · −45k</p>
        <div class="segmented" role="radiogroup" aria-label="Cỡ chữ">
          <button v-for="size in textSizes" :key="size.value" type="button" :class="{ active: textSize === size.value }" role="radio" :aria-checked="textSize === size.value" @click="$emit('update:text-size', size.value)">{{ size.label }}</button>
        </div>
      </section>

      <section class="settings-section" aria-labelledby="money-unit-title">
        <h3 id="money-unit-title">Đơn vị tiền</h3>
        <p>Chọn cách nhập và hiển thị. 1k tương đương 1.000 đồng; ví dụ 29k = 29.000 đồng.</p>
        <div class="segmented" role="radiogroup" aria-label="Đơn vị tiền">
          <button type="button" :class="{ active: moneyUnit === 'k' }" role="radio" :aria-checked="moneyUnit === 'k'" @click="$emit('update:money-unit', 'k')">k · 1k = 1.000 đ</button>
          <button type="button" :class="{ active: moneyUnit === 'vnd' }" role="radio" :aria-checked="moneyUnit === 'vnd'" @click="$emit('update:money-unit', 'vnd')">đ · Nhập đủ đồng</button>
        </div>
      </section>

      <section class="settings-section" aria-labelledby="hidden-title">
        <h3 id="hidden-title">Ẩn số tiền từng mục</h3>
        <p>Chọn ví hoặc khoản nợ cần ẩn số tiền. Các số tổng gộp nhiều mục cũng được ẩn theo để không suy ngược ra được.</p>
        <div class="hidden-list">
          <label v-for="account in accountTypes" :key="account.value" class="hidden-row"><input type="checkbox" :checked="hiddenItems.includes(accountKey(account.value))" @change="$emit('toggle-hidden', accountKey(account.value))">{{ account.label }}</label>
          <label v-for="debt in debts" :key="debt.id" class="hidden-row"><input type="checkbox" :checked="hiddenItems.includes(debtKey(debt.id))" @change="$emit('toggle-hidden', debtKey(debt.id))">{{ debt.debt_type === 'lent' ? 'Cho vay' : 'Nợ' }} · {{ debt.name }}</label>
        </div>
      </section>

      <section class="settings-section" aria-labelledby="alert-title">
        <h3 id="alert-title">Cảnh báo chi tiêu</h3>
        <p>Báo ngay khi tổng chi vượt ngưỡng. Để trống để tắt. Nhập theo đơn vị đang chọn ({{ moneyUnit === 'k' ? 'nghìn đồng' : 'đồng' }}).</p>
        <label class="time-zone-field">Ngưỡng chi mỗi ngày<input class="note-input" type="text" inputmode="decimal" placeholder="Ví dụ: 500" :value="limitText(spendAlert.daily)" @change="changeLimit('daily', $event)"></label>
        <label class="time-zone-field">Ngưỡng chi mỗi tháng<input class="note-input" type="text" inputmode="decimal" placeholder="Ví dụ: 10000" :value="limitText(spendAlert.monthly)" @change="changeLimit('monthly', $event)"></label>
      </section>

      <section class="settings-section" aria-labelledby="day-reset-title">
        <h3 id="day-reset-title">Ngày ghi sổ</h3>
        <p>Múi giờ này xác định thời điểm reset tổng thu chi ngày, màn hình Hôm nay và các bộ lọc ngày.</p>
        <label class="time-zone-field" for="day-reset-time-zone">
          Múi giờ reset ngày
          <select id="day-reset-time-zone" :value="dayResetTimeZone" @change="$emit('update:day-reset-time-zone', $event.target.value)">
            <option v-if="!zones.includes(dayResetTimeZone)" :value="dayResetTimeZone">{{ dayResetTimeZone }} (theo thiết bị)</option>
            <option value="Asia/Ho_Chi_Minh">Việt Nam (GMT+7)</option>
            <option value="Asia/Bangkok">Bangkok (GMT+7)</option>
            <option value="Asia/Singapore">Singapore (GMT+8)</option>
            <option value="Asia/Tokyo">Tokyo (GMT+9)</option>
            <option value="America/Los_Angeles">Los Angeles</option>
            <option value="America/New_York">New York</option>
            <option value="Europe/London">London</option>
          </select>
        </label>
      </section>

      <section class="settings-section" aria-labelledby="tags-settings-title">
        <h3 id="tags-settings-title">Thẻ giao dịch</h3>
        <p>Thêm, sửa hoặc xoá các thẻ dùng khi ghi sổ.</p>
        <button type="button" class="manage-tags-settings-btn" @click="$emit('open-tag-manager')">Quản lý thẻ</button>
      </section>

      <section class="settings-section" aria-labelledby="data-title">
        <h3 id="data-title">Dữ liệu</h3>
        <p>Xuất giao dịch ra CSV, tải bản sao lưu đầy đủ (JSON), hoặc nhập lại từ file đã xuất. Nhập chỉ thêm giao dịch chưa có; giao dịch của sự kiện và khoản nợ không được nhập.</p>
        <div class="data-actions">
          <button type="button" class="btn-secondary" :disabled="busy" @click="$emit('export-csv')">Xuất CSV</button>
          <button type="button" class="btn-secondary" :disabled="busy" @click="$emit('export-json')">Sao lưu JSON</button>
          <button type="button" class="btn-secondary data-import-btn" :disabled="busy" @click="fileInput.click()">{{ busy ? 'Đang xử lý…' : 'Nhập từ file CSV / JSON' }}</button>
          <input ref="fileInput" class="data-hidden-input" type="file" accept=".csv,.json,text/csv,application/json" aria-label="Chọn file nhập" @change="pickFile" />
        </div>
      </section>

      <section v-if="!isLocalEnvironment" class="settings-section settings-danger">
        <h3>Tài khoản</h3>
        <p>Đăng xuất khỏi thiết bị này.</p>
        <button type="button" class="sign-out-settings-btn" @click="$emit('sign-out')">Đăng xuất</button>
      </section>
    </section>
  </div>
</template>
