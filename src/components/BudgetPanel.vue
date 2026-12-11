<script setup>
import { ref } from 'vue'
import { parseMoney, toMoneyInput } from '../utils/money'

const props = defineProps({
  available: { type: Boolean, default: true },
  progress: { type: Array, required: true },
  tags: { type: Array, required: true },
  moneyUnit: { type: String, default: 'k' },
  saving: { type: Boolean, default: false },
  formatAmount: { type: Function, required: true }
})

const emit = defineEmits(['save', 'delete'])

const tag = ref('')
const amountText = ref('')
const formError = ref('')

function edit(item) {
  tag.value = item.tag
  amountText.value = toMoneyInput(item.limit, props.moneyUnit)
  formError.value = ''
}

function submit() {
  const amount = parseMoney(amountText.value, props.moneyUnit)
  if (!tag.value) formError.value = 'Chọn thẻ'
  else if (!amount) formError.value = 'Nhập hạn mức hợp lệ'
  else {
    formError.value = ''
    emit('save', { tag: tag.value, amount })
    amountText.value = ''
  }
}

function statusLabel(item) {
  if (item.status === 'over') return `Vượt ${props.formatAmount(-item.remaining)}`
  return `Còn ${props.formatAmount(item.remaining)}`
}
</script>

<template>
  <section class="card budget-panel" aria-labelledby="budget-title">
    <div class="card-head"><h3 id="budget-title">Ngân sách theo thẻ</h3><span class="muted">{{ progress.length }} thẻ</span></div>
    <p v-if="!available" class="empty">Chưa có bảng ngân sách. Chạy đoạn SQL “budgets” trong supabase_schema.sql ở Supabase SQL Editor để bật tính năng này.</p>
    <template v-else>
      <ul v-if="progress.length" class="budget-list">
        <li v-for="item in progress" :key="item.id" :class="`budget-${item.status}`">
          <div class="budget-line"><strong>{{ item.tag }}</strong><span>{{ formatAmount(item.spent) }} / {{ formatAmount(item.limit) }}</span></div>
          <div class="budget-track" role="progressbar" :aria-label="`Ngân sách ${item.tag}`" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.min(100, Math.round(item.ratio * 100))"><span :style="{ width: `${Math.min(100, item.ratio * 100)}%` }"></span></div>
          <div class="budget-line"><small class="budget-status">{{ Math.round(item.ratio * 100) }}% · {{ statusLabel(item) }}</small><span><button type="button" class="link-btn" @click="edit(item)">Sửa</button><button type="button" class="text-danger" :disabled="saving" @click="$emit('delete', item)">Xoá</button></span></div>
        </li>
      </ul>
      <p v-else class="empty">Chưa đặt ngân sách nào. Chọn thẻ và hạn mức hằng tháng bên dưới.</p>
      <form class="budget-form" @submit.prevent="submit">
        <label class="sr-only" for="budget-tag">Thẻ</label>
        <select id="budget-tag" v-model="tag">
          <option value="" disabled>Chọn thẻ</option>
          <option v-for="item in tags" :key="item.id" :value="item.name">{{ item.name }}</option>
        </select>
        <label class="sr-only" for="budget-amount">Hạn mức mỗi tháng</label>
        <input id="budget-amount" v-model="amountText" type="text" inputmode="decimal" placeholder="Hạn mức / tháng (ví dụ 2000k)" />
        <button type="submit" class="add-btn" :disabled="saving">{{ saving ? 'Đang lưu…' : 'Lưu ngân sách' }}</button>
        <p v-if="formError" class="debt-modal-error" role="alert">{{ formError }}</p>
      </form>
    </template>
  </section>
</template>
