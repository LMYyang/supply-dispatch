// 回填每关最优解黄金值到关卡数据：node scripts/gen-optimal.mjs
// 求解器复算 optimalValue 写回 levels.v1.json；改了包裹/运力后先跑校验，再跑本脚本复核差异。
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { hydrateLevels } from '../src/core/dispatch/levels.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const FILE = path.join(ROOT, 'src', 'data', 'levels.v1.json')

const data = JSON.parse(readFileSync(FILE, 'utf8'))
const { levels } = hydrateLevels(data)
const byId = new Map(levels.map((l) => [l.id, l]))

for (const raw of data.levels) {
  const lv = byId.get(raw.id)
  raw.optimalValue = lv.optimal.value
}

writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n', 'utf8')
console.log(`✓ 已回填 ${levels.length} 关 optimalValue：src/data/levels.v1.json`)
