<template>
  <view v-if="visible" class="mask">
    <view class="sheet">
      <text class="title" :class="{ fail: !pass }">{{ pass ? '车队出发' : '尚未达标' }}</text>
      <text class="sub" v-if="pass">第 {{ levelId }} 关通过 · {{ starText }}</text>
      <text class="sub" v-else-if="violationCount > 0">装载不合法：先消除 {{ violationCount }} 处违规</text>
      <text class="sub" v-else>价值未达通关目标，再权衡组合</text>

      <view v-if="pass" class="star-row">
        <text v-for="i in 3" :key="i" class="big" :class="{ lit: i <= star }">★</text>
      </view>

      <view class="stats">
        <view class="stat">
          <text class="stat-label">当前价值</text>
          <text class="stat-num">{{ value }}</text>
        </view>
        <view class="stat">
          <text class="stat-label">通关目标</text>
          <text class="stat-num">{{ goal }}</text>
        </view>
        <view class="stat">
          <text class="stat-label">最优解</text>
          <text class="stat-num gold">{{ optimal }}</text>
        </view>
        <view class="stat">
          <text class="stat-label">距最优</text>
          <text class="stat-num" :class="{ gold: gap === 0 }">{{ gap === 0 ? '已达最优' : `差 ${gap}` }}</text>
        </view>
      </view>

      <view class="btns">
        <view v-if="pass && nextId" class="btn-main" @tap="$emit('next')">下一关 →</view>
        <view v-if="!pass" class="btn-main" @tap="$emit('retry')">重新装车</view>
        <view class="btn-row">
          <view v-if="pass" class="btn-plain" @tap="$emit('retry')">再装一次</view>
          <view class="btn-plain" @tap="$emit('home')">返回货单图册</view>
        </view>
      </view>

      <text v-if="pass && nextId" class="hint-line">下一关：第 {{ nextId }} 关</text>
      <text v-else-if="pass" class="hint-line">未满三星可以再装一次，冲击最优装车</text>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
const props = defineProps({
  visible: { type: Boolean, default: false },
  pass: { type: Boolean, default: false },
  star: { type: Number, default: 0 },
  value: { type: Number, default: 0 },
  goal: { type: Number, default: 0 },
  optimal: { type: Number, default: 0 },
  gap: { type: Number, default: 0 },
  violationCount: { type: Number, default: 0 },
  levelId: { type: Number, default: 1 },
  nextId: { type: Number, default: 0 },
})
defineEmits(['retry', 'next', 'home'])

const STAR_TEXT = { 3: '最优装车', 2: '接近最优', 1: '达标通过' }
const starText = computed(() => STAR_TEXT[props.star] || '通过')
</script>

<style scoped>
.mask {
  position: fixed;
  inset: 0;
  background: rgba(5, 9, 6, 0.72);
  backdrop-filter: blur(6rpx);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 99;
}
.sheet {
  width: 620rpx;
  padding: 44rpx 40rpx 36rpx;
  border-radius: 28rpx;
  background: linear-gradient(180deg, rgba(26, 34, 26, 0.98), rgba(14, 20, 15, 0.98));
  border: 2rpx solid #2b3a2e;
  box-shadow: 0 20rpx 60rpx rgba(0, 0, 0, 0.6);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
}
.title { font-size: 44rpx; font-weight: 700; color: #f2eddf; letter-spacing: 2rpx; }
.title.fail { color: #a9b6a0; }
.sub { font-size: 24rpx; color: #8b9583; }
.star-row { display: flex; gap: 16rpx; margin: 8rpx 0; }
.big { font-size: 56rpx; color: #3a4360; }
.big.lit { color: #e3c07a; text-shadow: 0 0 22rpx rgba(227, 192, 122, 0.65); }
.stats {
  width: 100%;
  display: flex;
  gap: 12rpx;
  margin: 12rpx 0;
}
.stat {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
  padding: 16rpx 8rpx;
  border-radius: 14rpx;
  background: rgba(20, 28, 22, 0.7);
}
.stat-label { font-size: 18rpx; color: #8b9583; }
.stat-num { font-size: 26rpx; color: #ecefe6; font-weight: 600; font-variant-numeric: tabular-nums; }
.stat-num.gold { color: #e3c07a; }
.btns { display: flex; flex-direction: column; gap: 16rpx; width: 100%; margin-top: 12rpx; }
.btn-row { display: flex; gap: 16rpx; }
.btn-row .btn-plain { flex: 1; }
.btn-main {
  height: 88rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(180deg, #c99a3a, #8a6420);
  color: #fff;
  font-size: 30rpx;
  box-shadow: 0 8rpx 20rpx rgba(120, 88, 28, 0.4);
}
.btn-plain {
  height: 76rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #9aa38f;
  font-size: 26rpx;
  border: 2rpx solid #2a352c;
}
.hint-line { font-size: 20rpx; color: #5f6857; }
</style>
