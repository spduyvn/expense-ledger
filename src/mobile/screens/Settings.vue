<script setup>
import { computed } from 'vue'
import { useApp, useBackHandler } from '../app'
import Icon from '../components/Icon.vue'
import LocalData from '../components/LocalData.vue'
import { saveMode } from '../local'
import Sheet from '../components/Sheet.vue'

const { openEvents, localMode, isLocalEnvironment, overlay, theme, preferences, ledger, tagActions, sessionState, confirm } = useApp()
const { moneyUnit, dayResetTimeZone, balancesHidden, setMoneyUnit, setDayResetTimeZone, toggleBalances } = preferences
const { tags, events } = ledger
const { tagModalOpen, tagInput, editingTagId, editingTagName, openTagModal, closeTagModal, startTagEdit, cancelTagEdit, submitTag, saveTag, removeTag } = tagActions

const close = () => { overlay.value = null }
useBackHandler(close)
const themes = [{ value: 'system', label: 'Theo hệ thống' }, { value: 'light', label: 'Sáng' }, { value: 'dark', label: 'Tối' }]
const timeZones = [
  ['Asia/Ho_Chi_Minh', 'Việt Nam (GMT+7)'], ['Asia/Bangkok', 'Bangkok (GMT+7)'], ['Asia/Singapore', 'Singapore (GMT+8)'], ['Asia/Tokyo', 'Tokyo (GMT+9)'],
  ['America/Los_Angeles', 'Los Angeles'], ['America/New_York', 'New York'], ['Europe/London', 'London']
]
// Máy có thể trả về múi giờ ngoài danh sách (ví dụ Asia/Saigon): vẫn phải hiện được lựa chọn hiện tại.
const zoneOptions = computed(() => timeZones.some(([value]) => value === dayResetTimeZone.value)
  ? timeZones
  : [[dayResetTimeZone.value, `Theo thiết bị (${dayResetTimeZone.value})`], ...timeZones])

async function signOut() {
  if (!await confirm('Đăng xuất khỏi thiết bị này?', { title: 'Đăng xuất', okLabel: 'Đăng xuất' })) return
  close()
  await sessionState.endSession()
}
</script>

<template>
  <div class="overlay" role="dialog" aria-modal="true" aria-label="Cài đặt">
    <header class="topbar"><button type="button" class="icon-btn" aria-label="Quay lại" @click="close"><Icon name="back" /></button><h1>Cài đặt</h1></header>
    <main class="screen">
      <section class="card stack">
        <b>Đơn vị tiền</b>
        <div class="chips"><button type="button" class="chip" :class="{ on: moneyUnit === 'k' }" @click="setMoneyUnit('k')">k · nghìn đồng</button><button type="button" class="chip" :class="{ on: moneyUnit === 'vnd' }" @click="setMoneyUnit('vnd')">đ · đủ đồng</button></div>
      </section>
      <section class="card stack">
        <b>Chủ đề</b>
        <div class="chips"><button v-for="item in themes" :key="item.value" type="button" class="chip" :class="{ on: theme === item.value }" @click="theme = item.value">{{ item.label }}</button></div>
        <label class="switch">Ẩn số dư<input type="checkbox" :checked="balancesHidden" @change="toggleBalances"></label>
      </section>
      <section class="card">
        <label class="field">Múi giờ reset ngày<select class="input" :value="dayResetTimeZone" @change="setDayResetTimeZone($event.target.value)"><option v-for="[value, label] in zoneOptions" :key="value" :value="value">{{ label }}</option></select></label>
      </section>
      <button type="button" class="btn" @click="openTagModal">Quản lý thẻ ({{ tags.length }})</button>
      <button type="button" class="btn" @click="openEvents">Sự kiện ({{ events.length }})</button>
      <LocalData v-if="localMode" />
      <template v-else-if="isLocalEnvironment">
        <p class="muted">Bản thử: đang dùng đăng nhập ẩn danh.</p>
        <button type="button" class="btn" @click="saveMode(null)">Chọn lại nơi lưu sổ</button>
      </template>
      <button v-else type="button" class="btn danger" @click="signOut">Đăng xuất</button>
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
