<template>
  <view class="bar">
    <view class="counts">
      <text class="count">已装 <text class="num">{{ loadedCount }}</text> 件</text>
      <text class="count">价值 <text class="num">{{ totalValue }}</text> / {{ goal }}</text>
      <text v-if="hintsLeft >= 0" class="count">提示 <text class="num">{{ hintsLeft }}</text></text>
    </view>
    <view class="actions">
      <view class="mini" :class="{ off: !canUndo }" @tap="emitIf(canUndo, 'undo')">
        <text>撤销</text>
      </view>
      <view class="mini" :class="{ off: !canUndo }" @tap="emitIf(canUndo, 'clear')">
        <text>清空</text>
      </view>
      <view class="mini" :class="{ off: hintsLeft <= 0 }" @tap="emitIf(hintsLeft > 0, 'hint')">
        <text>提示</text>
      </view>
      <button class="submit" :disabled="disabled" @tap="emitIf(!disabled, 'submit')">发车</button>
    </view>
  </view>
</template>

<script setup>
const props = defineProps({
  loadedCount: { type: Number, default: 0 },
  totalValue: { type: Number, default: 0 },
  goal: { type: Number, default: 0 },
  hintsLeft: { type: Number, default: 0 },
  canUndo: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['undo', 'clear', 'hint', 'submit'])
function emitIf(cond, name) {
  if (cond) emit(name)
}
</script>

<style scoped>
.bar {
  padding: 12rpx 28rpx calc(env(safe-area-inset-bottom) + 20rpx);
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}
.counts { display: flex; gap: 28rpx; }
.count { font-size: 22rpx; color: #8b9583; }
.num { font-size: 28rpx; color: #ecefe6; font-weight: 600; }
.actions { display: flex; align-items: center; gap: 14rpx; }
.mini {
  flex: 1;
  height: 76rpx;
  border-radius: 16rpx;
  background: rgba(42, 52, 40, 0.55);
  border: 2rpx solid #2a352c;
  display: flex;
  align-items: center;
  justify-content: center;
}
.mini.off { opacity: 0.35; }
.mini text { font-size: 24rpx; color: #b9c2ae; }
.submit {
  width: 240rpx;
  margin: 0;
  height: 76rpx;
  line-height: 76rpx;
  border-radius: 16rpx;
  border: none;
  color: #fff;
  font-size: 28rpx;
  background: linear-gradient(180deg, #c99a3a, #8a6420);
  box-shadow: 0 6rpx 18rpx rgba(120, 88, 28, 0.4);
}
.submit[disabled] { opacity: 0.45; }
</style>
