<script>
export default {
  onLaunch() {
    // 只在 H5 生效：音频 play() 被 stop/切页打断会产生 AbortError 噪音，屏蔽这一类无害拒绝
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('unhandledrejection', (e) => {
        const r = e && e.reason
        if (r && (r.name === 'AbortError' || /play\(\) request was interrupted/.test(String(r.message || '')))) {
          e.preventDefault()
        }
      })
    }
  },
}
</script>

<style>
/* 全局辎重主题：深灰绿底 + 货金 + 暗橄榄 */
page,
body {
  background-color: #0b120e;
  color: #ecefe6;
  font-family: -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif;
  -webkit-font-smoothing: antialiased;
  /* 防止系统深色模式把界面反色 */
  color-scheme: light only;
}

/* 通用按钮 */
/* 统一 border-box：这些按钮常配 width:100% 使用，不设的话 padding/border 会把盒子撑出容器 */
.btn-primary,
.btn-secondary,
.btn-ghost {
  box-sizing: border-box;
}
.btn-primary {
  background: linear-gradient(180deg, #c99a3a, #8a6420);
  color: #fbf3df;
  border-radius: 24rpx;
  font-size: 32rpx;
  padding: 18rpx 64rpx;
  border: none;
  box-shadow: 0 6rpx 18rpx rgba(120, 88, 28, 0.45);
}
.btn-primary[disabled] {
  opacity: 0.45;
}
.btn-secondary {
  background: rgba(180, 146, 66, 0.12);
  color: #e8d9b0;
  border: 2rpx solid rgba(180, 146, 66, 0.5);
  border-radius: 24rpx;
  font-size: 30rpx;
  padding: 16rpx 56rpx;
}
.btn-ghost {
  background: transparent;
  color: #9aa38f;
  border: 2rpx solid #2a352c;
  border-radius: 20rpx;
  font-size: 26rpx;
  padding: 12rpx 32rpx;
}

/* 通用文字 */
.text-dim {
  color: #8b9583;
}
.text-gold {
  color: #e3c07a;
}
</style>
