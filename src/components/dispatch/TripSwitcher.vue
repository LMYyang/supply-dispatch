<template>
  <view v-if="trips === 2" class="switcher">
    <view
      v-for="t in tripsSummary"
      :key="t.key"
      class="tab"
      :class="{ active: t.key === currentTrip }"
      @tap="$emit('select', t.key)"
    >
      <text class="tab-label">{{ t.label }}</text>
      <text class="tab-value">价值 {{ t.value }}</text>
    </view>
  </view>
</template>

<script setup>
defineProps({
  trips: { type: Number, default: 1 },
  tripsSummary: { type: Array, default: () => [] },
  currentTrip: { type: Number, default: 1 },
})
defineEmits(['select'])
</script>

<style scoped>
.switcher { display: flex; gap: 16rpx; padding: 0 28rpx; }
.tab {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16rpx 24rpx;
  border-radius: 16rpx;
  background: rgba(20, 28, 22, 0.7);
  border: 2rpx solid #243027;
}
.tab.active { border-color: rgba(201, 154, 58, 0.65); background: rgba(60, 46, 20, 0.4); }
.tab-label { font-size: 26rpx; color: #e8d9b0; }
.tab-value { font-size: 22rpx; color: #8b9583; font-variant-numeric: tabular-nums; }
.tab.active .tab-value { color: #e3c07a; }
</style>
