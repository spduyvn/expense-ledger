<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { accountTypes } from '../../core/accounts'
import { parseMoney } from '../../utils/money'
import { accountIcons, categoryStyle } from '../../utils/category'
import { useApp, useBackHandler } from '../app'
import { displayAmount, pressKey } from '../logic'
import Icon from '../../components/Icon.vue'

const { overlay, preferences, ledger, entryActions, notifications } = useApp()
const { moneyUnit, fmt } = preferences
const { tags } = ledger
const { frequentSuggestions, applySuggestion } = entryActions
const { input, note, selectedAccountType, selectedTag, entryDirection, countsTowardDaily, transferMode, transferAccountType, submit } = entryActions
const { actionLoading } = notifications
const typingNote = ref(false)
const close = () => { overlay.value = null }
useBackHandler(close)

const kinds = [{ label: 'Chi', direction: -1 }, { label: 'Thu', direction: 1 }, { label: 'Chuyển', transfer: true }]
const kindOn = (kind) => kind.transfer ? transferMode.value : !transferMode.value && entryDirection.value === kind.direction
function pickKind(kind) {
  transferMode.value = Boolean(kind.transfer)
  if (!kind.transfer) entryDirection.value = kind.direction
}

const keys = computed(() => ['1', '2', '3', '4', '5', '6', '7', '8', '9', moneyUnit.value === 'k' ? ',' : '000', '0', 'back'])
const press = (key) => { input.value = pressKey(input.value, key, moneyUnit.value) }
const color = computed(() => transferMode.value ? '' : entryDirection.value < 0 ? 'neg' : 'pos')
const sign = computed(() => transferMode.value ? '' : entryDirection.value < 0 ? '−' : '+')
const ready = computed(() => Boolean(parseMoney(input.value, moneyUnit.value)))

async function save() {
  const source = selectedAccountType.value
  await submit()
  if (source && overlay.value !== 'add') {
    try { localStorage.setItem('dmoney-mobile-source', source) } catch { /* không bắt buộc */ }
  }
}

onMounted(() => {
  input.value = ''
  note.value = ''
  if (selectedAccountType.value) return
  try {
    const saved = localStorage.getItem('dmoney-mobile-source')
    if (accountTypes.some((account) => account.value === saved)) selectedAccountType.value = saved
  } catch { /* người dùng tự chọn nguồn tiền */ }
})
onUnmounted(() => {
  transferMode.value = false
  entryDirection.value = -1
})
</script>

<template>
  <div class="overlay" role="dialog" aria-modal="true" aria-label="Ghi giao dịch">
    <header class="topbar"><h1>Ghi giao dịch</h1><button type="button" class="icon-btn filled" aria-label="Đóng" @click="close"><Icon name="close" /></button></header>
    <main class="screen add-screen">
      <div class="segmented" role="group" aria-label="Loại giao dịch"><button v-for="kind in kinds" :key="kind.label" type="button" :class="{ on: kindOn(kind) }" :aria-pressed="kindOn(kind)" @click="pickKind(kind)">{{ kind.label }}</button></div>
      <p class="amount-display" :class="color" aria-live="polite">{{ sign }}{{ displayAmount(input, moneyUnit) }}</p>
      <div v-if="frequentSuggestions.length && !transferMode" class="chips scroll" role="group" aria-label="Giao dịch hay dùng"><button v-for="suggestion in frequentSuggestions" :key="suggestion.note" type="button" class="chip" @click="applySuggestion(suggestion)">{{ suggestion.note }} · {{ fmt(suggestion.amount) }}</button></div>
      <p v-if="transferMode" class="muted">Từ</p>
      <div class="segmented accounts-pick" role="group" aria-label="Nguồn tiền"><button v-for="account in accountTypes" :key="account.value" type="button" :class="{ on: selectedAccountType === account.value }" :aria-pressed="selectedAccountType === account.value" @click="selectedAccountType = account.value"><Icon :name="accountIcons[account.value]" :size="18" />{{ account.label }}</button></div>
      <template v-if="transferMode">
        <p class="muted">Đến</p>
        <div class="segmented accounts-pick" role="group" aria-label="Tài khoản nhận"><button v-for="account in accountTypes" :key="account.value" type="button" :class="{ on: transferAccountType === account.value }" :aria-pressed="transferAccountType === account.value" @click="transferAccountType = account.value"><Icon :name="accountIcons[account.value]" :size="18" />{{ account.label }}</button></div>
      </template>
      <div v-else class="chips scroll" role="group" aria-label="Thẻ"><button v-for="tag in tags" :key="tag.id" type="button" class="chip" :class="{ on: selectedTag === tag.name }" :aria-pressed="selectedTag === tag.name" @click="selectedTag = selectedTag === tag.name ? null : tag.name"><span :style="{ color: categoryStyle(tag.name).color, display: 'flex' }"><Icon :name="categoryStyle(tag.name).icon" :size="18" /></span>{{ tag.name }}</button></div>
      <input v-model="note" class="input" type="text" aria-label="Ghi chú" placeholder="Ghi chú (tuỳ chọn)" enterkeyhint="done" @focus="typingNote = true" @blur="typingNote = false" @keydown.enter.prevent="$event.target.blur()">
      <label v-if="!transferMode" class="switch">Tính vào thu chi ngày<input v-model="countsTowardDaily" type="checkbox"></label>
    </main>
    <div class="add-footer">
      <div v-show="!typingNote" class="keypad">
        <button v-for="key in keys" :key="key" type="button" :aria-label="key === 'back' ? 'Xoá một số' : key" @click="press(key)"><Icon v-if="key === 'back'" name="backspace" /><template v-else>{{ key }}</template></button>
      </div>
      <button type="button" class="btn primary block" :disabled="!ready || actionLoading.entry" @click="save">{{ actionLoading.entry ? 'Đang lưu…' : transferMode ? 'Chuyển tiền' : 'Ghi sổ' }}</button>
    </div>
  </div>
</template>
