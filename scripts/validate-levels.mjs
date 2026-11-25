// 关卡校验 CLI：node scripts/validate-levels.mjs
// 成功打印 24 关摘要表并以 0 退出；失败逐条打印错误并以 1 退出（可直接接 CI）。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateAll } from '../src/core/dispatch/validate.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const FILE = process.argv[2] || path.join(ROOT, 'src', 'data', 'levels.v1.json')

const data = JSON.parse(fs.readFileSync(FILE, 'utf8'))
const { ok, errors, levels } = validateAll(data)

if (!ok) {
  console.error(`✗ 关卡数据校验失败（${errors.length} 处）`)
  for (const e of errors) console.error('  - ' + e)
  process.exit(1)
}

console.log(`✓ 关卡数据校验通过：${levels.length} 关，文件 ${path.basename(FILE)}（${fs.statSync(FILE).size} bytes）\n`)
console.log('  id  名称    章  趟  运力(重/容)  包裹  最优  目标  比例')
for (const l of levels) {
  const cap = `${l.capacity.weight}/${l.capacity.volume}`
  console.log(
    [
      String(l.id).padStart(4),
      l.name.padEnd(6, '　'),
      String(l.chapter).padStart(2),
      String(l.trips).padStart(2),
      cap.padStart(11),
      String(l.items.length).padStart(4),
      String(l.optimal.value).padStart(5),
      String(l.goalValue).padStart(5),
      `${Math.round(l.passRatio * 100)}%`,
    ].join(' ')
  )
}
