# 辎重调度（Supply Dispatch）

双约束装载规划闯关：运输车同时受载重与容积限制，包裹之间存在互斥与绑定关系，玩家要选出总价值最高且合法的一车（或两车）货。单人 6 章 24 关（每关 5–10 分钟）+ 每日挑战 + 双人同题竞速。

工程骨架沿用 game-hub 工作区内 `005_star-track`（星轨对位）的开发框架：

- uni-app + Vue3 页面与构建（`npm run dev:h5` / `build:h5`）
- 纯 JS 核心逻辑 + Vitest（`vitest.config.js` 不加载 uni 插件，node 环境跑核心测试）
- `server/` 同端口静态托管 + ws 骨架 + 每日挑战出题/判定 API，`scripts/build-server.mjs` 用 esbuild 打单文件
- 关卡数据为手写数据表，求解器装配期复算最优解并回填黄金值
- 每日挑战：服务端按日期种子确定性出题，提交后服务端复算合法性/价值/星级，记录历史最好成绩
- 双人竞速（`server/race.js` + `pages/dispatch/race.vue`）：服务端匹配房间、双方同题、提交后服务端复算并判定胜负

## 快速开始

> 依赖集中在工作区根 `node_modules`，项目目录内无需 `npm install`。

```bash
npm run dev:h5          # 浏览器开发
npm test                # 145 个用例（核心逻辑 + 关卡数据 + 最优解快照 + 24 关演练 + 每日挑战 + 竞速 + 组件接线）
npm run validate:levels  # 24 关数据体检表
npm run gen:optimal      # 回填每关 optimalValue（改了包裹/运力后跑）
npm run gen:golden       # 更新最优解黄金快照
npm run verify           # CI 同款：关卡校验 + 全部测试 + H5 构建
npm run build:h5         # 产物 dist/build/h5
npm run build:server      # 产物 server/server.bundle.mjs（自包含）
node server/server.bundle.mjs   # 同端口托管 dist/build/h5（端口 3007）
```

## 测试分层

- `dispatch-{constraints,solver,judge,levels,progress}.test.js`：node 环境纯逻辑，覆盖双约束汇总、互斥/绑定/双趟判定、枚举求解、通关与星级口径、存档读写。
- `dispatch-golden.test.js`：24 关最优解黄金快照（`tests/fixtures/level-optimal.golden.json`），数据或求解实现改动导致最优值/方案变化会逐关报差异；确认无误后用 `npm run gen:golden` 更新。
- `dispatch-playthrough.test.js`：24 关全量演练——把求解器给出的最优方案装入并提交，断言通过、三星、差距 0；空方案断言不通过。
- `dispatch-wiring.test.js`：扫所有 `.vue`，模板里每个 `@tap/@select/...` 的处理函数都必须在 `<script setup>` 里真的有定义。
- `dispatch-daily.test.js`：每日挑战出题确定性、快照口径、服务端判定与记录合并。
- `dispatch-race.test.js`：双人竞速房间匹配、同题下发、服务端复算与胜负判定。

## 目录

```
src/
  core/dispatch/
    constraints.js  # 双约束汇总 + 互斥/绑定/双趟违规判定（唯一约束实现）
    solver.js       # 枚举求解：单趟子集掩码、双趟三态分配
    judge.js        # 结果汇总：合法/通关/星级/差距/违规文案
    levels.js       # 关卡装配、章节元信息、星级规则
    validate.js     # 关卡数据硬约束校验（CI 可用）
    progress.js    # 进度存档（storage 可注入）
    hint.js         # 对照最优解的单件提示
    editor.js       # 关卡编辑器：单关/全量分析（analyzeLevel / analyzeLevels / emptyLevel）
    levelData.js    # 唯一 import JSON 的入口
    dailyApi.js     # 每日挑战 HTTP 封装 + 本地完成态
    raceApi.js      # 双人竞速 HTTP 封装
  composables/
    useDispatch.js  # 单局状态机：勾选/换趟/撤销/清空/提示/提交/重开
    useSound.js     # 音效实例池 + 静音持久化
  components/dispatch/ # TopHud / TripSwitcher / CapacityBar / CargoBoard / BottomBar / ResultSheet / GuideOverlay
  pages/dispatch/      # index 大厅 / levels 图册 / game 关卡 / daily 每日挑战 / race 竞速 / editor 编辑器 / help 规则
  data/levels.v1.json
scripts/
  validate-levels.mjs
  gen-optimal.mjs
  gen-golden.mjs
  build-server.mjs
server/
  index.js         # 静态托管 + /api/health + 每日挑战路由 + race 路由 + ws health
  port.js          # PORT > config.json > 3007
  daily.js         # 种子出题 + 服务端复算判定（纯函数）
  daily-store.js   # 历史最好成绩记录持久化
  race.js          # 双人竞速：匹配房间、双方同题、服务端复算判胜负
tests/             # 11 个测试文件 + 黄金快照（2026-11-25 实跑 145 条全绿）
docs/辎重调度/      # 需求文档、技术方案、关卡数据
```

## 判定口径（唯一实现）

方案 `assignment = { [itemId]: 0|1|2 }`（0 未装 / 1 第一趟 / 2 第二趟）。每趟独立校验载重、容积、互斥同车、绑定整组；绑定组不得跨趟拆分。`legal` 为无任何违规；`pass = legal && value ≥ goalValue`。星级：达最优 3★，≥95% 最优 2★，达目标 1★。
