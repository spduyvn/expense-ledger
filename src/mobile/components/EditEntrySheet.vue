<script setup>
import { ref } from 'vue'
import { accountTypes } from '../../core/accounts'
import { entryToForm, formToChanges } from '../../utils/entryEdit'
import { categoryStyle } from '../../utils/category'
import { useApp } from '../app'
import Icon from '../../components/Icon.vue'
import Sheet from './Sheet.vue'

const { preferences, ledger, entryActions, notifications } = useApp()
const { moneyUnit, dayResetTimeZone } = preferences
const { tags } = ledger
const entry = entryActions.editingEntry.value

const initial = entryToForm(entry, moneyUnit.value, dayResetTimeZone.value)
const form = ref({ ...initial })
const formError = ref('')

function save() {
  const result = formToChanges(form.value, initial, moneyUnit.value, dayResetTimeZone.value)
  formError.value = result.error || ''
  if (result.changes) entryActions.saveEdit(result.changes)
}
</script>

<template>
  <Sheet title="Sửa giao dịch" @close="entryActions.closeEdit()">
    <form class="stack" @submit.prevent="save">
      <div class="segmented" role="group" aria-label="Loại giao dịch">
        <button type="button" :class="{ on: form.direction === -1 }" :aria-pressed="form.direction === -1" @click="form.direction = -1">Chi</button>
        <button type="button" :class="{ on: form.direction === 1 }" :aria-pressed="form.direction === 1" @click="form.direction = 1">Thu</button>
      </div>
      <label class="field">Số tiền<input v-model="form.amountText" class="input" type="text" inputmode="decimal" :placeholder="moneyUnit === 'k' ? '50k' : '50.000'"></label>
      <div class="segmented accounts-pick" role="group" aria-label="Nguồn tiền"><button v-for="account in accountTypes" :key="account.value" type="button" :class="{ on: form.accountType === account.value }" :aria-pressed="form.accountType === account.value" @click="form.accountType = account.value">{{ account.label }}</button></div>
      <div class="chips scroll" role="group" aria-label="Thẻ">
        <button v-for="tag in tags" :key="tag.id" type="button" class="chip" :class="{ on: form.tag === tag.name }" :aria-pressed="form.tag === tag.name" @click="form.tag = form.tag === tag.name ? null : tag.name"><span :style="{ color: categoryStyle(tag.name).color, display: 'flex' }"><Icon :name="categoryStyle(tag.name).icon" :size="18" /></span>{{ tag.name }}</button>
        <button v-if="form.tag && !tags.some((tag) => tag.name === form.tag)" type="button" class="chip on" aria-pressed="true" @click="form.tag = null">{{ form.tag }}</button>
      </div>
      <label class="field">Ghi chú<input v-model="form.note" class="input" type="text" placeholder="Ghi chú (tuỳ chọn)"></label>
      <div class="grid2">
        <label class="field">Ngày<input v-model="form.date" class="input" type="date"></label>
        <label class="field">Giờ<input v-model="form.time" class="input" type="time"></label>
      </div>
      <label class="switch">Tính vào thu chi ngày<input v-model="form.countsTowardDaily" type="checkbox"></label>
      <p v-if="formError" class="neg" role="alert">{{ formError }}</p>
      <div class="actions">
        <button type="button" class="btn" :disabled="notifications.actionLoading.value['edit-entry']" @click="entryActions.closeEdit()">Huỷ</button>
        <button type="submit" class="btn primary" :disabled="notifications.actionLoading.value['edit-entry']">{{ notifications.actionLoading.value['edit-entry'] ? 'Đang lưu…' : 'Lưu thay đổi' }}</button>
      </div>
    </form>
  </Sheet>
</template>
