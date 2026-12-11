<script setup>
import Icon from './Icon.vue'
import { accountIcons, categoryStyle } from '../utils/category'

defineProps({
  input: { type: String, required: true },
  note: { type: String, required: true },
  selectedAccountType: { type: String, default: null },
  selectedTag: { type: String, default: null },
  entryDirection: { type: Number, required: true },
  countsTowardDaily: { type: Boolean, required: true },
  transferMode: { type: Boolean, default: false },
  transferAccountType: { type: String, default: null },
  accountTypes: { type: Array, required: true },
  tags: { type: Array, required: true },
  loading: { type: Boolean, default: false },
  moneyUnit: { type: String, default: 'k' },
  suggestions: { type: Array, default: () => [] },
  formatAmount: { type: Function, default: (value) => String(value) }
})

defineEmits(['update:input', 'update:note', 'update:selected-account-type', 'update:selected-tag', 'update:entry-direction', 'update:counts-toward-daily', 'update:transfer-mode', 'update:transfer-account-type', 'apply-suggestion', 'submit'])
</script>

<template>
  <form class="card entry-form" @submit.prevent="$emit('submit')">
    <div class="segmented" role="group" aria-label="Loại giao dịch">
      <button type="button" :class="{ active: !transferMode && entryDirection === -1 }" :aria-pressed="!transferMode && entryDirection === -1" @click="$emit('update:transfer-mode', false); $emit('update:entry-direction', -1)">Chi</button>
      <button type="button" :class="{ active: !transferMode && entryDirection === 1 }" :aria-pressed="!transferMode && entryDirection === 1" @click="$emit('update:transfer-mode', false); $emit('update:entry-direction', 1)">Thu</button>
      <button type="button" :class="{ active: transferMode }" :aria-pressed="transferMode" @click="$emit('update:transfer-mode', true)">Chuyển</button>
    </div>
    <label class="amount-field" :class="transferMode ? '' : entryDirection === -1 ? 'neg' : 'pos'">
      <span class="sr-only">Số tiền giao dịch</span>
      <span aria-hidden="true">{{ transferMode ? '⇄' : entryDirection === -1 ? '−' : '+' }}</span>
      <input :value="input" type="text" inputmode="decimal" :placeholder="moneyUnit === 'k' ? '50k hoặc 50k cà phê' : '50.000 hoặc 50.000 cà phê'" @input="$emit('update:input', $event.target.value)" />
    </label>
    <div v-if="suggestions.length" class="chips quick-suggestions" role="group" aria-label="Giao dịch hay dùng">
      <button v-for="suggestion in suggestions" :key="suggestion.note" type="button" class="chip" :title="`${suggestion.direction === -1 ? '−' : '+'}${formatAmount(suggestion.amount)}`" @click="$emit('apply-suggestion', suggestion)">{{ suggestion.note }} · {{ formatAmount(suggestion.amount) }}</button>
    </div>
    <div class="account-pick" role="group" :aria-label="transferMode ? 'Chuyển từ' : 'Nguồn tiền'">
      <span v-if="transferMode" class="field-label">Từ</span>
      <button v-for="account in accountTypes" :key="account.value" type="button" :class="{ active: selectedAccountType === account.value }" :aria-pressed="selectedAccountType === account.value" @click="$emit('update:selected-account-type', account.value)"><Icon :name="accountIcons[account.value]" :size="20" />{{ account.label }}</button>
    </div>
    <div v-if="transferMode" class="account-pick" role="group" aria-label="Tài khoản nhận">
      <span class="field-label">Đến</span>
      <button v-for="account in accountTypes" :key="account.value" type="button" :class="{ active: transferAccountType === account.value }" :aria-pressed="transferAccountType === account.value" @click="$emit('update:transfer-account-type', account.value)"><Icon :name="accountIcons[account.value]" :size="20" />{{ account.label }}</button>
    </div>
    <fieldset v-if="tags.length" class="chips">
      <legend>Thẻ (tuỳ chọn)</legend>
      <button v-for="tag in tags" :key="tag.id" type="button" class="chip" :class="{ active: selectedTag === tag.name }" :aria-pressed="selectedTag === tag.name" @click="$emit('update:selected-tag', selectedTag === tag.name ? null : tag.name)">
        <span :style="{ color: categoryStyle(tag.name).color }"><Icon :name="categoryStyle(tag.name).icon" :size="18" /></span>{{ tag.name }}
      </button>
    </fieldset>
    <label class="sr-only" for="entry-note">Ghi chú giao dịch</label>
    <input id="entry-note" :value="note" class="note-input" type="text" placeholder="Ghi chú (tuỳ chọn)" @input="$emit('update:note', $event.target.value)" />
    <label v-if="!transferMode" class="daily-toggle">
      <span>Tính thu nhập ngày</span>
      <input :checked="countsTowardDaily" type="checkbox" role="switch" aria-label="Tính giao dịch vào thu nhập ngày" @change="$emit('update:counts-toward-daily', $event.target.checked)" />
      <span class="toggle-track" aria-hidden="true"><span></span></span>
    </label>
    <button type="submit" class="add-btn" :disabled="loading">{{ loading ? 'Đang lưu…' : (transferMode ? 'Chuyển tiền' : 'Ghi sổ') }}</button>
  </form>
</template>
