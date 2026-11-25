<template>
  <view class="page">
    <TopHud
      :level-id="0"
      level-name="每日挑战"
      :chapter-name="dateText"
      :route-text="routeText"
      :time-text="timeText"
      :best-star="bestStar"
      @back="onBack"
    />

    <view v-if="loading" class="state-box"><text class="state-text">正在生成今日货单…</text></view>
    <view v-else-if="loadError" class="state-box">
      <text class="state-text err">{{ loadError }}</text>
      <view class="btn-plain" @tap="init">重试</view>
      <view class="btn-plain" @tap="goHome">返回大厅</view>
    </view>

    <template v-else>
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
        :disabled="state.phase !== 'PLAYING' || submitting"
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
        :level-id="0"
        :next-id="0"
        @retry="onRetry"
        @next="goHome"
        @home="goHome"
      />

      <GuideOverlay :visible="guideVisible" title="每日挑战" :lines="GUIDE_LINES" @close="closeGuide" />
    </template>
  </view>
</template>

<script setup>
import { computed, onUnmounted, ref, shallowRef } from 'vue'
import TopHud from '../../components/dispatch/TopHud.vue'
import TripSwitcher from '../../components/dispatch/TripSwitcher.vue'
import CapacityBar from '../../components/dispatch/CapacityBar.vue'
import CargoBoard from '../../components/dispatch/CargoBoard.vue'
import BottomBar from '../../components/dispatch/BottomBar.vue'
import ResultSheet from '../../components/dispatch/ResultSheet.vue'
import GuideOverlay from '../../components/dispatch/GuideOverlay.vue'
import { useDispatch } from '../../composables/useDispatch.js'
import { fetchDaily, submitDaily, saveDailyDone } from '../../core/dispatch/dailyApi.js'
import { violationText } from '../../core/dispatch/judge.js'

const GUIDE_KEY = 'dispatch_daily_guide_seen'
const GUIDE_LINES = [
  '每日挑战由服务端按今天的日期生成固定货单，所有人同题。',
  '勾选装车后点「发车」，方案由服务端复算合法性、价值与星级。',
  '每天可反复尝试，记录历史最好成绩；结算可对照最优解差距。',
]

const loading = ref(true)
const loadError = ref('')
const submitting = ref(false)
const snapshot = ref(null)
const level = shallowRef(null)
let session = shallowRef(null)

const state = computed(() => session.value?.state || {})
const result = computed(() => session.value?.result.value || { value: 0, trips: [], violations: [] })
const loadedCount = computed(() => session.value?.loadedCount.value || 0)
const bestStar = ref(0)

const dateText = computed(() => (snapshot.value ? snapshot.value.date : ''))
const routeText = computed(() => {
  if (!level.value) return ''
  const cap = `运力 ${level.value.capacity.weight} 重 / ${level.value.capacity.volume} 容`
  return level.value.trips === 2 ? `${cap} · 双趟` : `${cap} · 单趟`
})

const currentTripTotals = computed(() => {
  const trip = result.value.trips?.find((t) => t.key === state.value.currentTrip)
  return trip || { weight: 0, volume: 0, value: 0 }
})
const tripsSummary = computed(() =>
  (result.value.trips || []).map((t) => ({ key: t.key, label: t.label, value: t.value }))
)

const violationIds = computed(() => {
  const ids = new Set()
  for (const v of result.value.violations || []) {
    if (v.code === 'weight' || v.code === 'volume') {
      const trip = (result.value.trips || []).find((t) => t.key === v.trip)
      if (trip) trip.ids.forEach((id) => ids.add(id))
    } else if (v.group) {
      const prefix = v.code.startsWith('mutex') ? 'mutex' : 'bind'
      level.value.items.filter((it) => it[prefix] === v.group).forEach((it) => ids.add(it.id))
    }
  }
  return [...ids]
})

const sheetResult = computed(() => state.value.result || session.value?.ui.value || { pass: false, star: 0, value: 0, goal: 0, optimal: 0, gap: 0, violationCount: 0 })

let timer = null
function startTimer() {
  if (timer) clearInterval(timer)
  timer = setInterval(() => { session.value?.tick() }, 500)
}
onUnmounted(() => { if (timer) clearInterval(timer) })

const timeText = computed(() => {
  const s = Math.floor((state.value.elapsedMs || 0) / 1000)
  const m = String(Math.floor(s / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return `${m}:${ss}`
})

const flashMsg = ref('')
let flashTimer = null
function flash(text) {
  flashMsg.value = text
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => { flashMsg.value = '' }, 2000)
}

function buildLevel(s) {
  return {
    id: s.date,
    name: '每日挑战',
    chapter: 0,
    trips: s.trips,
    capacity: s.capacity,
    hints: s.hints,
    items: s.items,
    goalValue: s.goalValue,
    optimal: { value: s.optimalValue },
  }
}

async function init() {
  loading.value = true
  loadError.value = ''
  try {
    const res = await fetchDaily()
    snapshot.value = res.snapshot
    level.value = buildLevel(res.snapshot)
    session.value = useDispatch(level.value, { trackProgress: false })
    session.value.markEntered()
    bestStar.value = res.record?.star || 0
    startTimer()
  } catch (e) {
    loadError.value = (e && e.message) || '货单加载失败'
  } finally {
    loading.value = false
  }
}

function onToggle(item) { session.value?.toggleItem(item) }
function onSelectTrip(t) { session.value?.selectTrip(t) }
function undo() { session.value?.undo() }
function clear() { session.value?.clear() }

function onHint() {
  const h = session.value?.hint()
  if (!h) flash(state.value.hintsLeft <= 0 ? '本关提示已用完' : '已经没有可提示的包裹了')
}

async function onSubmit() {
  if (state.value.phase !== 'PLAYING' || submitting.value) return
  if (loadedCount.value === 0) { flash('至少先装一件货'); return }
  submitting.value = true
  try {
    const res = await submitDaily(snapshot.value.date, state.value.assignment)
    session.value.applyRemoteVerdict(res.verdict)
    saveDailyDone(res.date, res.record)
    bestStar.value = Math.max(bestStar.value, res.record?.star || 0)
  } catch (e) {
    flash('网络异常，方案未提交成功')
  } finally {
    submitting.value = false
  }
}

function onRetry() {
  session.value?.retry()
  startTimer()
}

// ---- 教学浮层 ----
const guideVisible = ref(false)
function prepareGuide() {
  let seen = {}
  try { seen = uni.getStorageSync(GUIDE_KEY) || {} } catch { seen = {} }
  guideVisible.value = !seen
}
function closeGuide() {
  guideVisible.value = false
  try {
    const seen = uni.getStorageSync(GUIDE_KEY) || {}
    seen[1] = true
    uni.setStorageSync(GUIDE_KEY, seen)
  } catch { /* 存储不可用 */ }
}

function goHome() {
  uni.navigateBack({ fail: () => uni.reLaunch({ url: '/pages/dispatch/index' }) })
}

function onBack() {
  if (state.value.phase === 'PLAYING' && loadedCount.value > 0) {
    uni.showModal({
      title: '退出今日挑战？',
      content: '已装的货物不会保存。',
      confirmText: '退出',
      cancelText: '继续',
      success: (res) => { if (res.confirm) goHome() },
    })
    return
  }
  goHome()
}

prepareGuide()
init()
</script>

<style scoped>
.page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  overflow: hidden;
  background:
    radial-gradient(circle at 50% 34%, rgba(140, 182, 72, 0.1), transparent 55%),
    #0b120e;
}
.capacity {
  display: flex;
  gap: 16rpx;
  padding: 0 28rpx 16rpx;
}
.state-box {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24rpx;
  padding: 0 56rpx;
}
.state-text { font-size: 26rpx; color: #9aa38f; }
.state-text.err { color: #e8a0a0; }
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
.btn-plain {
  min-width: 240rpx;
  height: 76rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #9aa38f;
  font-size: 26rpx;
  border: 2rpx solid #2a352c;
}
</style>
