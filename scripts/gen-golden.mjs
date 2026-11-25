// 生成关卡最优解黄金快照：node scripts/gen-golden.mjs
// 改动关卡数据或求解实现后，先跑校验，再跑这个脚本更新快照，并在提交里复核差异。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { hydrateLevels } from '../src/core/dispatch/levels.js'

const SRC = new URL('../src/data/levels.v1.json', import.meta.url)
const OUT = new URL('../tests/fixtures/level-optimal.golden.json', import.meta.url)

const data = JSON.parse(readFileSync(SRC, 'utf8'))
const { levels } = hydrateLevels(data)

const golden = {
  version: data.version || 1,
  count: levels.length,
  levels: levels.map((l) => ({
    id: l.id,
    name: l.name,
    chapter: l.chapter,
    trips: l.trips,
    optimal: l.optimal.value,
    goal: l.goalValue,
    assignment: l.optimal.assignment,
  })),
}

mkdirSync(dirname(OUT.pathname.replace(/^\/([A-Za-z]:)/, '$1')), { recursive: true })
writeFileSync(OUT, JSON.stringify(golden, null, 2) + '\n', 'utf8')
console.log(`✓ 已写入 ${golden.count} 关最优解快照：tests/fixtures/level-optimal.golden.json`)
