// 单局状态机：勾选 / 换趟 / 撤销 / 清空 / 提示 / 提交 / 重开
// 只依赖纯逻辑模块 + uni storage；页面只负责渲染与转发交互。
import { reactive, computed, ref } from 'vue'
import { evaluate, judgeForUi } from '../core/dispatch/judge.js'
import { nextHint } from '../core/dispatch/hint.js'
import { loadProgress, recordWin, recordAttempt, saveProgress } from '../core/dispatch/progress.js'
import { useSound } from './useSound.js'

export function useDispatch(level, { trackProgress = true } = {}) {
  const sound = useSound()
  const progress = ref(loadProgress())

  const state = reactive({
    phase: 'PLAYING', // PLAYING | WON
    assignment: Object.fromEntries(level.items.map((it) => [it.id, 0])),
    currentTrip: 1,
    mistakes: 0,
    hintsLeft: level.hints,
    hintsUsed: 0,
    startedAt: Date.now(),
    elapsedMs: 0,
    hintItemId: null,
    result: null,
    loadedOrder: [], // 已装包裹 id 栈，供撤销
  })

  const result = computed(() => evaluate(level, state.assignment))
  const ui = computed(() => judgeForUi(result.value))
  const loadedCount = computed(() => state.loadedOrder.length)

  /** 点击包裹：单趟 0→1→0；双趟 0→1→2→0 */
  function toggleItem(item) {
    if (state.phase !== 'PLAYING') return { ok: false, reason: 'LOCKED' }
    const cur = state.assignment[item.id]
    const next = level.trips === 1
      ? (cur === 0 ? 1 : 0)
      : (cur === 0 ? 1 : cur === 1 ? 2 : 0)
    state.assignment[item.id] = next
    state.hintItemId = null

    if (next === 0) {
      const i = state.loadedOrder.indexOf(item.id)
      if (i >= 0) state.loadedOrder.splice(i, 1)
      sound.play('remove')
    } else {
      if (!state.loadedOrder.includes(item.id)) state.loadedOrder.push(item.id)
      state.currentTrip = next
      sound.play('place')
    }
    return { ok: true, action: next === 0 ? 'remove' : 'place', trip: next }
  }

  function selectTrip(t) {
    if (level.trips !== 2) return
    state.currentTrip = t
    sound.play('tap')
  }

  /** 撤销最后装上的包裹 */
  function undo() {
    if (state.phase !== 'PLAYING' || state.loadedOrder.length === 0) return false
    const id = state.loadedOrder.pop()
    state.assignment[id] = 0
    state.hintItemId = null
    sound.play('remove')
    return true
  }

  function clear() {
    if (state.phase !== 'PLAYING' || state.loadedOrder.length === 0) return false
    for (const it of level.items) state.assignment[it.id] = 0
    state.loadedOrder = []
    state.hintItemId = null
    sound.play('clear')
    return true
  }

  /** 提示：扣一次用量，返回待揭示的包裹（null 表示没有可提示项） */
  function hint() {
    if (state.phase !== 'PLAYING' || state.hintsLeft <= 0) return null
    const h = nextHint(level, state.assignment)
    if (!h) return null
    state.hintsLeft -= 1
    state.hintsUsed += 1
    state.hintItemId = h.itemId
    if (h.trip > 0) state.currentTrip = h.trip
    sound.play('hint')
    return h
  }

  /** 提交：唯一判定入口；对外只拿汇总结果 */
  function submit() {
    if (state.phase !== 'PLAYING') return null
    const r = evaluate(level, state.assignment)
    if (r.pass) {
      state.phase = 'WON'
      state.result = judgeForUi(r)
      if (trackProgress) progress.value = saveProgress(recordWin(progress.value, { levelNo: level.id, star: r.star }))
      sound.play('win')
      return state.result
    }
    state.mistakes += 1
    state.result = judgeForUi(r)
    sound.play(r.legal ? 'pass' : 'fail')
    return state.result
  }

  /** 回填服务端（每日挑战）判定结果：不写主关卡进度，只更新本局状态 */
  function applyRemoteVerdict(v) {
    state.result = v
    if (v.pass) {
      state.phase = 'WON'
      sound.play('win')
    } else {
      state.mistakes += 1
      sound.play(v.legal ? 'pass' : 'fail')
    }
  }

  /** 重开：清空方案、失误数、提示用量与计时，关卡布局不变 */
  function retry() {
    state.phase = 'PLAYING'
    for (const it of level.items) state.assignment[it.id] = 0
    state.currentTrip = 1
    state.mistakes = 0
    state.hintsLeft = level.hints
    state.hintsUsed = 0
    state.startedAt = Date.now()
    state.elapsedMs = 0
    state.hintItemId = null
    state.result = null
    state.loadedOrder = []
    sound.play('clear')
  }

  /** 进入关卡时记一次尝试（用于统计，不影响星级） */
  function markEntered() {
    if (!trackProgress) return
    progress.value = saveProgress(recordAttempt(progress.value))
  }

  function tick(now = Date.now()) {
    if (state.phase !== 'PLAYING') return
    state.elapsedMs = now - state.startedAt
  }

  return {
    state, result, ui, progress, loadedCount,
    toggleItem, selectTrip, undo, clear, hint, submit, applyRemoteVerdict, retry, markEntered, tick,
  }
}
