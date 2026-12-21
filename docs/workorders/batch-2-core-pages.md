# Batch 2 工单：Phase 1 核心可玩闭环 UI（主舞台 + 任务打卡 + 现实兑奖屋 + 家长端全功能）

> **推荐执行模型**：WorkBuddy（`deepseek 4.1 flash 1214`）
> **工作目录**：`d:\antigravity\kids-checkin-game`
> **执行前必读（严禁修改以下 5 个已锁定契约/核心文件）**：
> - `docs/ARCHITECTURE.md`（务必遵守 **iPad Air 2 · iPadOS 15.8.5 红线**：禁用 `backdrop-blur`、`100dvh`、`:has()`、`crypto.subtle`，粒子 ≤ 30 个！）
> - `src/types/game.ts`
> - `src/db/database.ts`
> - `src/data/assetManifest.ts`
> - `src/store/useGameStore.ts`（**全部 9 大模块业务与经济逻辑已写好，UI 只管读取状态与调用 actions，严禁绕过 Store 直接写 db 或自行算余额！**）

---

## 任务目标
基于主架构师写好的 `useGameStore`，完成 **Phase 1 最小可玩闭环的全部界面**，让家长和 4~6 岁小女孩已经可以直接在老 iPad / 浏览器里完整跑通：
**「切换室外大庄园/室内空房 → 语音听读任务打卡 → 家长长按 2 秒输 PIN 审核发币 → 退出家长端触发满屏礼花金币庆祝 → 孩子在愿望兑奖屋长按换动画片/绘本奖券 → 家长端核销兑现或退券全额返币 → 查看统计看板与一键导出/恢复 JSON & CSV」**。

---

## 详细交付清单

### 1. 主舞台框架（`src/components/stage/`）
1. `TopBar.tsx`：
   - 悬浮于 4:3 主舞台顶部，使用护眼半透明暖奶油底色 `bg-[#FFFDF7]/95`（**禁用 `backdrop-blur`**）；
   - 左侧：场景切换胶囊（`🏡 小院` / `🛋️ 小屋`，调用 `setActiveScene` + 语音播报）；
   - 中/右侧：
     - `🪙 金币罐`（显示 `profile.coins`，小角标显示今日任务已获金币 / 上限，例如 `30/80`）；
     - `⭐ 荣誉星`（`profile.honorStars`，大于 0 时高亮展示）；
     - `🔥 连签火苗`（`profile.streakDays` 天，若有免断签卡显示小盾牌角标）；
     - `💧 水滴`（`profile.waterDrops`）；
     - 音效开关 / 语音开关小圆按钮（同步调用 `updateAudioPreferences`）；
     - **右上角隐藏家长锁**：使用 `HoldConfirmButton`（`durationMs={2000}`，短点轻声提示“这是爸爸妈妈的钥匙，需要长按 2 秒哦！”），图标旁带红点数字徽章显示 `待审任务数 + 待兑现奖券数`。
2. `BottomDock.tsx`：
   - 悬浮于 4:3 主舞台底部，6 个超大圆润卡通图标按钮（老 iPad 下 `>= 72px` 高、宽敞间距）：
     - `📋 任务`（右上角显示今日未完成任务红点数）
     - `👗 换装`
     - `🐾 宠物`
     - `🛋️ 小屋`
     - `🌱 菜地`
     - `🎁 兑奖屋`（右上角显示待兑现奖券数）
   - 点击时播放 `playClick()` 并播报对应温柔中文提示（如“打开每日小任务啦！”），切换 `activeDrawer`（点击已打开的再点一次关闭）。
3. `MainStage.tsx`：
   - 4:3 老 iPad 横屏自适应舞台容器（`width: min(100vw, calc(100vh * 4 / 3))`、`height: min(100vh, calc(100vw * 3 / 4))`）；
   - 根据 `activeScene` 渲染 `/assets/scenes/exterior-manor.webp` 或 `/assets/scenes/interior-room.webp`；
   - 按 `EXTERIOR_ANCHORS.houseDoorHotspot` 与 `INTERIOR_ANCHORS.exitDoorHotspot` 放置可点击的透明门热区（配柔和发光小箭头气泡提示，点击直接进屋/出门！）；
   - 在 `EXTERIOR_ANCHORS.gardenBedZone` 放置透明菜地入口热区，点击打开 `garden` 抽屉；
   - 挂载 `TopBar`、`BottomDock`、对应 `activeDrawer` 浮层抽屉，以及 `CelebrationOverlay`。

### 2. 孩子端任务打卡与庆祝动效（`src/components/tasks/`）
1. `TaskBoardDrawer.tsx`：
   - 暖奶油童话大卡片抽屉，顶部 7 个大图标分类筛选胶囊（全部 / 📖识字 / 🔢算术 / 🔤英语 / 🏃运动 / 🧩逻辑 / 🌟好习惯）；
   - 显示 `getTodayTaskLogs()` 对应的今日任务卡片，每张卡片包含：
     - 超大图标 + 任务名 + 金币徽章（`🪙 +10`）；
     - 🔊 小喇叭按钮（点击朗读 `task.voiceText`）；
     - 四种清晰状态按钮：
       - `todo`：超大绿色按钮「✅ 我做完啦！」（点击调用 `submitTaskDone` + `playClick()` + 语音播报反馈）；
       - `pending_review`：暖橙色柔和脉冲胶囊「⏳ 等爸爸妈妈点赞」；
       - `approved`：金色闪亮徽章「🌟 已完成 +X 币」；
       - `rejected`：温柔粉色提示气泡显示 `parentFeedback` + 绿色按钮「💪 再试一次」。
2. `CelebrationOverlay.tsx`：
   - 监听 `celebrationQueue[0]`，**仅在 `!parentModeOpen` 时自动弹出**（确保家长在家长端批量审核完退出后，孩子一回到主界面就看到惊喜庆祝！）；
   - 展示大宝箱 / `badgeIcon` + 弹跳金币数字 + 最多 **24 个**轻量 Framer Motion 彩带与金币粒子（严守 iPad Air 2 ≤ 30 粒子红线！）；
   - 弹出瞬间触发 `playCelebrate()` + `playCoin()` + `speak(event.voiceText)`；
   - 点击大按钮「🎉 太开心啦！」调用 `shiftCelebration()` 并在队列播完时调用 `markTodayCelebrationsSeen()`。

### 3. 孩子端现实奖励兑奖屋与奖券夹（`src/components/rewards/`）
1. `RealRewardShopDrawer.tsx`：
   - 顶部两大切换按钮：`🎁 愿望商店` / `🎫 我的奖券夹（待兑现数）`；
   - **愿望商店**：展示所有 `enabled === true` 的 `realRewards` 大图标卡片：
     - 显示大图标、标题、所需金币 `🪙 coinsCost`、周期剩余次数提示（如“今天还可换 1 次” / “这周还可换 2 次” / “不限次”）、🔊 语音朗读按钮；
     - 底部放 `HoldConfirmButton`（`durationMs={800}`）长按兑换，调用 `redeemRealReward(reward.id)`：
       - 成功：播放 `playCoin()` + `playCelebrate()` + 语音播报成功消息 + 弹出“小奖券已收进奖券夹”提示；
       - 金币不足或达周期上限：播放 `playErrorSoft()` + 语音播报 `res.message`（温柔鼓励“还差 X 枚金币哦！”）。
   - **我的奖券夹**：
     - 上半区高亮金色虚线电影票样式展示 `status === 'pending_fulfill'` 的待兑现奖券（带大图标、标题、兑换时间、语音朗读“快拿给爸爸妈妈兑现吧！”）；
     - 下半区折叠/弱化展示历史 `fulfilled`（已兑现 ✅）与 `refunded`（已退币 ↩️）记录。

### 4. 家长端 PIN 锁与 5 标签管理后台（`src/components/parent/`）
1. `PinGateModal.tsx`：
   - 若 `parentSettings.pinHash === null`：显示「首次设置家长密码」界面（输入 4 位数字 PIN + 确认 PIN + 设置安全问题与答案，调用 `setupParentPin` 后直接打开家长端）；
   - 若已设置 PIN：显示大号 0~9 宫格数字键盘 + 4 个密码圆点，输满 4 位自动调用 `verifyParentPin`，验证通过后关闭弹窗并 `setParentModeOpen(true)`；
   - 提供「忘记密码？」入口，展示 `parentSettings.securityQuestion`，输入答案与新 4 位 PIN 调用 `resetParentPinWithAnswer` 纯本地找回。
2. `ParentDashboard.tsx`（全屏清爽高对比家长管理台，顶部显眼「← 返回孩子界面」按钮，含 5 个清晰标签页，可拆成子组件保持代码整洁）：
   - **Tab 1 `TaskReviewTab.tsx`（待审与核销 · 默认首屏）**：
     - **待审核任务区**：展示 `getPendingReviewLogs()`，支持「一键全部通过」、单条「✅ 通过发币」、单条「退回并鼓励」（提供 3 个快捷鼓励语按钮如“再认真检查一下哦”或自定义输入）；
     - **待兑现现实奖券区**：展示 `status === 'pending_fulfill'` 的奖券列表，每张支持「✅ 已兑现核销」(`fulfillVoucher`) 与「↩️ 取消并全额退币」(`refundVoucher`)；
     - **快捷临时表扬红包区**：输入金币数（快捷按钮 +5 / +10 / +20）与表扬理由（如“主动帮妈妈收碗”），点击调用 `giveParentBonusCoins`。
   - **Tab 2 `TaskEditorTab.tsx`（任务管理与模板库）**：
     - 按 6 大分类展示全部内置与自定义任务，一键开关 `toggleTaskEnabled`；
     - 支持「+ 新建任务」与点击编辑任务（标题、分类、图标候选网格、温柔语音播报词、难度/金币 5/10/20、周期 daily/weekdays/weekends/once），自定义任务支持删除 `deleteCustomTask`。
   - **Tab 3 `RewardEditorTab.tsx`（现实奖励自定义管理）**：
     - 展示所有现实奖励（共读绘本、英文动画片 10 分钟、自由动画片 20 分钟、小零食等），支持一键上下架开关；
     - 支持「+ 新增奖励」与编辑/删除（标题、图标候选网格、语音播报词、所需金币、频率限制：不限次 / 每日限 N 次 / 每周限 N 次）。
   - **Tab 4 `SettingsTab.tsx`（经济与防通胀设置）**：
     - 修改孩子昵称、每日任务金币上限（默认 80）、每日农场售卖上限（默认 40）、连签每日所需完成数（默认 3）、跨天刷新时间（默认凌晨 4 点）、是否开启轻任务免审直发开关。
   - **Tab 5 `StatsBackupTab.tsx`（统计看板与纯本地备份）**：
     - 近 7 天 / 近 30 天六大任务分类完成次数横向进度条（纯 Tailwind 实现，不引入重型图表库）；
     - 最近 30 条金币收支流水明晰表（日期、来源、变动额、余额、说明）；
     - **一键导出 `.json` 全量备份**（调用 `exportBackupJson()` 触发浏览器下载 `kids-manor-backup-YYYYMMDD.json`）；
     - **一键导入 `.json` 恢复备份**（`<input type="file" accept=".json" />` + 二次确认，调用 `importBackupJson`）；
     - **一键导出 `.csv` 打卡成长记录表**（调用 `buildCheckinCsv()` 下载 Excel 可直接打开的 UTF-8 BOM CSV）。

### 5. `src/App.tsx` 正式接入
- 应用启动时调用 `hydrate()` 并加载完成后渲染 `MainStage`；
- 绑定全局首次 `pointerdown` 解锁 iOS 语音与 Web Audio；
- 暂未开发的 `avatar` / `pets` / `furniture` / `garden` 抽屉先显示风格统一的暖奶油「即将开放」占位卡片（顺带展示当前已解锁数量，确保点击全部 6 个 Dock 图标零报错）。

---

## 验收标准（WorkBuddy 完成前必须自检）
1. 严禁修改 `src/types/game.ts`、`src/db/database.ts`、`src/data/assetManifest.ts`、`src/store/useGameStore.ts`；
2. 全局代码扫描确认 **零** `backdrop-blur`、**零** `100dvh`、**零** `:has(`、**零** `crypto.subtle`；
3. 运行 `npx tsc --noEmit` 必须 **0 error**；
4. 运行 `npm run build` 必须 **成功产出 `dist/`**；
5. 完成后汇报新建组件清单以及 `tsc` / `build` 结果。
