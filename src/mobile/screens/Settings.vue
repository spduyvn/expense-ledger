<script setup>
import { computed } from 'vue'
import { textSizes } from '../../core/usePreferences'
import { browserTimeZone } from '../../utils/date'
import { useApp, useBackHandler } from '../app'
import Icon from '../../components/Icon.vue'
import LocalData from '../components/LocalData.vue'
import SyncData from '../components/SyncData.vue'
import DataExchange from '../components/DataExchange.vue'
import ReminderCard from '../components/ReminderCard.vue'
import Sheet from '../components/Sheet.vue'
import CategoryIcon from '../../components/CategoryIcon.vue'
import { categoryStyle } from '../../utils/category'
import { accountKey, debtKey } from '../../utils/hiddenItems'
import { accountTypes } from '../../core/accounts'
import { parseMoney, toMoneyInput } from '../../utils/money'

const { openEvents, localMode, overlay, preferences, ledger, tagActions, debtActions, spendAlertActions } = useApp()
const { spendAlert, setSpendAlert } = spendAlertActions
const limitText = (value) => (value ? toMoneyInput(value, moneyUnit.value) : '')
const changeLimit = (key, event) => setSpendAlert({ ...spendAlert.value, [key]: parseMoney(event.target.value, moneyUnit.value) || 0 })
const { moneyUnit, dayResetTimeZone, followsSystemTimeZone, dayResetHour, balancesHidden, textSize, setTextSize, setMoneyUnit, setDayResetTimeZone, setDayResetHour, toggleBalances } = preferences
const { tags, events } = ledger
const { tagModalOpen, tagInput, editingTagId, editingTagName, openTagModal, closeTagModal, startTagEdit, cancelTagEdit, submitTag, saveTag, removeTag } = tagActions

const close = () => { overlay.value = null }
useBackHandler(close)
const themes = [{ value: 'system', label: 'Tự động' }, { value: 'light', label: 'Sáng' }, { value: 'dark', label: 'Tối' }]
const timeZones = [
  ['Asia/Ho_Chi_Minh', 'Việt Nam (GMT+7)'], ['Asia/Bangkok', 'Bangkok (GMT+7)'], ['Asia/Singapore', 'Singapore (GMT+8)'], ['Asia/Tokyo', 'Tokyo (GMT+9)'],
  ['America/Los_Angeles', 'Los Angeles'], ['America/New_York', 'New York'], ['Europe/London', 'London']
]
const systemTimeZone = browserTimeZone()
// Múi giờ đã lưu có thể nằm ngoài danh sách: vẫn phải hiện được lựa chọn hiện tại.
const zoneOptions = computed(() => followsSystemTimeZone.value || timeZones.some(([value]) => value === dayResetTimeZone.value)
  ? timeZones
  : [[dayResetTimeZone.value, dayResetTimeZone.value], ...timeZones])
const resetHours = Array.from({ length: 13 }, (_, hour) => ({ value: hour, label: `${String(hour).padStart(2, '0')}:00` }))
</script>

<template>
  <div class="overlay" role="dialog" aria-modal="true" aria-label="Cài đặt">
    <header class="topbar"><button type="button" class="icon-btn" aria-label="Quay lại" @click="close"><Icon name="back" /></button><h1>Cài đặt</h1></header>
    <main class="screen">
      <section class="card stack">
        <b>Cỡ chữ</b>
        <div class="segmented"><button v-for="size in textSizes" :key="size.value" type="button" :class="{ on: textSize === size.value }" :aria-pressed="textSize === size.value" @click="setTextSize(size.value)">{{ size.label }}</button></div>
        <p>Xem trước: Phở bò buổi sáng · −45k</p>
      </section>
      <section class="card stack">
        <b>Đơn vị tiền</b>
        <div class="segmented"><button type="button" :class="{ on: moneyUnit === 'k' }" @click="setMoneyUnit('k')">k · nghìn đồng</button><button type="button" :class="{ on: moneyUnit === 'vnd' }" @click="setMoneyUnit('vnd')">đ · đủ đồng</button></div>
      </section>
      <section class="card stack">
        <b>Chủ đề</b>
        <div class="segmented"><button v-for="item in themes" :key="item.value" type="button" :class="{ on: preferences.theme.value === item.value }" @click="preferences.setTheme(item.value)">{{ item.label }}</button></div>
        <label class="switch">Ẩn số dư<input type="checkbox" :checked="balancesHidden" @change="toggleBalances"></label>
      </section>
      <section class="card stack">
        <b>Cảnh báo chi tiêu</b>
        <p class="muted">Báo ngay khi tổng chi vượt ngưỡng. Để trống để tắt ({{ moneyUnit === 'k' ? 'nghìn đồng' : 'đồng' }}).</p>
        <label class="field">Ngưỡng chi mỗi ngày<input class="input" type="text" inputmode="decimal" placeholder="Ví dụ: 500" :value="limitText(spendAlert.daily)" @change="changeLimit('daily', $event)"></label>
        <label class="field">Ngưỡng chi mỗi tháng<input class="input" type="text" inputmode="decimal" placeholder="Ví dụ: 10000" :value="limitText(spendAlert.monthly)" @change="changeLimit('monthly', $event)"></label>
      </section>
      <section class="card stack">
        <b>Ẩn số tiền từng mục</b>
        <p class="muted">Số tổng gộp nhiều mục cũng được ẩn theo để không suy ngược ra được.</p>
        <label v-for="account in accountTypes" :key="account.value" class="switch">{{ account.label }}<input type="checkbox" :checked="preferences.hiddenItems.value.includes(accountKey(account.value))" @change="preferences.toggleHidden(accountKey(account.value))"></label>
        <label v-for="debt in debtActions.debts.value" :key="debt.id" class="switch">{{ debt.debt_type === 'lent' ? 'Cho vay' : 'Nợ' }} · {{ debt.name }}<input type="checkbox" :checked="preferences.hiddenItems.value.includes(debtKey(debt.id))" @change="preferences.toggleHidden(debtKey(debt.id))"></label>
      </section>
      <section class="card stack">
        <label class="field">Múi giờ<select class="input" :value="followsSystemTimeZone ? '' : dayResetTimeZone" @change="setDayResetTimeZone($event.target.value)"><option value="">Theo hệ thống ({{ systemTimeZone }})</option><option v-for="[value, label] in zoneOptions" :key="value" :value="value">{{ label }}</option></select></label>
        <label class="field">Giờ reset thu nhập ngày<select class="input" :value="dayResetHour" @change="setDayResetHour($event.target.value)"><option v-for="hour in resetHours" :key="hour.value" :value="hour.value">{{ hour.label }}</option></select></label>
        <p class="muted">Khoản ghi trước giờ reset được tính cho ngày hôm trước.</p>
      </section>
      <button type="button" class="card nav-card" @click="openTagModal"><CategoryIcon icon="bag" color="#cf4a82" /><span class="row-main"><b>Quản lý thẻ</b><span class="muted">{{ tags.length }} thẻ</span></span><Icon name="right" :size="20" /></button>
      <button type="button" class="card nav-card" @click="openEvents"><CategoryIcon icon="flag" color="#4f63c8" /><span class="row-main"><b>Sự kiện</b><span class="muted">{{ events.length }} sự kiện</span></span><Icon name="right" :size="20" /></button>
      <ReminderCard />
      <DataExchange />
      <LocalData v-if="localMode" />
      <SyncData v-else />
    </main>

    <Sheet v-if="tagModalOpen" title="Quản lý thẻ" @close="closeTagModal">
      <form class="actions" @submit.prevent="submitTag"><input v-model="tagInput" class="input" type="text" aria-label="Tên thẻ mới" placeholder="Tên thẻ mới"><button type="submit" class="btn primary" style="flex: 0 0 auto">Thêm</button></form>
      <div class="card list">
        <div v-for="tag in tags" :key="tag.id" class="row">
          <template v-if="editingTagId === tag.id">
            <input v-model="editingTagName" class="input" type="text" aria-label="Tên thẻ" @keyup.enter="saveTag(tag)">
            <button type="button" class="link-btn" @click="saveTag(tag)">Lưu</button>
            <button type="button" class="link-btn" @click="cancelTagEdit">Huỷ</button>
          </template>
          <template v-else>
            <CategoryIcon :icon="categoryStyle(tag.name).icon" :color="categoryStyle(tag.name).color" :size="36" />
            <span class="row-main">{{ tag.name }}</span>
            <button type="button" class="link-btn" @click="startTagEdit(tag)">Sửa</button>
            <button type="button" class="link-btn neg" @click="removeTag(tag)">Xoá</button>
          </template>
        </div>
      </div>
    </Sheet>
  </div>
</template>
