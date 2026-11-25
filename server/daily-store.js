// 每日挑战记录持久化：按「设备 @ 日期」存历史最好成绩（星级优先，其次价值）。
// 文件损坏/缺失时退化为空记录，不影响出题与判定。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(dirname(fileURLToPath(import.meta.url)), '..')
const FILE = path.join(ROOT, 'server', 'data', 'daily-records.json')

export function recordKey(device, date) {
  return `${device}@${date}`
}

/** 合并新旧记录：星级取高，同星级价值取高；纯函数，便于单测 */
export function mergeRecord(old, verdict) {
  const next = {
    date: verdict.date,
    star: verdict.star,
    value: verdict.value,
    pass: verdict.pass,
    at: Date.now(),
  }
  if (!old) return next
  if (verdict.star > old.star) return next
  if (verdict.star === old.star && verdict.value > old.value) return next
  return old
}

function readAll() {
  try {
    const raw = JSON.parse(readFileSync(FILE, 'utf8'))
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  } catch {
    return {}
  }
}

function writeAll(bag) {
  mkdirSync(path.dirname(FILE), { recursive: true })
  writeFileSync(FILE, JSON.stringify(bag, null, 2) + '\n', 'utf8')
}

export function getRecord(device, date) {
  const bag = readAll()
  return bag[recordKey(device, date)] || null
}

/** 保存本次提交的最好成绩，返回合并后的记录 */
export function saveRecord(device, date, verdict) {
  const bag = readAll()
  const key = recordKey(device, date)
  const merged = mergeRecord(bag[key], verdict)
  bag[key] = merged
  writeAll(bag)
  return merged
}
