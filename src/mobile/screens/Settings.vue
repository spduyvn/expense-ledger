<script setup>
import { computed } from 'vue'
import { textSizes } from '../../core/usePreferences'
import { browserTimeZone } from '../../utils/date'
import { useApp, useBackHandler } from '../app'
import Icon from '../components/Icon.vue'
import LocalData from '../components/LocalData.vue'
import SyncData from '../components/SyncData.vue'
import Sheet from '../components/Sheet.vue'

const { openEvents, localMode, overlay, theme, preferences, ledger, tagActions } = useApp()
const { moneyUnit, dayResetTimeZone, followsSystemTimeZone, dayResetHour, balancesHidden, textSize, setTextSize, setMoneyUnit, setDayResetTimeZone, setDayResetHour, toggleBalances } = preferences
const { tags, events } = ledger
const { tagModalOpen, tagInput, editingTagId, editingTagName, openTagModal, closeTagModal, startTagEdit, cancelTagEdit, submitTag, saveTag, removeTag } = tagActions

const close = () => { overlay.value = null }
useBackHandler(close)
const themes = [{ value: 'system', label: 'Theo hệ thống' }, { value: 'light', label: 'Sáng' }, { value: 'dark', label: 'Tối' }]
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
        <div class="chips"><button v-for="size in textSizes" :key="size.value" type="button" class="chip" :class="{ on: textSize === size.value }" :aria-pressed="textSize === size.value" @click="setTextSize(size.value)">{{ size.label }}</button></div>
        <p>Xem trước: Phở bò buổi sáng · −45k</p>
      </section>
      <section class="card stack">
        <b>Đơn vị tiền</b>
        <div class="chips"><button type="button" class="chip" :class="{ on: moneyUnit === 'k' }" @click="setMoneyUnit('k')">k · nghìn đồng</button><button type="button" class="chip" :class="{ on: moneyUnit === 'vnd' }" @click="setMoneyUnit('vnd')">đ · đủ đồng</button></div>
      </section>
      <section class="card stack">
        <b>Chủ đề</b>
        <div class="chips"><button v-for="item in themes" :key="item.value" type="button" class="chip" :class="{ on: theme === item.value }" @click="theme = item.value">{{ item.label }}</button></div>
        <label class="switch">Ẩn số dư<input type="checkbox" :checked="balancesHidden" @change="toggleBalances"></label>
      </section>
      <section class="card stack">
        <label class="field">Múi giờ<select class="input" :value="followsSystemTimeZone ? '' : dayResetTimeZone" @change="setDayResetTimeZone($event.target.value)"><option value="">Theo hệ thống ({{ systemTimeZone }})</option><option v-for="[value, label] in zoneOptions" :key="value" :value="value">{{ label }}</option></select></label>
        <label class="field">Giờ reset thu nhập ngày<select class="input" :value="dayResetHour" @change="setDayResetHour($event.target.value)"><option v-for="hour in resetHours" :key="hour.value" :value="hour.value">{{ hour.label }}</option></select></label>
        <p class="muted">Khoản ghi trước giờ reset được tính cho ngày hôm trước.</p>
      </section>
      <button type="button" class="btn" @click="openTagModal">Quản lý thẻ ({{ tags.length }})</button>
      <button type="button" class="btn" @click="openEvents">Sự kiện ({{ events.length }})</button>
      <LocalData v-if="localMode" />
      <SyncData v-else />
    </main>

    <Sheet v-if="tagModalOpen" title="Quản lý thẻ" @close="closeTagModal">
      <form class="actions" @submit.prevent="submitTag"><input v-model="tagInput" class="input" type="text" aria-label="Tên thẻ mới" placeholder="Tên thẻ mới"><button type="submit" class="btn primary" style="flex: 0 0 auto">Thêm</button></form>
      <div class="card">
        <div v-for="tag in tags" :key="tag.id" class="row">
          <template v-if="editingTagId === tag.id">
            <input v-model="editingTagName" class="input" type="text" aria-label="Tên thẻ" @keyup.enter="saveTag(tag)">
            <button type="button" class="link-btn" @click="saveTag(tag)">Lưu</button>
            <button type="button" class="link-btn" @click="cancelTagEdit">Huỷ</button>
          </template>
          <template v-else>
            <span class="row-main">{{ tag.name }}</span>
            <button type="button" class="link-btn" @click="startTagEdit(tag)">Sửa</button>
            <button type="button" class="link-btn neg" @click="removeTag(tag)">Xoá</button>
          </template>
        </div>
      </div>
    </Sheet>
  </div>
</template>
