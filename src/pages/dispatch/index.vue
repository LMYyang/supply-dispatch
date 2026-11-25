<template>
  <view class="page">
    <view class="top-space" />

    <view class="brand">
      <view class="emblem">
        <view class="truck">
          <view class="cargo-box" />
          <view class="cab" />
          <view class="wheel w1" />
          <view class="wheel w2" />
        </view>
      </view>
      <text class="title">辎重调度</text>
      <text class="subtitle">载重与容积之间，选出最值钱的一车货</text>
    </view>

    <view class="menu">
      <button class="btn-primary main" @tap="start">
        {{ progress.cleared > 0 ? `继续 · 第 ${progress.cleared + 1} 关` : '开始调度' }}
      </button>
      <view class="btn-secondary daily" @tap="openDaily">
        <text>每日挑战</text>
        <text class="daily-badge">{{ dailyLabel }}</text>
      </view>
      <view class="row">
        <view class="btn-secondary half" @tap="openRace">双人竞速</view>
        <view class="btn-secondary half" @tap="openEditor">关卡编辑器</view>
      </view>
      <view class="row">
        <view class="btn-secondary half" @tap="openLevels">货单图册</view>
        <view class="btn-secondary half" @tap="openHelp">规则</view>
      </view>
    </view>

    <view class="progress-card">
      <view class="pc-item">
        <text class="pc-num">{{ progress.cleared }}<text class="pc-total">/{{ LEVEL_COUNT }}</text></text>
        <text class="pc-label">已通关</text>
      </view>
      <view class="pc-divider" />
      <view class="pc-item">
        <text class="pc-num gold">{{ progress.totalStars }}<text class="pc-total">/{{ LEVEL_COUNT * 3 }}</text></text>
        <text class="pc-label">累计星数</text>
      </view>
      <view class="pc-divider" />
      <view class="pc-item">
        <text class="pc-num">{{ progress.plays }}</text>
        <text class="pc-label">调度次数</text>
      </view>
    </view>

    <view class="footer">
      <text class="mute" @tap="toggleMute">{{ muted ? '🔇 静音中' : '🔊 音效开' }}</text>
      <text class="ver">v0.1 · 24 关</text>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { loadProgress, emptyProgress, isUnlocked } from '../../core/dispatch/progress.js'
import { LEVELS, LEVEL_COUNT } from '../../core/dispatch/levelData.js'
import { loadDailyDone } from '../../core/dispatch/dailyApi.js'
import { useSound } from '../../composables/useSound.js'

const progress = ref(emptyProgress())
const sound = useSound()
const muted = computed(() => sound.muted.value)
const dailyDone = ref(null)

function todayKey() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

const dailyLabel = computed(() => {
  if (dailyDone.value && dailyDone.value.pass) return `★ ${dailyDone.value.star} 已完成`
  return '今日待挑战'
})

onShow(() => {
  progress.value = loadProgress()
  dailyDone.value = loadDailyDone()[todayKey()] || null
})

function start() {
  const target = LEVELS.find((l) => isUnlocked(progress.value, l.id) && !progress.value.stars[l.id])
    || LEVELS[0]
  uni.navigateTo({ url: `/pages/dispatch/game?id=${target.id}` })
}

function openDaily() {
  uni.navigateTo({ url: '/pages/dispatch/daily' })
}

function openLevels() {
  uni.navigateTo({ url: '/pages/dispatch/levels' })
}

function openHelp() {
  uni.navigateTo({ url: '/pages/dispatch/help' })
}

function openRace() {
  uni.navigateTo({ url: '/pages/dispatch/race' })
}

function openEditor() {
  uni.navigateTo({ url: '/pages/dispatch/editor' })
}

function toggleMute() {
  const m = sound.toggleMute()
  if (!m) sound.play('tap')
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0 56rpx calc(env(safe-area-inset-bottom) + 32rpx);
  box-sizing: border-box;
  position: relative;
  overflow: hidden;
  background:
    radial-gradient(circle at 26% 12%, rgba(180, 146, 66, 0.16), transparent 46%),
    radial-gradient(circle at 78% 72%, rgba(70, 110, 80, 0.16), transparent 52%),
    #0b120e;
}
.top-space { height: 14vh; }

.brand { display: flex; flex-direction: column; align-items: center; gap: 18rpx; }
.emblem {
  width: 260rpx;
  height: 180rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}
.truck { position: relative; width: 200rpx; height: 110rpx; }
.cargo-box {
  position: absolute; left: 0; top: 10rpx;
  width: 120rpx; height: 70rpx;
  border: 4rpx solid #c99a3a; border-radius: 8rpx;
}
.cab {
  position: absolute; right: 0; top: 32rpx;
  width: 56rpx; height: 48rpx;
  border: 4rpx solid #c99a3a; border-radius: 8rpx 12rpx 8rpx 8rpx;
}
.wheel { position: absolute; bottom: 0; width: 28rpx; height: 28rpx; border-radius: 50%; background: #c99a3a; }
.w1 { left: 28rpx; }
.w2 { right: 16rpx; }
.title { font-size: 68rpx; letter-spacing: 10rpx; font-weight: 700; color: #f2eddf; }
.subtitle { font-size: 24rpx; color: #8b9583; letter-spacing: 2rpx; }

.menu { width: 100%; max-width: 680px; margin-top: 8vh; display: flex; flex-direction: column; gap: 22rpx; }
.main { width: 100%; }
.row { display: flex; gap: 22rpx; }
.half { flex: 1; display: flex; align-items: center; justify-content: center; }
.daily { width: 100%; display: flex; align-items: center; justify-content: space-between; }
.daily-badge { font-size: 22rpx; color: #8ab648; }

.progress-card {
  margin-top: 48rpx;
  width: 100%;
  max-width: 680px;
  display: flex;
  align-items: center;
  padding: 24rpx 0;
  border-radius: 20rpx;
  background: rgba(20, 28, 22, 0.6);
  border: 2rpx solid #243027;
}
.pc-item { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 6rpx; }
.pc-num { font-size: 40rpx; color: #ecefe6; font-weight: 700; }
.pc-num.gold { color: #e3c07a; }
.pc-total { font-size: 22rpx; color: #5f6857; font-weight: 400; }
.pc-label { font-size: 20rpx; color: #7d8774; }
.pc-divider { width: 2rpx; height: 56rpx; background: #243027; }

.footer {
  margin-top: auto;
  width: 100%;
  display: flex;
  justify-content: space-between;
  padding-top: 32rpx;
}
.mute { font-size: 22rpx; color: #7d8774; }
.ver { font-size: 20rpx; color: #3f4840; }
</style>
