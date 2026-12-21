# Batch 4 工单：三面墙盒屋拖拽家居网格 + 室外 3×3 九宫格农场种植（终章完结）

> **推荐执行模型**：**Codex（`gpt6.3`）**（涉及老 iPad 手指触控 Pointer Events 拖拽吸附、AABB 红绿碰撞实时预览、18 件圆润暖系微缩家具绘制及 3×3 离线成长菜地）
> **工作目录**：`d:\antigravity\kids-checkin-game`
> **执行前必读（严禁修改核心契约与状态机）**：
> - `docs/ARCHITECTURE.md`（**iPad Air 2 · iPadOS 15.8.5 红线**：禁用 `backdrop-blur`、`100dvh`、`:has()`、`crypto.subtle`，粒子 ≤ 30）
> - `src/types/game.ts`、`src/db/database.ts`、`src/data/assetManifest.ts`、`src/store/useGameStore.ts`
> - `src/utils/roomCollision.ts`（已写好 `hasGridCollision`、`getFurnitureZIndex`、`evaluateRoomSets`，直接调用！）
> - `src/utils/gardenLogic.ts`（已写好 `computePlotGrowth`，直接调用！）
> - `src/data/catalogFurniture.ts` & `src/data/catalogCrops.ts`

---

## 任务目标
点亮最后两大玩法模块——**模块 5（三面墙微缩盒屋 8×5 网格拖拽家居 + 套装奖励）** 与 **模块 6（室外木屋 3×3 九宫格菜地种植循环 + 农产品喂宠/卖金币）**，彻底移除 `ComingSoonDrawer`，完成全部 **9 大模块 100% 完整可玩版**！

---

## 详细交付清单

### 1. 18 件圆润暖系微缩家具渲染组件（`src/components/home/FurnitureSprite.tsx`）
- 覆盖 `FURNITURE_CATALOG` 中全部 3 套 × 6 件 = **18 件家具**（暖阳木屋 / 草莓甜心 / 童话星空）；
- 采用与 `interior-room.webp` 契合的**无粗黑线、柔和微缩立体渐变 SVG**（带柔和地面投影与略带 35° 俯视立体感，支持 `flipped` 水平镜像）；
- 同时预留 PNG 覆盖能力：如果后续 `public/assets/${item.assetKey}.png` 存在自定义图片可轻松扩展，但当前内置精绘 SVG 必须精致完整、辨识度极高（床、圆毯、圆桌、书架、绿植、挂钟、沙发、梳妆台、望远镜、星空夜灯等一眼可辨）。

### 2. 三面墙盒屋实时网格与拖拽编辑器（`src/components/home/RoomGridEditor.tsx`）
- 仅在 `activeScene === 'interior_room'` 时挂载于 `MainStage.tsx` 内：
  - **地面 & 地毯层容器**：精准对齐 `INTERIOR_ANCHORS.floorGridBounds`（`8 列 × 5 行` 网格）；
  - **后墙层容器**：精准对齐 `INTERIOR_ANCHORS.backWallBounds`（`8 列 × 1 行` 网格）；
- **双模式交互（兼顾日常欣赏与拖拽装扮）**：
  - **日常展示态**：隐藏网格线，按 `getFurnitureZIndex` 渲染全部已摆放家具 + 渲染当前已激活的套装氛围微光特效（例如暖阳金粉微光 / 草莓粉色星光 / 童话星空萤火，总粒子 ≤ 16 个）；点击任意家具自动进入选中编辑态；
  - **拖拽编辑态**（当 `activeDrawer === 'furniture'` 或有 `selectedInstanceId` 时激活）：
    - 显示柔和半透明奶油网格参考线；
    - 支持老 iPad 手指触摸 + 鼠标 **Pointer Events 拖拽吸附（Grid Snap）**：拖动某件家具时实时换算目标 `(gridX, gridY)`，调用 `hasGridCollision` 实时渲染**绿色半透明底格（可放）**或**红色半透明底格（重叠/越界）**；松手若合法则调用 `movePlacedFurniture` + `playClick()`，非法则轻弹回原位 + `playErrorSoft()`；
    - 选中家具上方浮出两个大号圆形快捷按钮（`>= 56px`）：`🔄 翻转`（若 `item.canFlip`）与 `📦 收回仓库`（调用 `removePlacedFurniture`）。

### 3. 家居装扮抽屉（`src/components/home/FurnitureDrawer.tsx`）
- **贴心设计（关键！）**：为了在打开家居抽屉时还能看见三面墙房间并拖拽家具，采用**底部紧凑半高抽屉（占舞台高度约 40%，不遮挡上半部分三面墙盒屋！同时可一键切到「室内小屋」场景）**，或提供「收起面板去拖动房间家具」大按钮！
- 顶部 3 大标签：
  1. `📦 我的仓库`：列出 `furnitureOwned[id] > placedCount` 的闲置家具，点击一键调用 `placeFurnitureFromInventory` 自动找空位放进房间（自动切换到 `interior_room`）并播报语音；
  2. `🛍️ 家具商店`：按主题筛选（全部 / 暖阳木屋 / 草莓甜心 / 童话星空）展示全部 18 件家具，标注尺寸（如 `2×2`）、层类型（地毯/地面/墙面）、金币价、🔊 语音朗读与 `HoldConfirmButton`（0.8s 长按购买）；
  3. `✨ 主题套装`：调用 `evaluateRoomSets` 展示 3 套主题收集进度条（如 `3/6`）、里程碑奖励（+25 币 / +60 币）是否已达成，引导孩子凑齐套装！
- 右上角提供防误触「一键收纳全屋」`HoldConfirmButton`（`durationMs={1200}`，调用 `clearRoomToInventory`）。

### 4. 室外 3×3 木栅栏菜地实景浮层与种植抽屉（`src/components/garden/`）
1. `GardenOverlay.tsx`：
   - 挂载于室外大庄园 `EXTERIOR_ANCHORS.gardenBedZone` 区域内，渲染 3×3 九宫格透明交互层（每 15 秒轻量刷新一次成长阶段显示）；
   - 每块地直观展示：
     - 未开垦：小金锁图标（点击打开菜地抽屉引导扩地）；
     - 空土块：柔和 `+` 芽苗提示；
     - 成长中：显示当前阶段作物图标（`stageIcons[stage]`）+ 迷你进度条；
     - **成熟可采摘（`isRipe === true`）**：带暖金闪烁光晕与上下轻弹的果实图标，**孩子在主场景直接一点就能秒收**（调用 `harvestPlot` + `playCoin()` + 语音播报“大丰收啦！”）！
2. `GardenDrawer.tsx`：
   - 使用 `DrawerShell`（双栏横屏，4:3 老 iPad 宽敞操作）：
   - **左侧 3×3 大号木框菜地互动盘**：
     - 上方显眼工具栏：选中操作模式或快捷提示当前剩余 `💧 水滴数` 与已选种子；
     - 点击未解锁地块 → 弹出大按钮 `HoldConfirmButton` 长按金币扩地（`unlockGardenPlot`）；
     - 点击已解锁空地 → 若已有选中的种子直接调用 `plantSeed`，否则弹出大图标种子快速选择条；
     - 点击成长中地块 → 展示剩余分钟数与进度条 + 大按钮「💧 浇水加速（-X 分钟）」（调用 `waterPlot` + `playWater()` + 语音播报）；
     - 点击成熟地块 → 超大按钮「🧺 摘果子！」（调用 `harvestPlot` + `playCelebrate()`）；
   - **右侧 2 大功能标签**：
     - `🌱 种子小铺`：展示 5 种作物（草莓/胡萝卜/向日葵/大南瓜/蓝莓），标注成熟时间、买价、卖价、最爱它的小宠物头像、当前库存种子数，提供 `HoldConfirmButton` 长按买 1 颗种子（或快捷买 3 颗）；
     - `🧺 农产品背包`：展示已收获的所有果蔬数量 + 今日农场换币进度条（`getTodayEarnedCoins('farm_sell') / parentSettings.dailyFarmCoinCap`）；每种果蔬提供两个大按钮：
       - `🐾 喂随行宠物`（直接调用 `feedPetWithCrop` 喂当前随行宠物，提示亲密度大涨！）；
       - `🪙 卖给小熊换币`（`HoldConfirmButton` 长按调用 `sellHarvestedCrop`，达今日 40 币上限时温柔语音提示“明天再来卖，先喂小宠物吧！”）。

### 5. `MainStage.tsx` 终章合拢与清理
- 在室外场景挂载 `GardenOverlay`，在室内场景挂载 `RoomGridEditor`；
- 将 `activeDrawer === 'furniture'` 与 `activeDrawer === 'garden'` 替换为 `<FurnitureDrawer />` 与 `<GardenDrawer />`；
- 删除不再使用的占位文件 `src/components/common/ComingSoonDrawer.tsx`。

---

## 验收标准
1. 严禁修改 `src/types/game.ts`、`src/db/database.ts`、`src/data/assetManifest.ts`、`src/store/useGameStore.ts`、`src/utils/roomCollision.ts`、`src/utils/gardenLogic.ts`；
2. 零 `backdrop-blur` / `100dvh` / `:has(` / `crypto.subtle`；
3. 房间内 8×5 网格拖拽吸附流畅、碰撞红绿提示准确、地毯与地面家具可正确叠加不报错、集齐 3 件触发套装金币奖励弹窗；
4. 农场 9 块地开垦→买种→播种→浇水→成熟→收获→喂宠/卖币（含每日 40 币上限）全链路无报错；
5. 运行 `npx tsc --noEmit` 与 `npm run build` 0 报错通过，产出含老 iPad `legacy` 的完整 `dist/`！
