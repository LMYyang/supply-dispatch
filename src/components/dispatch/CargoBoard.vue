<template>
  <view class="board">
    <view
      v-for="it in items"
      :key="it.id"
      class="card"
      :class="cardClass(it)"
      @tap="!disabled && $emit('toggle', it)"
    >
      <view class="card-top">
        <text class="card-name">{{ it.name }}</text>
        <text class="card-state">{{ stateLabel(it) }}</text>
      </view>
      <view class="card-meta">
        <text class="meta">重 {{ it.weight }}</text>
        <text class="meta">容 {{ it.volume }}</text>
        <text class="meta val">价值 {{ it.value }}</text>
      </view>
      <view class="badges">
        <text v-if="it.mutex" class="badge mutex">互斥 {{ it.mutex }}</text>
        <text v-if="it.bind" class="badge bind">绑定 {{ it.bind }}</text>
        <text v-if="it.fragile" class="badge fragile">易碎</text>
        <text v-if="it.noStack" class="badge nostack">不叠</text>
        <text v-if="it.footprint" class="badge footprint">占地 {{ it.footprint }}</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
const props = defineProps({
  items: { type: Array, default: () => [] },
  assignment: { type: Object, default: () => ({}) },
  currentTrip: { type: Number, default: 1 },
  hintItemId: { type: String, default: null },
  violationIds: { type: Array, default: () => [] },
  disabled: { type: Boolean, default: false },
})
defineEmits(['toggle'])

const violationSet = computed(() => new Set(props.violationIds))

function stateOf(it) {
  return props.assignment[it.id] || 0
}
function stateLabel(it) {
  const s = stateOf(it)
  if (s === 1) return '第一趟'
  if (s === 2) return '第二趟'
  return '待装'
}
function cardClass(it) {
  const s = stateOf(it)
  return {
    'loaded-a': s === 1,
    'loaded-b': s === 2,
    hinted: props.hintItemId === it.id,
    violated: violationSet.value.has(it.id),
    disabled: props.disabled,
  }
}
</script>

<style scoped>
.board {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
  align-content: flex-start;
  padding: 20rpx 28rpx;
  overflow-y: auto;
}
.card {
  width: calc(50% - 8rpx);
  box-sizing: border-box;
  padding: 20rpx;
  border-radius: 18rpx;
  background: rgba(20, 28, 22, 0.72);
  border: 2rpx solid #243027;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}
.card.loaded-a { border-color: rgba(227, 192, 122, 0.6); background: rgba(58, 46, 22, 0.42); }
.card.loaded-b { border-color: rgba(127, 209, 192, 0.6); background: rgba(20, 46, 42, 0.42); }
.card.hinted { box-shadow: 0 0 22rpx rgba(227, 192, 122, 0.45); }
.card.violated { border-color: rgba(224, 118, 118, 0.7); }
.card.disabled { opacity: 0.55; }
.card-top { display: flex; justify-content: space-between; align-items: baseline; }
.card-name { font-size: 28rpx; color: #f2eddf; font-weight: 600; }
.card-state { font-size: 20rpx; color: #8b9583; }
.loaded-a .card-state { color: #e3c07a; }
.loaded-b .card-state { color: #7fd1c0; }
.card-meta { display: flex; gap: 16rpx; }
.meta { font-size: 22rpx; color: #9aa38f; }
.meta.val { color: #e8d9b0; }
.badges { display: flex; gap: 10rpx; flex-wrap: wrap; }
.badge {
  font-size: 18rpx;
  border-radius: 8rpx;
  padding: 2rpx 10rpx;
}
.badge.mutex { color: #e8a0a0; background: rgba(224, 118, 118, 0.12); }
.badge.bind { color: #9db8ff; background: rgba(122, 150, 220, 0.12); }
.badge.fragile { color: #e8c48a; background: rgba(232, 196, 138, 0.12); }
.badge.nostack { color: #b6a0e8; background: rgba(182, 160, 232, 0.12); }
.badge.footprint { color: #8ad0c8; background: rgba(138, 208, 200, 0.12); }
</style>
