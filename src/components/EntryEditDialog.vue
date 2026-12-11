<script setup>
import { ref } from 'vue'
import { entryToForm, formToChanges } from '../utils/entryEdit'

const props = defineProps({
  entry: { type: Object, required: true },
  accountTypes: { type: Array, required: true },
  tags: { type: Array, required: true },
  moneyUnit: { type: String, default: 'k' },
  timeZone: { type: String, required: true },
  saving: { type: Boolean, default: false }
})

const emit = defineEmits(['close', 'save'])

const initial = entryToForm(props.entry, props.moneyUnit, props.timeZone)
const direction = ref(initial.direction)
const amountText = ref(initial.amountText)
const note = ref(initial.note)
const accountType = ref(initial.accountType)
const tag = ref(initial.tag)
const countsTowardDaily = ref(initial.countsTowardDaily)
const dateText = ref(initial.date)
const timeText = ref(initial.time)
const formError = ref('')

function submit() {
  const result = formToChanges({
    direction: direction.value, amountText: amountText.value, note: note.value, accountType: accountType.value,
    tag: tag.value, countsTowardDaily: countsTowardDaily.value, date: dateText.value, time: timeText.value
  }, initial, props.moneyUnit, props.timeZone)
  formError.value = result.error || ''
  if (result.changes) emit('save', result.changes)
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
