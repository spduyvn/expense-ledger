<script setup>
import { ref } from 'vue'
import { parseMoney, toMoneyInput } from '../../utils/money'
import { categoryStyle } from '../../utils/category'
import { useApp } from '../app'
import Icon from '../../components/Icon.vue'
import Sheet from './Sheet.vue'

const { preferences, ledger, budgetActions, notifications } = useApp()
const { fmt, moneyUnit } = preferences
const { tags } = ledger
const { budgetsAvailable, budgetProgress, submitBudget, removeBudget } = budgetActions

const editing = ref(false)
const tag = ref('')
const amountText = ref('')
const formError = ref('')

function open(item) {
  tag.value = item?.tag || ''
  amountText.value = item ? toMoneyInput(item.limit, moneyUnit.value) : ''
  formError.value = ''
  editing.value = true
}

async function save() {
  const amount = parseMoney(amountText.value, moneyUnit.value)
  if (!tag.value) formError.value = 'Chọn thẻ'
  else if (!amount) formError.value = 'Nhập hạn mức hợp lệ'
  else {
    await submitBudget({ tag: tag.value, amount })
    editing.value = false
  }
}

async function remove(item) {
  await removeBudget(item)
  editing.value = false
}

const status = (item) => item.status === 'over' ? `Vượt ${fmt(-item.remaining)}` : `Còn ${fmt(item.remaining)}`
const barColor = (item) => item.status === 'over' ? 'var(--red)' : item.status === 'warn' ? '#c58a22' : 'var(--green)'
</script>

<template>
  <section class="card stack">
    <div class="line"><b>Ngân sách theo thẻ</b><button v-if="budgetsAvailable" type="button" class="link-btn" @click="open()">Đặt ngân sách</button></div>
    <p v-if="!budgetsAvailable" class="muted">Chưa có bảng ngân sách trên tài khoản. Chạy đoạn SQL “budgets” trong supabase_schema.sql để bật tính năng này.</p>
    <p v-else-if="!budgetProgress.length" class="muted">Chưa đặt ngân sách nào. Đặt hạn mức chi hằng tháng cho từng thẻ để theo dõi mức tiêu.</p>
    <button v-for="item in budgetProgress" :key="item.id" type="button" class="budget-item" :aria-label="`Sửa ngân sách ${item.tag}`" @click="open(item)">
      <span class="line"><b>{{ item.tag }}</b><span class="row-amount">{{ fmt(item.spent) }} / {{ fmt(item.limit) }}</span></span>
      <span class="track" role="progressbar" :aria-valuenow="Math.min(100, Math.round(item.ratio * 100))" aria-valuemin="0" aria-valuemax="100"><i :style="{ width: `${Math.min(100, item.ratio * 100)}%`, background: barColor(item) }"></i></span>
      <span class="muted" :class="{ neg: item.status === 'over' }">{{ Math.round(item.ratio * 100) }}% · {{ status(item) }}</span>
    </button>
  </section>

  <Sheet v-if="editing" title="Ngân sách tháng" @close="editing = false">
    <form class="stack" @submit.prevent="save">
      <div class="chips scroll" role="group" aria-label="Thẻ">
        <button v-for="item in tags" :key="item.id" type="button" class="chip" :class="{ on: tag === item.name }" :aria-pressed="tag === item.name" @click="tag = item.name"><span :style="{ color: categoryStyle(item.name).color, display: 'flex' }"><Icon :name="categoryStyle(item.name).icon" :size="18" /></span>{{ item.name }}</button>
      </div>
      <label class="field">Hạn mức mỗi tháng<input v-model="amountText" class="input" type="text" inputmode="decimal" :placeholder="moneyUnit === 'k' ? '2000k' : '2.000.000'"></label>
      <p v-if="formError" class="neg" role="alert">{{ formError }}</p>
      <button type="submit" class="btn primary block" :disabled="notifications.actionLoading.value.budget">{{ notifications.actionLoading.value.budget ? 'Đang lưu…' : 'Lưu ngân sách' }}</button>
      <button v-if="budgetProgress.some((item) => item.tag === tag)" type="button" class="btn danger block" @click="remove(budgetProgress.find((item) => item.tag === tag))">Xoá ngân sách này</button>
    </form>
  </Sheet>
</template>
