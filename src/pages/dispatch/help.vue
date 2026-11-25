<template>
  <view class="page">
    <view class="nav">
      <view class="icon-btn" @tap="back"><text class="icon">‹</text></view>
      <text class="nav-title">规则</text>
      <view class="nav-right" />
    </view>

    <view class="card">
      <text class="h">一句话</text>
      <text class="p">在运输车的载重与容积双重限制下，处理互斥与绑定包裹，规划一趟或两趟运输，选出总价值最高且合法的一车货。</text>
    </view>

    <view class="card">
      <text class="h">怎么玩</text>
      <view class="step"><text class="n">1</text><text class="p">看清每件货的重量、体积、价值，以及互斥 / 绑定标签。</text></view>
      <view class="step"><text class="n">2</text><text class="p">点包裹装车：单趟在「待装 ↔ 上车」间切换；双趟在「待装 → 第一趟 → 第二趟」间循环。再点一次卸下。</text></view>
      <view class="step"><text class="n">3</text><text class="p">顶部运力条实时显示当前趟次的载重与容积；超限会变红提示，但不会自动禁止装车。</text></view>
      <view class="step"><text class="n">4</text><text class="p">点「发车」校验：合法且价值达到目标即通关；结算展示当前价值、通关目标与最优解差距。</text></view>
    </view>

    <view class="card">
      <text class="h">约束关系</text>
      <view class="rule-row">
        <text class="rule-name">载重</text>
        <text class="rule-tip">每一趟总重量不得超过运输车重量上限。</text>
      </view>
      <view class="rule-row">
        <text class="rule-name">容积</text>
        <text class="rule-tip">每一趟总体积不得超过运输车容积上限；重量、容积任一项超限都不可出发。</text>
      </view>
      <view class="rule-row">
        <text class="rule-name">占地</text>
        <text class="rule-tip">部分货物标注占地，每一趟占地总和不得超过占地上限；这是与载重、容积并列的第三项运力。</text>
      </view>
      <view class="rule-row">
        <text class="rule-name">易碎</text>
        <text class="rule-tip">易碎品不得与单件重量 ≥25 的重型货装进同一趟，避免被压坏。</text>
      </view>
      <view class="rule-row">
        <text class="rule-name">不叠</text>
        <text class="rule-tip">标注不可堆叠的货物，同一趟最多只能装一件。</text>
      </view>
      <view class="rule-row">
        <text class="rule-name">互斥</text>
        <text class="rule-tip">同组互斥包裹不能装进同一趟；双趟关中可以分开两趟，或只装其中一件。</text>
      </view>
      <view class="rule-row">
        <text class="rule-name">绑定</text>
        <text class="rule-tip">同组绑定包裹必须整组进入同一趟；只装一部分、或拆分到两趟，都算违规。</text>
      </view>
      <view class="rule-row">
        <text class="rule-name">双趟</text>
        <text class="rule-tip">高难关卡分两趟运送，两趟价值合并计算；每一趟都要单独满足载重、容积与标签约束。</text>
      </view>
    </view>

    <view class="card">
      <text class="h">通关与星级</text>
      <view class="star-line"><text class="stars gold">★★★</text><text class="p">达到本关最优解</text></view>
      <view class="star-line"><text class="stars">★★☆</text><text class="p">达到最优解的 95% 及以上</text></view>
      <view class="star-line"><text class="stars">★☆☆</text><text class="p">达到通关目标值（最优解的 90%，或关卡指定目标）</text></view>
      <text class="p dim">星级只记录历史最好成绩，重开、重进都不会降级。结算的「距最优」用于衡量还有多少提升空间。</text>
    </view>

    <view class="card">
      <text class="h">小技巧</text>
      <text class="p">· 先算绑定组的整体重量与体积，再决定整组要不要装。</text>
      <text class="p">· 互斥二选一，结合剩下的运力判断哪一件更划算，不要只看单件价值。</text>
      <text class="p">· 双趟关先安排重货 / 大件，再用轻货填第二趟的余量。</text>
      <text class="p">· 贪心（只挑单位价值最高的）在双约束加互斥时往往失效，必要时枚举几组方案对比。</text>
    </view>

    <view class="bottom-space" />
  </view>
</template>

<script setup>
function back() {
  uni.navigateBack()
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  max-width: 760px;
  margin: 0 auto;
  padding: 0 32rpx;
  box-sizing: border-box;
  background: #0b120e;
}
.nav { display: flex; align-items: center; padding: calc(env(safe-area-inset-top) + 16rpx) 0 12rpx; }
.icon-btn {
  width: 72rpx; height: 72rpx; border-radius: 50%;
  background: rgba(180, 146, 66, 0.12); border: 2rpx solid rgba(180, 146, 66, 0.35);
  display: flex; align-items: center; justify-content: center;
}
.icon { font-size: 44rpx; color: #e8d9b0; line-height: 1; margin-top: -6rpx; }
.nav-title { flex: 1; text-align: center; font-size: 32rpx; color: #f2eddf; font-weight: 600; }
.nav-right { width: 72rpx; }

.card {
  margin-top: 20rpx;
  padding: 28rpx;
  border-radius: 20rpx;
  background: rgba(20, 28, 22, 0.68);
  border: 2rpx solid #243027;
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}
.h { font-size: 28rpx; color: #e3c07a; font-weight: 600; }
.p { font-size: 25rpx; color: #b9c2ae; line-height: 1.75; }
.p.dim { color: #7d8774; font-size: 22rpx; }
.step { display: flex; gap: 14rpx; align-items: flex-start; }
.n {
  width: 34rpx; height: 34rpx; line-height: 34rpx; text-align: center;
  border-radius: 50%; background: rgba(201, 154, 58, 0.25);
  color: #e8d9b0; font-size: 20rpx; flex: none; margin-top: 4rpx;
}
.rule-row { display: flex; gap: 14rpx; padding: 8rpx 0; border-bottom: 2rpx solid #162019; }
.rule-row:last-child { border-bottom: none; }
.rule-name { width: 96rpx; font-size: 24rpx; color: #e8d9b0; flex: none; }
.rule-tip { flex: 1; font-size: 23rpx; color: #9aa38f; line-height: 1.6; }
.star-line { display: flex; align-items: center; gap: 16rpx; }
.stars { font-size: 26rpx; color: #3a4360; letter-spacing: 2rpx; }
.stars.gold { color: #e3c07a; }
.bottom-space { height: calc(env(safe-area-inset-bottom) + 48rpx); }
</style>
