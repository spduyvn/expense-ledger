<script setup>
import { useApp } from '../app'

const { reminderActions } = useApp()
const { settings, denied, supported, update } = reminderActions
</script>

<template>
  <section class="card stack">
    <div>
      <b>Nhắc nhở</b>
      <p class="muted">{{ supported ? 'Thông báo được đặt ngay trên máy, không cần mạng.' : 'Nhắc nhở chỉ có trên app Android.' }}</p>
    </div>
    <label class="switch">Nhắc ghi sổ mỗi ngày<input type="checkbox" :checked="settings.daily" :disabled="!supported" @change="update({ daily: $event.target.checked })"></label>
    <label v-if="settings.daily" class="field">Giờ nhắc<input class="input" type="time" :value="settings.dailyTime" @change="$event.target.value && update({ dailyTime: $event.target.value })"></label>
    <p v-if="settings.daily" class="muted">Hôm nào đã ghi giao dịch thì app bỏ nhắc hôm đó.</p>
    <label class="switch">Nhắc khoản nợ đến hạn<input type="checkbox" :checked="settings.debts" :disabled="!supported" @change="update({ debts: $event.target.checked })"></label>
    <p v-if="settings.debts" class="muted">Nhắc lúc 9 giờ sáng hôm trước và đúng ngày đến hạn, cho khoản nợ có đặt ngày đến hạn.</p>
    <p v-if="denied" class="neg" role="alert">Thông báo đang bị tắt. Hãy bật trong cài đặt của điện thoại.</p>
  </section>
</template>
