<template>
  <view class="page">
    <!-- 匹配等待 -->
    <view v-if="phase === 'waiting'" class="lobby">
      <text class="lobby-title">双人竞速</text>
      <text class="lobby-tip">正在为你匹配一名对手，双方将装载同一关，先合法达标者胜。</text>
      <view class="spinner" />
      <text class="lobby-state">匹配中…</text>
      <view class="btn-secondary" @tap="cancelMatch">取消匹配</view>
    </view>

    <!-- 对局中 -->
    <template v-else-if="phase === 'playing'">
      <TopHud
        :level-id="0"
        :level-name="'竞速关卡'"
        :chapter-name="opponent.device"
        :route-text="routeText"
        :time-text="timeText"
        :best-star="0"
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

      <view class="opponent-bar">
        <text>{{ opponent.device }}</text>
        <text :class="opponentDone ? 'done' : 'waiting'">{{ opponentDone ? '已提交' : '思考中…' }}</text>
      </view>
    </template>

    <!-- 结算 -->
    <view v-else class="result-mask">
      <view class="result-card">
        <text class="result-title" :class="raceResult.outcome">{{ outcomeText }}</text>
        <view class="rep-row"><text class="rep-label">我的方案</text><text class="rep-num">{{ raceResult.you.value }} / 目标 {{ raceResult.you.goal }}</text></view>
        <view class="rep-row"><text class="rep-label">对手方案</text><text class="rep-num">{{ raceResult.opponent.value }} / 目标 {{ raceResult.opponent.goal }}</text></view>
        <view class="rep-row"><text class="rep-label">差距</text><text class="rep-num">{{ raceResult.you.gap }}</text></view>
        <view class="row">
          <view class="btn-primary" @tap="rematch">再来一局</view>
          <view class="btn-secondary" @tap="goHome">返回大厅</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, onUnmounted, ref, shallowRef, reactive } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import TopHud from '../../components/dispatch/TopHud.vue'
import TripSwitcher from '../../components/dispatch/TripSwitcher.vue'
import CapacityBar from '../../components/dispatch/CapacityBar.vue'
import CargoBoard from '../../components/dispatch/CargoBoard.vue'
import BottomBar from '../../components/dispatch/BottomBar.vue'
import { useDispatch } from '../../composables/useDispatch.js'
import { joinRace, submitRace, leaveRace, onRaceMessage } from '../../core/dispatch/raceApi.js'

const phase = ref('waiting')
const opponent = ref({ device: '对手' })
const opponentDone = ref(false)
const session = shallowRef(null)
const level = shallowRef(null)
const raceResult = ref(null)
let offMsg = null

const state = computed(() => session.value?.state)
const result = computed(() => session.value?.result.value)
const ui = computed(() => session.value?.ui.value)
const loadedCount = computed(() => session.value?.loadedCount.value || 0)

const routeText = computed(() => {
  if (!level.value) return ''
  const cap = `运力 ${level.value.capacity.weight} 重 / ${level.value.capacity.volume} 容`
  return level.value.trips === 2 ? `${cap} · 双趟` : `${cap} · 单趟`
})

const currentTripTotals = computed(() => {
  const trip = result.value?.trips.find((t) => t.key === state.value.currentTrip)
  return trip || { weight: 0, volume: 0, footprint: 0, value: 0 }
})
const tripsSummary = computed(() =>
  (result.value?.trips || []).map((t) => ({ key: t.key, label: t.label, value: t.value })),
)

const violationIds = computed(() => {
  const ids = new Set()
  for (const v of result.value?.violations || []) {
    if (v.code === 'weight' || v.code === 'volume' || v.code === 'footprint') {
      const trip = result.value.trips.find((t) => t.key === v.trip)
      if (trip) trip.ids.forEach((id) => ids.add(id))
    } else if (v.group) {
      const prefix = v.code.startsWith('mutex') ? 'mutex' : 'bind'
      level.value.items.filter((it) => it[prefix] === v.group).forEach((it) => ids.add(it.id))
    }
  }
  return [...ids]
})

const timeText = computed(() => {
  const s = Math.floor((state.value?.elapsedMs || 0) / 1000)
  const m = String(Math.floor(s / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return `${m}:${ss}`
})

const outcomeText = computed(() => {
  const o = raceResult.value?.outcome
  if (o === 'win') return '胜利！'
  if (o === 'lose') return '惜败'
  return '平局'
})

let timer = null
function startTimer() {
  if (timer) clearInterval(timer)
  timer = setInterval(() => session.value?.tick(), 500)
}

function connect() {
  phase.value = 'waiting'
  opponentDone.value = false
  raceResult.value = null
  joinRace()
}

onShow(() => { connect() })

offMsg = onRaceMessage((msg) => {
  if (msg.type === 'race.matched') {
    const snap = msg.payload.snapshot
    level.value = reactive({
      id: 'race',
      name: '竞速关卡',
      chapter: 0,
      trips: snap.trips,
      capacity: snap.capacity,
      hints: snap.hints,
      items: snap.items,
      goalValue: snap.goalValue,
      optimal: { value: snap.optimalValue },
    })
    opponent.value = msg.payload.opponent || { device: '对手' }
    session.value = useDispatch(level.value, { trackProgress: false })
    phase.value = 'playing'
    startTimer()
  } else if (msg.type === 'race.opponent-status') {
    opponentDone.value = true
  } else if (msg.type === 'race.opponent-left') {
    uni.showToast({ title: '对手已离开', icon: 'none' })
    connect()
  } else if (msg.type === 'race.result') {
    raceResult.value = msg.payload
    phase.value = 'result'
  }
})

onUnmounted(() => {
  if (offMsg) offMsg()
  if (timer) clearInterval(timer)
  leaveRace()
})

// ---- 交互 ----
function onToggle(item) { session.value?.toggleItem(item) }
function onSelectTrip(t) { session.value?.selectTrip(t) }
function undo() { session.value?.undo() }
function clear() { session.value?.clear() }
function onHint() { session.value?.hint() }

const flashMsg = ref('')
let flashTimer = null
function flash(text) {
  flashMsg.value = text
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => { flashMsg.value = '' }, 1800)
}

function onSubmit() {
  if (!session.value || state.value.phase !== 'PLAYING') return
  if (loadedCount.value === 0) { flash('至少先装一件货'); return }
  submitRace(session.value.state.assignment)
  flash('方案已提交，等待对手…')
}

function cancelMatch() {
  leaveRace()
  goHome()
}

function rematch() { connect() }

function goHome() {
  uni.navigateBack({ fail: () => uni.reLaunch({ url: '/pages/dispatch/index' }) })
}

function onBack() {
  uni.showModal({
    title: '退出竞速？',
    content: '当前方案不会提交，匹配将中断。',
    confirmText: '退出',
    cancelText: '继续',
    success: (res) => { if (res.confirm) { leaveRace(); goHome() } },
  })
}
</script>

<style scoped>
.page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  overflow: hidden;
  background: radial-gradient(circle at 50% 34%, rgba(122, 150, 220, 0.1), transparent 55%), #0b120e;
}
.capacity { display: flex; gap: 16rpx; padding: 0 28rpx 16rpx; }
.flash {
  position: absolute; left: 50%; top: 150rpx; transform: translateX(-50%); z-index: 90;
  padding: 12rpx 32rpx; border-radius: 999rpx; background: rgba(20, 28, 22, 0.92);
  border: 2rpx solid #2b3a2e; color: #e8d9b0; font-size: 24rpx; white-space: nowrap;
}
.lobby { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 24rpx; padding: 0 56rpx; }
.lobby-title { font-size: 44rpx; color: #f2eddf; font-weight: 700; letter-spacing: 6rpx; }
.lobby-tip { font-size: 24rpx; color: #9aa38f; text-align: center; line-height: 1.7; }
.lobby-state { font-size: 24rpx; color: #8ab648; }
.spinner { width: 56rpx; height: 56rpx; border: 4rpx solid #243027; border-top-color: #8ab648; border-radius: 50%; animation: spin 1s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.opponent-bar {
  display: flex; justify-content: space-between; padding: 16rpx 32rpx;
  font-size: 23rpx; color: #9aa38f; border-top: 2rpx solid #1c271f;
}
.opponent-bar .done { color: #8ab648; }
.opponent-bar .waiting { color: #7d8774; }

.result-mask { flex: 1; display: flex; align-items: center; justify-content: center; padding: 40rpx; }
.result-card {
  width: 100%; max-width: 560rpx; padding: 40rpx 32rpx; border-radius: 24rpx;
  background: rgba(20, 28, 22, 0.92); border: 2rpx solid #243027;
  display: flex; flex-direction: column; gap: 24rpx;
}
.result-title { font-size: 40rpx; font-weight: 700; text-align: center; }
.result-title.win { color: #e3c07a; }
.result-title.lose { color: #e8a0a0; }
.result-title.draw { color: #9db8ff; }
.rep-row { display: flex; justify-content: space-between; font-size: 25rpx; color: #b9c2ae; }
.rep-label { color: #7d8774; }
.rep-num { color: #ecefe6; font-weight: 600; }
.row { display: flex; gap: 16rpx; justify-content: center; margin-top: 16rpx; }
.btn-primary { padding: 18rpx 36rpx; border-radius: 14rpx; background: rgba(138, 182, 72, 0.2); border: 2rpx solid #2c3a26; color: #8ab648; font-size: 26rpx; }
.btn-secondary { padding: 18rpx 36rpx; border-radius: 14rpx; background: rgba(180, 146, 66, 0.12); border: 2rpx solid #2c3a26; color: #e8d9b0; font-size: 26rpx; }
</style>
