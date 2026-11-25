<template>
  <view class="page">
    <TopHud
      :level-id="level.id"
      :level-name="level.name"
      :chapter-name="chapterName"
      :route-text="routeText"
      :time-text="timeText"
      :best-star="bestStar"
      @back="onBack"
    />

    <view v-if="flashMsg" class="flash">{{ flashMsg }}</view>

    <TripSwitcher
      :trips="level.trips"
      :trips-summary="tripsSummary"
      :current-trip="state.currentTrip"
      @select="onSelectTrip"
    />

    <view class="capacity">
      <CapacityBar label="载重" :used="currentTripTotals.weight" :cap="level.capacity.weight" />
      <CapacityBar label="容积" :used="currentTripTotals.volume" :cap="level.capacity.volume" />
      <CapacityBar v-if="level.capacity.footprint" label="占地" :used="currentTripTotals.footprint" :cap="level.capacity.footprint" />
    </view>

    <CargoBoard
      :items="level.items"
      :assignment="state.assignment"
      :current-trip="state.currentTrip"
      :hint-item-id="state.hintItemId"
      :violation-ids="violationIds"
      :disabled="state.phase !== 'PLAYING'"
      @toggle="onToggle"
    />

    <BottomBar
      :loaded-count="loadedCount"
      :total-value="result.value"
      :goal="level.goalValue"
      :hints-left="state.hintsLeft"
      :can-undo="loadedCount > 0 && state.phase === 'PLAYING'"
      :disabled="state.phase !== 'PLAYING'"
      @undo="undo"
      @clear="clear"
      @hint="onHint"
      @submit="onSubmit"
    />

    <ResultSheet
      :visible="state.phase !== 'PLAYING'"
      :pass="sheetResult.pass"
      :star="sheetResult.star"
      :value="sheetResult.value"
      :goal="level.goalValue"
      :optimal="level.optimal.value"
      :gap="sheetResult.gap"
      :violation-count="sheetResult.violationCount"
      :level-id="level.id"
      :next-id="nextId"
      @retry="onRetry"
      @next="onNext"
      @home="goHome"
    />

    <GuideOverlay
      :visible="guideVisible"
      :title="guide.title"
      :lines="guide.lines"
      @close="closeGuide"
    />
  </view>
</template>

<script setup>
import { computed, onUnmounted, ref, shallowRef } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import TopHud from '../../components/dispatch/TopHud.vue'
import TripSwitcher from '../../components/dispatch/TripSwitcher.vue'
import CapacityBar from '../../components/dispatch/CapacityBar.vue'
import CargoBoard from '../../components/dispatch/CargoBoard.vue'
import BottomBar from '../../components/dispatch/BottomBar.vue'
import ResultSheet from '../../components/dispatch/ResultSheet.vue'
import GuideOverlay from '../../components/dispatch/GuideOverlay.vue'
import { useDispatch } from '../../composables/useDispatch.js'
import { LEVEL_MAP, LEVELS, CHAPTERS } from '../../core/dispatch/levelData.js'
import { violationText } from '../../core/dispatch/judge.js'
import { starOf } from '../../core/dispatch/progress.js'

const GUIDE_KEY = 'dispatch_guide_seen_v1'

const level = shallowRef(LEVEL_MAP.get(1))
let session = shallowRef(useDispatch(level.value))
const state = computed(() => session.value.state)
const result = computed(() => session.value.result.value)
const ui = computed(() => session.value.ui.value)
const loadedCount = computed(() => session.value.loadedCount.value)
const progress = computed(() => session.value.progress.value)

onLoad((opt) => {
  const id = Number(opt?.id)
  const lv = LEVEL_MAP.has(id) ? LEVEL_MAP.get(id) : LEVEL_MAP.get(1)
  if (lv.id === level.value.id) {
    session.value.markEntered()
    startTimer()
    prepareGuide(lv)
    return
  }
  loadForLevel(lv)
})

function loadForLevel(lv) {
  level.value = lv
  session.value = useDispatch(lv)
  session.value.markEntered()
  startTimer()
  prepareGuide(lv)
}

const chapterName = computed(() => {
  const c = CHAPTERS.find((x) => x.no === level.value.chapter)
  return c ? `第 ${c.no} 章 ${c.name}` : ''
})

const routeText = computed(() => {
  const cap = `运力 ${level.value.capacity.weight} 重 / ${level.value.capacity.volume} 容`
  return level.value.trips === 2 ? `${cap} · 双趟` : `${cap} · 单趟`
})

const bestStar = computed(() => starOf(progress.value, level.value.id))
const nextId = computed(() => (level.value.id < LEVELS.length ? level.value.id + 1 : 0))

// ---- 当前趟次汇总 ----
const currentTripTotals = computed(() => {
  const trip = result.value.trips.find((t) => t.key === state.value.currentTrip)
  return trip || { weight: 0, volume: 0, value: 0 }
})
const tripsSummary = computed(() =>
  result.value.trips.map((t) => ({ key: t.key, label: t.label, value: t.value }))
)

// ---- 违规涉及的包裹（卡片红圈） ----
const violationIds = computed(() => {
  const ids = new Set()
  for (const v of result.value.violations) {
    if (v.code === 'weight' || v.code === 'volume') {
      const trip = result.value.trips.find((t) => t.key === v.trip)
      if (trip) trip.ids.forEach((id) => ids.add(id))
    } else if (v.group) {
      const prefix = v.code.startsWith('mutex') ? 'mutex' : 'bind'
      level.value.items
        .filter((it) => it[prefix] === v.group)
        .forEach((it) => ids.add(it.id))
    }
  }
  return [...ids]
})

// ---- 计时 ----
let timer = null
function startTimer() {
  if (timer) clearInterval(timer)
  timer = setInterval(() => { session.value.tick() }, 500)
}
onUnmounted(() => { if (timer) clearInterval(timer) })

const timeText = computed(() => {
  const s = Math.floor(state.value.elapsedMs / 1000)
  const m = String(Math.floor(s / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return `${m}:${ss}`
})

// ---- 提交结果快照（结算弹层用） ----
const sheetResult = computed(() => state.value.result || ui.value)

const flashMsg = ref('')
let flashTimer = null
function flash(text) {
  flashMsg.value = text
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => { flashMsg.value = '' }, 1800)
}

function onToggle(item) {
  session.value.toggleItem(item)
}
function onSelectTrip(t) {
  session.value.selectTrip(t)
}
function undo() { session.value.undo() }
function clear() { session.value.clear() }

function onHint() {
  const h = session.value.hint()
  if (!h) flash(state.value.hintsLeft <= 0 ? '本关提示已用完' : '已经没有可提示的包裹了')
}

function onSubmit() {
  if (state.value.phase !== 'PLAYING') return
  if (loadedCount.value === 0) {
    flash('至少先装一件货')
    return
  }
  const r = session.value.submit()
  if (r && !r.pass) {
    if (r.violationCount > 0) {
      const first = result.value.violations[0]
      flash(violationText(first))
    } else {
      flash(`价值 ${r.value} 未达目标 ${r.goal}`)
    }
  }
}

function onRetry() {
  session.value.retry()
  startTimer()
}
function onNext() {
  if (!nextId.value) return
  uni.redirectTo({ url: `/pages/dispatch/game?id=${nextId.value}` })
}
function goHome() {
  uni.navigateBack({ fail: () => uni.reLaunch({ url: '/pages/dispatch/index' }) })
}
function onBack() {
  if (state.value.phase === 'PLAYING' && loadedCount.value > 0) {
    uni.showModal({
      title: '退出本关？',
      content: '已装的货物不会保存，进度也不记录。',
      confirmText: '退出',
      cancelText: '继续',
      success: (res) => { if (res.confirm) goHome() },
    })
    return
  }
  goHome()
}

// ---- 教学浮层 ----
const guideVisible = ref(false)
const guide = ref({ title: '', lines: [] })
const GUIDE_TEXT = {
  1: {
    title: '勾选装车',
    lines: [
      '每件货标了重量、体积与价值；点一下装上运输车，再点一次卸下。',
      '顶部两条运力条分别是载重与容积，变红就说明这一趟装不下了。',
      '装出满意的组合后点「发车」，价值达到目标即可通关。',
    ],
  },
  2: {
    title: '两种运力同时受限',
    lines: [
      '只看重量会选错：有些货很重但不占地方，有些货很轻却很占容积。',
      '两种运力都不能超，挑货时要同时盯住两条运力条。',
    ],
  },
  3: {
    title: '互斥包裹',
    lines: [
      '标「互斥」的两件货不能装在同一趟车里，必须二选一。',
      '判断哪一件对整组组合更有利，而不是只看单件价值。',
    ],
  },
  4: {
    title: '绑定包裹',
    lines: [
      '标「绑定」的几件货必须整组一起上车；只装其中一件，整组都算违规。',
      '拆开会强迫一次性占用较多运力，下单前先算整组的重量与体积。',
    ],
  },
  5: {
    title: '往返两趟',
    lines: [
      '高难关卡可以分两趟运送，两趟价值合并计算，但每一趟都要单独满足运力约束。',
      '先运哪一趟会改变剩下的可选货物，装载和排序要一起规划。',
    ],
  },
  6: {
    title: '混编车队',
    lines: [
      '双趟、互斥、绑定同时出现：先把绑定组成组安排，再处理互斥二选一，最后在两趟之间平衡运力。',
      '结算会显示你与最优解相差多少，值得重玩冲击三星。',
    ],
  },
}
function prepareGuide(lv) {
  const item = GUIDE_TEXT[lv.chapter]
  if (!item) { guideVisible.value = false; return }
  let seen = {}
  try { seen = uni.getStorageSync(GUIDE_KEY) || {} } catch { seen = {} }
  if (seen[lv.chapter]) { guideVisible.value = false; return }
  guide.value = { chapter: lv.chapter, ...item }
  guideVisible.value = true
}
function closeGuide() {
  guideVisible.value = false
  try {
    const seen = uni.getStorageSync(GUIDE_KEY) || {}
    seen[guide.value.chapter] = true
    uni.setStorageSync(GUIDE_KEY, seen)
  } catch { /* 存储不可用：下次仍然显示，不影响游戏 */ }
}
</script>

<style scoped>
.page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  overflow: hidden;
  background:
    radial-gradient(circle at 50% 34%, rgba(180, 146, 66, 0.1), transparent 55%),
    #0b120e;
}
.capacity {
  display: flex;
  gap: 16rpx;
  padding: 0 28rpx 16rpx;
}
.flash {
  position: absolute;
  left: 50%;
  top: 150rpx;
  transform: translateX(-50%);
  z-index: 90;
  padding: 12rpx 32rpx;
  border-radius: 999rpx;
  background: rgba(20, 28, 22, 0.92);
  border: 2rpx solid #2b3a2e;
  color: #e8d9b0;
  font-size: 24rpx;
  white-space: nowrap;
}
</style>
