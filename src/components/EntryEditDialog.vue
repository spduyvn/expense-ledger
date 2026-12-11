<script setup>
import { ref } from 'vue'
import { parseMoney, toMoneyInput } from '../utils/money'
import { zonedDateTimeParts, zonedDateTimeToIso } from '../utils/date'

const props = defineProps({
  entry: { type: Object, required: true },
  accountTypes: { type: Array, required: true },
  tags: { type: Array, required: true },
  moneyUnit: { type: String, default: 'k' },
  timeZone: { type: String, required: true },
  saving: { type: Boolean, default: false }
})

const emit = defineEmits(['close', 'save'])

const initialParts = zonedDateTimeParts(props.entry.created_at, props.timeZone)
const direction = ref(Number(props.entry.amount) < 0 ? -1 : 1)
const amountText = ref(toMoneyInput(Math.abs(Number(props.entry.amount)), props.moneyUnit))
const note = ref(props.entry.note || '')
const accountType = ref(props.entry.account_type || 'cash')
const tag = ref(props.entry.tag || null)
const countsTowardDaily = ref(props.entry.counts_toward_daily !== false)
const dateText = ref(initialParts.date)
const timeText = ref(initialParts.time)
const formError = ref('')

function submit() {
  const amount = parseMoney(amountText.value, props.moneyUnit)
  if (!amount) {
    formError.value = 'Nhập số tiền hợp lệ'
    return
  }
  if (!dateText.value || !timeText.value) {
    formError.value = 'Chọn ngày và giờ giao dịch'
    return
  }
  const changes = {
    amount: amount * direction.value,
    note: note.value.trim() || null,
    account_type: accountType.value,
    tag: tag.value,
    counts_toward_daily: countsTowardDaily.value
  }
  // Chỉ đổi thời gian khi người dùng sửa ngày/giờ, để giữ nguyên giây của giao dịch gốc.
  if (dateText.value !== initialParts.date || timeText.value !== initialParts.time) {
    changes.created_at = zonedDateTimeToIso(dateText.value, timeText.value, props.timeZone)
  }
  formError.value = ''
  emit('save', changes)
}
</script>

<template>
  <div class="dialog-backdrop" @click.self="$emit('close')">
    <section class="confirm-dialog entry-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="edit-entry-title">
      <div class="debt-details-heading">
        <h2 id="edit-entry-title">Sửa giao dịch</h2>
        <button type="button" class="close-details-btn" aria-label="Đóng" @click="$emit('close')">×</button>
      </div>
      <form class="entry-edit-form" @submit.prevent="submit">
        <div class="segmented" role="group" aria-label="Loại giao dịch">
          <button type="button" :class="{ active: direction === -1 }" :aria-pressed="direction === -1" @click="direction = -1">Chi</button>
          <button type="button" :class="{ active: direction === 1 }" :aria-pressed="direction === 1" @click="direction = 1">Thu</button>
        </div>
        <label class="amount-field" :class="direction === -1 ? 'neg' : 'pos'">
          <span class="sr-only">Số tiền</span>
          <span aria-hidden="true">{{ direction === -1 ? '−' : '+' }}</span>
          <input v-model="amountText" type="text" inputmode="decimal" placeholder="50k" />
        </label>
        <div class="account-pick" role="group" aria-label="Nguồn tiền">
          <button v-for="account in accountTypes" :key="account.value" type="button" :class="{ active: accountType === account.value }" :aria-pressed="accountType === account.value" @click="accountType = account.value">{{ account.label }}</button>
        </div>
        <label class="sr-only" for="edit-note">Ghi chú</label>
        <input id="edit-note" v-model="note" class="note-input" type="text" placeholder="Ghi chú (tuỳ chọn)" />
        <div class="entry-edit-datetime">
          <label for="edit-date">Ngày<input id="edit-date" v-model="dateText" type="date" /></label>
          <label for="edit-time">Giờ<input id="edit-time" v-model="timeText" type="time" /></label>
        </div>
        <fieldset v-if="tags.length || tag" class="chips">
          <legend>Thẻ (tuỳ chọn)</legend>
          <button v-for="item in tags" :key="item.id" type="button" class="chip" :class="{ active: tag === item.name }" :aria-pressed="tag === item.name" @click="tag = tag === item.name ? null : item.name">{{ item.name }}</button>
          <button v-if="tag && !tags.some((item) => item.name === tag)" type="button" class="chip active" aria-pressed="true" @click="tag = null">{{ tag }}</button>
        </fieldset>
        <label class="daily-toggle">
          <span>Tính thu nhập ngày</span>
          <input v-model="countsTowardDaily" type="checkbox" role="switch" aria-label="Tính giao dịch vào thu nhập ngày" />
          <span class="toggle-track" aria-hidden="true"><span></span></span>
        </label>
        <p v-if="formError" class="debt-modal-error" role="alert">{{ formError }}</p>
        <div class="dialog-actions">
          <button type="button" class="cancel-delete-btn" :disabled="saving" @click="$emit('close')">Huỷ</button>
          <button type="submit" class="add-btn" :disabled="saving">{{ saving ? 'Đang lưu…' : 'Lưu thay đổi' }}</button>
        </div>
      </form>
    </section>
  </div>
</template>
