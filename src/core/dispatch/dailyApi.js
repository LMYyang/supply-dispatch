// 每日挑战客户端接口封装：拉取题目快照、提交方案由服务端复算判定。
// 开发态 H5 跑在 vite 端口，请求指向本机 3007；生产态与静态资源同源，走相对路径。
const BASE =
  typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.DEV
    ? 'http://127.0.0.1:3007'
    : ''

const DEVICE_KEY = 'dispatch_daily_device'
const DONE_KEY = 'dispatch_daily_v1'

function request(url, method, data) {
  return new Promise((resolve, reject) => {
    uni.request({
      url: BASE + url,
      method,
      data,
      timeout: 8000,
      success: (res) => {
        if (res.statusCode === 200 && res.data && res.data.ok) resolve(res.data)
        else reject(new Error((res.data && res.data.error) || `HTTP ${res.statusCode}`))
      },
      fail: (err) => reject(new Error((err && err.errMsg) || 'NETWORK_ERROR')),
    })
  })
}

/** 本地设备标识：无账号体系，仅用于服务端区分同一设备的历史最好成绩 */
export function getDeviceId() {
  let id = ''
  try { id = uni.getStorageSync(DEVICE_KEY) } catch { id = '' }
  if (!id) {
    const hex = Array.from({ length: 16 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('')
    id = `dev-${hex}`
    try { uni.setStorageSync(DEVICE_KEY, id) } catch { /* 存储不可用：本次临时生成 */ }
  }
  return id
}

/** 拉取每日挑战快照（不传日期则服务端取今天） */
export function fetchDaily(date) {
  const params = new URLSearchParams({ device: getDeviceId() })
  if (date) params.set('date', date)
  return request(`/api/daily?${params.toString()}`, 'GET')
}

/** 提交方案：服务端复算后返回 verdict 与合并后的最好成绩记录 */
export function submitDaily(date, assignment) {
  return request('/api/daily/submit', 'POST', { device: getDeviceId(), date, assignment })
}

/** 本地完成态（大厅角标）：{ [date]: { star, value, pass, at } } */
export function loadDailyDone() {
  try {
    const r = uni.getStorageSync(DONE_KEY)
    return r && typeof r === 'object' && !Array.isArray(r) ? r : {}
  } catch { return {} }
}

export function saveDailyDone(date, record) {
  const all = loadDailyDone()
  all[date] = { star: record.star, value: record.value, pass: record.pass, at: record.at }
  try { uni.setStorageSync(DONE_KEY, all) } catch { /* 存储不可用 */ }
}
