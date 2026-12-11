<script setup>
import { computed, ref } from 'vue'
import { accountLabel, accountTypes } from '../../core/accounts'
import { parseMoney, toMoneyInput } from '../../utils/money'
import { useApp } from '../app'
import { debtKey } from '../../utils/hiddenItems'
import Sheet from '../components/Sheet.vue'
import CategoryIcon from '../../components/CategoryIcon.vue'
import Icon from '../../components/Icon.vue'

const { preferences, debtActions, notifications, confirm } = useApp()
const { balancesHidden, isHidden, isGroupMasked, moneyUnit, utcDateKey, fmt } = preferences
const { debts, currentDebt, currentLent, debtSchedule, createDebt, increaseDebt, submitDebtPayment, editDebt, removeDebt, updateDebtPlan, removeDebtPlan } = debtActions
const { pushToast } = notifications

const selectedId = ref(null)
const form = ref(null)
const scheduleOpen = ref(false)
const saving = ref(false)
const selected = computed(() => debts.value.find((debt) => debt.id === selectedId.value) || null)
const money = (value, hidden = balancesHidden.value) => hidden ? '••••••' : fmt(value)
const totalHidden = computed(() => isGroupMasked('debt:'))
const debtHidden = (debt) => isHidden(debtKey(debt.id))
const monthLabel = (month) => `${month.slice(5, 7)}/${month.slice(0, 4)}`
const dateLabel = (value) => value ? value.split('-').reverse().join('/') : 'chưa đặt'
const progress = (debt) => debt.monthPlanned ? Math.min(100, Math.round(debt.monthPaid / debt.monthPlanned * 100)) : 0
const isLent = (debt) => debt?.debt_type === 'lent'

function openForm(type, extra = {}) {
  const month = utcDateKey(new Date()).slice(0, 7)
  form.value = { type, name: '', amount: '', note: '', dueDate: '', account: 'bank', month, planAmount: '', plans: [], lent: false, ...extra }
}
const startPayment = (amount) => openForm('pay', { debtId: selected.value.id, amount: amount ? toMoneyInput(amount, moneyUnit.value) : '' })
const startPlan = (plan) => openForm('plan', plan ? { month: plan.month.slice(0, 7), amount: toMoneyInput(plan.amount, moneyUnit.value), editing: true } : {})

function addDraftPlan() {
  const amount = parseMoney(form.value.planAmount, moneyUnit.value)
  if (!amount || !form.value.month) return
  const month = `${form.value.month}-01`
  const existing = form.value.plans.find((plan) => plan.month === month)
  if (existing) existing.amount += amount
  else form.value.plans.push({ month, amount })
  form.value.planAmount = ''
}

const titles = { create: 'Thêm khoản', increase: 'Phát sinh thêm', pay: 'Thanh toán', edit: 'Sửa khoản', plan: 'Lịch trả' }

/** Mọi thao tác ghi nợ đều hỏi xác nhận trước khi lưu. */
async function run(action, payload, message, title) {
  if (!await confirm(message, { title, okLabel: 'Xác nhận' })) return false
  saving.value = true
  try {
    return await action(payload)
  } finally {
    saving.value = false
  }
}

async function submitForm() {
  const f = form.value
  const debt = selected.value
  const amount = parseMoney(f.amount, moneyUnit.value)
  const name = f.name.trim()
  const note = f.note.trim() || null
  let done = false

  if (f.type === 'edit') {
    if (!name) return pushToast('Nhập tên khoản nợ')
    done = await run(editDebt, { debtId: debt.id, name, note }, `Lưu thông tin mới cho “${name}”.`, 'Cập nhật khoản nợ?')
  } else if (!amount) {
    return pushToast('Nhập số tiền hợp lệ')
  } else if (f.type === 'create') {
    if (!name) return pushToast(f.lent ? 'Nhập tên người vay' : 'Nhập tên khoản nợ')
    if (f.lent && !f.dueDate) return pushToast('Chọn ngày trả dự kiến')
    done = await run(createDebt, { name, note, amount, plans: [...f.plans], debtType: f.lent ? 'lent' : 'owed', dueDate: f.dueDate || null },
      f.lent ? `Cho “${name}” vay ${fmt(amount)} ₫ từ Tài khoản. Khoản này vẫn tính vào báo cáo ngày và tháng.` : `Tạo “${name}” với dư nợ ban đầu ${fmt(amount)} ₫.`,
      f.lent ? 'Xác nhận cho vay?' : 'Tạo khoản nợ?')
  } else if (f.type === 'increase') {
    done = await run(increaseDebt, { debtId: debt.id, amount, note, plans: [...f.plans] }, `Cộng ${fmt(amount)} ₫ vào tổng nợ “${debt.name}”.`, 'Ghi phát sinh nợ?')
  } else if (f.type === 'pay') {
    if (amount > debt.balance) return pushToast('Số tiền lớn hơn dư nợ')
    done = await run(submitDebtPayment, { debtId: debt.id, amount, accountType: f.account, note },
      isLent(debt) ? `Cộng ${fmt(amount)} ₫ vào ${accountLabel(f.account)} khi “${debt.name}” hoàn trả.` : `Trừ ${fmt(amount)} ₫ khỏi ${accountLabel(f.account)} và tổng nợ “${debt.name}”.`,
      isLent(debt) ? 'Xác nhận đã hoàn trả?' : 'Xác nhận trả nợ?')
  } else if (f.type === 'plan') {
    done = await run(updateDebtPlan, { debtId: debt.id, month: `${f.month}-01`, amount }, `Kế hoạch trả ${fmt(amount)} ₫ cho tháng ${monthLabel(f.month)}.`, 'Lưu lịch trả?')
  }
  if (done) form.value = null
}

const deletePlan = (plan) => run(removeDebtPlan, { debtId: selected.value.id, month: plan.month }, `Xoá kế hoạch trả ${fmt(plan.amount)} ₫ của tháng ${monthLabel(plan.month)}.`, 'Xoá lịch trả?')
async function deleteDebt() {
  const debt = selected.value
  if (await run(removeDebt, { debtId: debt.id }, `Xoá “${debt.name}” cùng toàn bộ lịch trả và lịch sử nợ. Thao tác này không thể hoàn tác.`, 'Xoá khoản nợ?')) selectedId.value = null
}
</script>

<template>
  <main class="screen">
    <div class="title-row"><h1>Khoản nợ</h1><button type="button" class="chip" @click="scheduleOpen = true"><Icon name="calendar" :size="18" />Lịch trả</button></div>
    <section class="hero">
      <div><p class="muted">Tổng đang nợ</p><p class="hero-total">{{ money(currentDebt, totalHidden) }}</p></div>
      <div class="hero-split"><div><i class="income-ink"><Icon name="down" :size="16" /></i><span><span class="muted">Đang cho vay</span><b class="income-ink">{{ money(currentLent, totalHidden) }}</b></span></div></div>
    </section>
    <div class="actions">
      <button type="button" class="btn primary" @click="openForm('create')">Thêm khoản nợ</button>
      <button type="button" class="btn" @click="openForm('create', { lent: true })">Cho vay</button>
    </div>
    <div v-if="!debts.length" class="card empty-state">
      <span><Icon name="card" :size="28" /></span>
      <b>Chưa có khoản nào</b>
      <p class="muted">Ghi lại khoản nợ hoặc cho vay để theo dõi lịch trả.</p>
    </div>
    <button v-for="debt in debts" :key="debt.id" type="button" class="card stack" @click="selectedId = debt.id">
      <span class="line">
        <CategoryIcon :icon="isLent(debt) ? 'down' : 'card'" :color="isLent(debt) ? '#1f8a5b' : '#b4572f'" />
        <span class="row-main"><span class="row-title">{{ debt.name }}</span><span class="muted">{{ isLent(debt) ? `Cho vay · hẹn trả ${dateLabel(debt.due_date)}` : `Tháng này còn ${money(debt.monthRemaining, debtHidden(debt))}` }}</span></span>
        <span class="row-amount">{{ money(debt.balance, debtHidden(debt)) }}</span>
      </span>
      <span v-if="!isLent(debt) && debt.monthPlanned" class="track"><i :style="{ width: `${progress(debt)}%` }"></i></span>
    </button>

    <Sheet v-if="selected" :title="selected.name" @close="selectedId = null">
      <div class="card"><p class="muted">{{ isLent(selected) ? `Còn cho vay · hẹn trả ${dateLabel(selected.due_date)}` : 'Tổng nợ còn lại' }}</p><p class="big">{{ money(selected.balance, debtHidden(selected)) }}</p><p v-if="selected.note" class="muted">{{ selected.note }}</p></div>
      <div v-if="!isLent(selected)" class="card grid3">
        <div><p class="muted">Tháng này</p><b>{{ money(selected.monthPlanned, debtHidden(selected)) }}</b></div>
        <div><p class="muted">Đã trả</p><b>{{ money(selected.monthPaid, debtHidden(selected)) }}</b></div>
        <div><p class="muted">Còn trả</p><b>{{ money(selected.monthRemaining, debtHidden(selected)) }}</b></div>
        <div><p class="muted">Đã trả trước</p><b>{{ money(selected.previousPaid, debtHidden(selected)) }}</b></div>
        <div><p class="muted">Các tháng sau</p><b>{{ money(selected.upcomingDue, debtHidden(selected)) }}</b></div>
      </div>
      <button v-if="!isLent(selected) && selected.monthRemaining > 0" type="button" class="btn primary" @click="startPayment(Math.min(selected.monthRemaining, selected.balance))">Trả tháng này ({{ money(Math.min(selected.monthRemaining, selected.balance)) }})</button>
      <div class="actions">
        <button type="button" class="btn" @click="startPayment()">{{ isLent(selected) ? 'Đã hoàn trả' : 'Thanh toán' }}</button>
        <button v-if="!isLent(selected)" type="button" class="btn" @click="openForm('increase')">Phát sinh</button>
      </div>
      <section v-if="!isLent(selected)" class="card">
        <div class="line"><b>Lịch trả</b><button type="button" class="link-btn" @click="startPlan()">Thêm lịch</button></div>
        <p v-if="!selected.plans.length" class="empty">Chưa có kế hoạch trả.</p>
        <div v-for="plan in selected.plans" :key="plan.month" class="row">
          <span class="row-main"><span>{{ monthLabel(plan.month) }}</span><span class="muted">{{ money(plan.amount) }}</span></span>
          <button type="button" class="link-btn" @click="startPlan(plan)">Sửa</button>
          <button type="button" class="link-btn neg" @click="deletePlan(plan)">Xoá</button>
        </div>
      </section>
      <section class="card">
        <b>Phát sinh gần đây</b>
        <div v-for="entry in selected.entries.slice(0, 6)" :key="entry.id" class="row">
          <span class="row-main">{{ entry.note || (entry.amount < 0 ? 'Thanh toán' : 'Phát sinh') }}</span>
          <b :class="entry.amount < 0 ? 'pos' : 'neg'">{{ entry.amount < 0 ? '−' : '+' }}{{ money(Math.abs(entry.amount)) }}</b>
        </div>
      </section>
      <div class="actions">
        <button type="button" class="btn" @click="openForm('edit', { name: selected.name, note: selected.note || '' })">Sửa khoản</button>
        <button type="button" class="btn danger" @click="deleteDebt">Xoá khoản</button>
      </div>
    </Sheet>

    <Sheet v-if="form" :title="form.type === 'create' && form.lent ? 'Cho người khác vay' : titles[form.type]" @close="form = null">
      <form class="stack" @submit.prevent="submitForm">
        <label v-if="form.type === 'create' || form.type === 'edit'" class="field">{{ form.lent ? 'Người vay' : 'Tên khoản nợ' }}<input v-model="form.name" class="input" type="text"></label>
        <label v-if="form.type === 'plan'" class="field">Tháng trả<input v-model="form.month" class="input" type="month" :disabled="form.editing"></label>
        <label v-if="form.type !== 'edit'" class="field">Số tiền ({{ moneyUnit === 'k' ? 'nghìn đồng' : 'đồng' }})<input v-model="form.amount" class="input" type="text" inputmode="decimal"></label>
        <label v-if="form.type === 'create' && form.lent" class="field">Ngày trả dự kiến<input v-model="form.dueDate" class="input" type="date"></label>
        <p v-if="form.type === 'create' && form.lent" class="muted">Tiền sẽ trừ từ Tài khoản và vẫn tính vào báo cáo.</p>
        <label v-if="form.type === 'pay'" class="field">Nguồn tiền<select v-model="form.account" class="input"><option v-for="account in accountTypes" :key="account.value" :value="account.value">{{ account.label }}</option></select></label>
        <label v-if="form.type !== 'plan'" class="field">Ghi chú<input v-model="form.note" class="input" type="text" placeholder="Tuỳ chọn"></label>
        <div v-if="form.type === 'increase' || (form.type === 'create' && !form.lent)" class="card stack">
          <b>Phân bổ lịch trả (tuỳ chọn)</b>
          <div class="grid2"><input v-model="form.month" class="input" type="month" aria-label="Tháng trả"><input v-model="form.planAmount" class="input" type="text" inputmode="decimal" aria-label="Số tiền trả" placeholder="Số tiền"></div>
          <button type="button" class="btn" @click="addDraftPlan">Thêm vào lịch</button>
          <div v-for="plan in form.plans" :key="plan.month" class="line"><span>{{ monthLabel(plan.month) }} · {{ fmt(plan.amount) }}</span><button type="button" class="link-btn neg" @click="form.plans = form.plans.filter((item) => item !== plan)">Bỏ</button></div>
        </div>
        <button type="submit" class="btn primary" :disabled="saving">{{ saving ? 'Đang lưu…' : 'Tiếp tục' }}</button>
      </form>
    </Sheet>

    <Sheet v-if="scheduleOpen" title="Lịch trả nợ" @close="scheduleOpen = false">
      <p v-if="!debtSchedule.length" class="empty">Chưa có lịch trả cho các tháng tiếp theo.</p>
      <section v-for="month in debtSchedule" :key="month.key" class="card stack">
        <div class="line"><b>Tháng {{ monthLabel(month.key) }}</b><b>{{ money(month.total, totalHidden) }}</b></div>
        <div v-for="item in month.items" :key="item.debtId" class="line muted"><span>{{ item.name }}</span><span>{{ money(item.amount, isHidden(debtKey(item.debtId))) }}</span></div>
      </section>
    </Sheet>
  </main>
</template>
