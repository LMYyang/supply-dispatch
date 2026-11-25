<template>
  <view class="bar" :class="{ over: used > cap }">
    <view class="bar-head">
      <text class="bar-label">{{ label }}</text>
      <text class="bar-num">{{ used }}<text class="bar-cap"> / {{ cap }}</text></text>
    </view>
    <view class="bar-track">
      <view class="bar-fill" :style="{ width: percent + '%' }" />
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
const props = defineProps({
  label: { type: String, default: '' },
  used: { type: Number, default: 0 },
  cap: { type: Number, default: 1 },
})
const percent = computed(() => {
  if (!props.cap) return 0
  return Math.min(100, Math.round((props.used / props.cap) * 100))
})
</script>

<style scoped>
.bar {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  padding: 16rpx 20rpx;
  border-radius: 16rpx;
  background: rgba(20, 28, 22, 0.7);
  border: 2rpx solid #243027;
}
.bar.over { border-color: rgba(224, 118, 118, 0.6); }
.bar-head { display: flex; justify-content: space-between; align-items: baseline; }
.bar-label { font-size: 22rpx; color: #8b9583; }
.bar-num { font-size: 26rpx; color: #ecefe6; font-weight: 600; font-variant-numeric: tabular-nums; }
.bar-cap { font-size: 20rpx; color: #5f6857; font-weight: 400; }
.bar-track {
  height: 14rpx;
  border-radius: 999rpx;
  background: #162019;
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: 999rpx;
  background: linear-gradient(90deg, #8a6420, #c99a3a);
}
.bar.over .bar-fill { background: linear-gradient(90deg, #a04444, #e07676); }
</style>
