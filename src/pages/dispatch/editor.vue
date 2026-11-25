<template>
  <view class="page">
    <view class="nav">
      <view class="icon-btn" @tap="back"><text class="icon">‹</text></view>
      <text class="nav-title">关卡编辑器</text>
      <view class="nav-right" />
    </view>

    <!-- 关卡元信息 -->
    <view class="card">
      <text class="h">关卡信息</text>
      <view class="grid">
        <view class="field"><text class="label">关卡 id</text><input v-model.number="level.id" type="number" class="input" /></view>
        <view class="field"><text class="label">名称</text><input v-model="level.name" class="input" /></view>
        <view class="field"><text class="label">章节 1-6</text><input v-model.number="level.chapter" type="number" class="input" /></view>
        <view class="field">
          <text class="label">趟次</text>
          <view class="seg">
            <text :class="['seg-item', level.trips === 1 && 'on']" @tap="level.trips = 1">单趟</text>
            <text :class="['seg-item', level.trips === 2 && 'on']" @tap="level.trips = 2">双趟</text>
          </view>
        </view>
      </view>
      <view class="grid">
        <view class="field"><text class="label">载重上限</text><input v-model.number="level.capacity.weight" type="number" class="input" /></view>
        <view class="field"><text class="label">容积上限</text><input v-model.number="level.capacity.volume" type="number" class="input" /></view>
        <view class="field"><text class="label">占地上限（可空）</text><input v-model.number="level.capacity.footprint" type="number" class="input" /></view>
        <view class="field"><text class="label">通关比例</text><input v-model.number="level.passRatio" type="digit" class="input" /></view>
      </view>
    </view>

    <!-- 包裹清单 -->
    <view class="card">
      <view class="card-head">
        <text class="h">包裹清单（{{ level.items.length }}）</text>
        <text class="link" @tap="addItem">+ 添加包裹</text>
      </view>

      <view v-for="(it, idx) in level.items" :key="idx" class="item">
        <view class="item-row">
          <input v-model="it.id" class="input sm" placeholder="id" />
          <input v-model="it.name" class="input grow" placeholder="名称" />
          <text class="del" @tap="removeItem(idx)">删</text>
        </view>
        <view class="item-row">
          <view class="mini"><text class="ml">重</text><input v-model.number="it.weight" type="number" class="input sm" /></view>
          <view class="mini"><text class="ml">容</text><input v-model.number="it.volume" type="number" class="input sm" /></view>
          <view class="mini"><text class="ml">值</text><input v-model.number="it.value" type="number" class="input sm" /></view>
          <view class="mini"><text class="ml">占地</text><input v-model.number="it.footprint" type="number" class="input sm" /></view>
        </view>
        <view class="item-row">
          <view class="mini"><text class="ml">互斥</text><input v-model="it.mutex" class="input sm" /></view>
          <view class="mini"><text class="ml">绑定</text><input v-model="it.bind" class="input sm" /></view>
          <text :class="['tag-toggle', it.fragile && 'on']" @tap="it.fragile = !it.fragile">易碎</text>
          <text :class="['tag-toggle', it.noStack && 'on']" @tap="it.noStack = !it.noStack">不叠</text>
        </view>
      </view>
    </view>

    <!-- 平衡性报表 -->
    <view class="card">
      <text class="h">平衡性报表</text>
      <view v-if="report.ok" class="report">
        <view class="rep-grid">
          <view class="rep"><text class="rep-num">{{ report.optimalValue }}</text><text class="rep-label">最优解价值</text></view>
          <view class="rep"><text class="rep-num">{{ report.goalValue }}</text><text class="rep-label">通关目标</text></view>
          <view class="rep"><text class="rep-num">{{ pct(report.goalRatio) }}</text><text class="rep-label">目标/最优</text></view>
          <view class="rep"><text class="rep-num">{{ report.greedyGap }}</text><text class="rep-label">贪心差距</text></view>
        </view>
        <view class="rep-line">全货合计：重 {{ report.totals.weight }} · 容 {{ report.totals.volume }} · 占地 {{ report.totals.footprint }} · 价值 {{ report.totals.value }}</view>
        <view class="rep-line">最优装载：重 {{ report.optimalLoad.weight }} · 容 {{ report.optimalLoad.volume }} · 占地 {{ report.optimalLoad.footprint }} · 价值 {{ report.optimalLoad.value }}</view>
        <view class="rep-line">运力利用率：重 {{ pct(report.utilization.weight) }} · 容 {{ pct(report.utilization.volume) }} · 占地 {{ pct(report.utilization.footprint) }}</view>
        <view class="rep-line">标签：互斥组 {{ report.tags.mutexGroups }} · 绑定组 {{ report.tags.bindGroups }} · 易碎 {{ report.tags.fragile }} · 不叠 {{ report.tags.noStack }} · 占地件 {{ report.tags.footprint }}</view>
      </view>
      <view v-else class="errors">
        <text v-for="(e, i) in report.errors" :key="i" class="err">· {{ e }}</text>
      </view>
    </view>

    <!-- 导入 / 导出 -->
    <view class="card">
      <text class="h">导入 / 导出 JSON</text>
      <textarea v-model="importText" class="textarea" placeholder="粘贴关卡 JSON（单关对象，或含 levels 的整包）" />
      <view class="row">
        <text class="btn-secondary" @tap="importJson">导入</text>
        <text class="btn-secondary" @tap="exportJson">生成导出</text>
        <text class="btn-secondary" @tap="copyExport">复制</text>
        <text class="btn-secondary" @tap="resetBlank">新建空白</text>
      </view>
      <textarea v-model="exportText" class="textarea" placeholder="导出结果" />
    </view>

    <view class="bottom-space" />
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { analyzeLevel, emptyLevel, normalizeLevel } from '../../core/dispatch/editor.js'

const level = reactive(emptyLevel(1))
const importText = ref('')
const exportText = ref('')

const report = computed(() => analyzeLevel(level))

function back() {
  uni.navigateBack()
}

function addItem() {
  level.items.push({
    id: `p${level.items.length + 1}`,
    name: `货物${level.items.length + 1}`,
    weight: 10,
    volume: 6,
    value: 15,
  })
}

function removeItem(idx) {
  level.items.splice(idx, 1)
}

function pct(v) {
  if (!v && v !== 0) return '—'
  return `${Math.round(v * 100)}%`
}

function resetBlank() {
  const blank = emptyLevel(level.id || 1)
  Object.assign(level, blank)
  exportText.value = ''
}

function importJson() {
  try {
    const parsed = JSON.parse(importText.value)
    const raw = Array.isArray(parsed) ? parsed[0] : (parsed.levels ? parsed.levels[0] : parsed)
    if (!raw || typeof raw !== 'object') throw new Error('解析结果不是关卡对象')
    Object.assign(level, {
      capacity: { weight: 60, volume: 30 },
      items: [],
      ...raw,
      capacity: { weight: 60, volume: 30, ...(raw.capacity || {}) },
    })
    uni.showToast({ title: '已导入', icon: 'success' })
  } catch (e) {
    uni.showToast({ title: `导入失败：${e.message}`, icon: 'none' })
  }
}

function exportJson() {
  exportText.value = JSON.stringify(normalizeLevel(level), null, 2)
}

function copyExport() {
  if (!exportText.value) exportJson()
  uni.setClipboardData({ data: exportText.value, success: () => uni.showToast({ title: '已复制', icon: 'success' }) })
}
</script>

<style scoped>
.page { min-height: 100vh; max-width: 760px; margin: 0 auto; padding: 0 32rpx calc(env(safe-area-inset-bottom) + 48rpx); box-sizing: border-box; background: #0b120e; }
.nav { display: flex; align-items: center; padding: calc(env(safe-area-inset-top) + 16rpx) 0 12rpx; }
.icon-btn { width: 72rpx; height: 72rpx; border-radius: 50%; background: rgba(180, 146, 66, 0.12); border: 2rpx solid rgba(180, 146, 66, 0.35); display: flex; align-items: center; justify-content: center; }
.icon { font-size: 44rpx; color: #e8d9b0; line-height: 1; margin-top: -6rpx; }
.nav-title { flex: 1; text-align: center; font-size: 32rpx; color: #f2eddf; font-weight: 600; }
.nav-right { width: 72rpx; }

.card { margin-top: 20rpx; padding: 28rpx; border-radius: 20rpx; background: rgba(20, 28, 22, 0.68); border: 2rpx solid #243027; display: flex; flex-direction: column; gap: 16rpx; }
.card-head { display: flex; justify-content: space-between; align-items: center; }
.h { font-size: 28rpx; color: #e3c07a; font-weight: 600; }
.link { font-size: 24rpx; color: #8ab648; }

.grid { display: flex; flex-wrap: wrap; gap: 18rpx; }
.field { flex: 1 1 40%; display: flex; flex-direction: column; gap: 8rpx; }
.label { font-size: 22rpx; color: #7d8774; }
.input { background: #121a14; border: 2rpx solid #243027; border-radius: 12rpx; padding: 14rpx 16rpx; color: #ecefe6; font-size: 25rpx; }
.input.sm { padding: 10rpx 12rpx; font-size: 23rpx; }
.input.grow { flex: 1; }

.seg { display: flex; gap: 10rpx; }
.seg-item { padding: 10rpx 20rpx; border-radius: 10rpx; background: #121a14; color: #9aa38f; font-size: 23rpx; }
.seg-item.on { background: rgba(138, 182, 72, 0.2); color: #8ab648; }

.item { padding: 18rpx; border-radius: 16rpx; background: rgba(18, 26, 20, 0.7); border: 2rpx solid #1c271f; display: flex; flex-direction: column; gap: 12rpx; }
.item-row { display: flex; align-items: center; gap: 12rpx; flex-wrap: wrap; }
.mini { display: flex; align-items: center; gap: 8rpx; }
.ml { font-size: 20rpx; color: #7d8774; width: 34rpx; }
.del { font-size: 22rpx; color: #e8a0a0; padding: 8rpx 12rpx; }
.tag-toggle { font-size: 21rpx; padding: 8rpx 16rpx; border-radius: 10rpx; background: #121a14; color: #7d8774; }
.tag-toggle.on { background: rgba(232, 196, 138, 0.18); color: #e8c48a; }

.report { display: flex; flex-direction: column; gap: 12rpx; }
.rep-grid { display: flex; gap: 16rpx; }
.rep { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 6rpx; }
.rep-num { font-size: 32rpx; color: #ecefe6; font-weight: 700; }
.rep-label { font-size: 20rpx; color: #7d8774; }
.rep-line { font-size: 23rpx; color: #b9c2ae; line-height: 1.6; }
.errors { display: flex; flex-direction: column; gap: 8rpx; }
.err { font-size: 23rpx; color: #e8a0a0; }

.row { display: flex; gap: 16rpx; flex-wrap: wrap; }
.btn-secondary { padding: 14rpx 24rpx; border-radius: 12rpx; background: rgba(138, 182, 72, 0.12); border: 2rpx solid #2c3a26; color: #8ab648; font-size: 24rpx; }
.textarea { background: #121a14; border: 2rpx solid #243027; border-radius: 12rpx; padding: 16rpx; color: #b9c2ae; font-size: 22rpx; min-height: 160rpx; width: 100%; box-sizing: border-box; }
.bottom-space { height: 48rpx; }
</style>
