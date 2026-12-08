<script setup>
import Icon from './Icon.vue'
import { accountIcons } from '../utils/category'

defineProps({
  balancesHidden: { type: Boolean, required: true },
  currentBalance: { type: Number, required: true },
  balancesByAccount: { type: Object, required: true },
  balanceAccountTypes: { type: Array, required: true },
  formatAmount: { type: Function, required: true }
})

defineEmits(['toggle-balances', 'start-balance-edit'])
</script>

<template>
  <div class="hero" aria-label="Số dư theo nguồn tiền">
    <div class="hero-top">
      <span class="hero-label">Tổng số dư</span>
      <span class="hero-actions">
        <button type="button" :aria-label="balancesHidden ? 'Hiện số dư' : 'Ẩn số dư'" :aria-pressed="balancesHidden" :title="balancesHidden ? 'Hiện số dư' : 'Ẩn số dư'" @click="$emit('toggle-balances')"><Icon :name="balancesHidden ? 'eyeOff' : 'eye'" :size="20" /></button>
        <button type="button" aria-label="Điều chỉnh số dư" title="Điều chỉnh số dư" @click="$emit('start-balance-edit')"><Icon name="pencil" :size="20" /></button>
      </span>
    </div>
    <strong class="hero-total" :class="{ masked: balancesHidden }">{{ balancesHidden ? '••••••' : formatAmount(currentBalance) }} <small>₫</small></strong>
    <div class="hero-accounts">
      <div v-for="account in balanceAccountTypes" :key="account.value" class="hero-account" :aria-label="balancesHidden ? `${account.label}: số dư đang được ẩn` : `${account.label}: ${formatAmount(balancesByAccount[account.value])} đồng`">
        <span><Icon :name="accountIcons[account.value]" :size="16" />{{ account.label }}</span>
        <strong :class="{ masked: balancesHidden }">{{ balancesHidden ? '••••' : formatAmount(balancesByAccount[account.value]) }}</strong>
      </div>
    </div>
  </div>
</template>
