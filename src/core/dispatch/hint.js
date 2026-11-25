// 提示：对照预计算的最优解，指出一件「该装未装」的包裹；没有则提示一件「不该装却装了」的。
// 只返回一件，不泄露全解；调用方负责扣提示次数与高亮脉动。
import { normalizeAssignment } from './constraints.js'

export function nextHint(level, assignment) {
  const norm = normalizeAssignment(level.items, assignment)
  const opt = level.optimal.assignment

  for (const it of level.items) {
    const o = opt[it.id]
    if (o > 0 && norm[it.id] === 0) {
      return {
        itemId: it.id,
        trip: o,
        text: o === 2 ? '这件货建议装进第二趟' : '这件货建议装车',
      }
    }
  }
  for (const it of level.items) {
    if (norm[it.id] > 0 && opt[it.id] === 0) {
      return { itemId: it.id, trip: 0, text: '这件货不在最优组合里，考虑卸下' }
    }
  }
  return null
}
