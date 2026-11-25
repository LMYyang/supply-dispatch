<template>
  <view v-if="visible" class="mask" @tap="$emit('close')">
    <view class="sheet" @tap.stop>
      <text class="title">{{ title }}</text>
      <view v-for="(line, i) in lines" :key="i" class="line">
        <text class="dot">·</text>
        <text class="line-text">{{ line }}</text>
      </view>
      <view class="btn-main" @tap="$emit('close')">知道了</view>
    </view>
  </view>
</template>

<script setup>
defineProps({
  visible: { type: Boolean, default: false },
  title: { type: String, default: '' },
  lines: { type: Array, default: () => [] },
})
defineEmits(['close'])
</script>

<style scoped>
.mask {
  position: fixed;
  inset: 0;
  background: rgba(5, 9, 6, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 98;
  padding: 0 48rpx;
}
.sheet {
  width: 100%;
  max-width: 600rpx;
  padding: 36rpx 32rpx;
  border-radius: 24rpx;
  background: linear-gradient(180deg, rgba(26, 34, 26, 0.98), rgba(14, 20, 15, 0.98));
  border: 2rpx solid #2b3a2e;
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}
.title { font-size: 32rpx; font-weight: 700; color: #f2eddf; }
.line { display: flex; gap: 12rpx; align-items: flex-start; }
.dot { color: #c99a3a; font-size: 28rpx; line-height: 1.5; }
.line-text { flex: 1; font-size: 25rpx; color: #b9c2ae; line-height: 1.7; }
.btn-main {
  height: 80rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(180deg, #c99a3a, #8a6420);
  color: #fff;
  font-size: 28rpx;
}
</style>
