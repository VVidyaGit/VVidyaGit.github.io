# 暖阳童话庄园 — 工程架构与多模型协作规范

> 本文件供 **WorkBuddy（hyflash / deepseek 4.1 flash）** 与 **Codex（gpt6.3）** 在执行工单前必读。

## 1. 铁律（所有协作者必须严格遵守）
1. **契约不可破坏**：`src/types/game.ts`、`src/db/database.ts`、`src/data/assetManifest.ts` 是主架构师锁定的核心契约，**严禁删除或重命名其中已定义的字段与类型**。
2. **100% 纯本地，零网络依赖**：严禁引入任何云端 SDK、统计埋点、外部 Google Fonts CDN 链接或远程图片 URL。全部静态资源必须放在本地 `public/assets/` 下。
3. **老 iPad 横屏（iPad Air 2 · iPadOS 15.8.5 · 4:3）硬件专项红线**：
   - 目标实机为 **iPad Air 2（A8X 芯片 / 2GB RAM / Safari 15.6 / 4:3 9.7 寸屏）**，原生支持 WebP、IndexedDB、CSS Grid、`aspect-ratio`、Web Audio、Web Speech。
   - **严禁使用 Safari 16+ 专属特性**：禁用 CSS `100dvh`（请用 `100vh` + `fixed inset-0`）、禁用 `:has()` 选择器、禁用 `crypto.subtle`（局域网 HTTP 不可用）。
   - **2GB 内存与 A8X 流畅度红线**：**严禁大面积使用 `backdrop-blur`（毛玻璃）**（A8X 掉帧且易爆内存），弹窗/抽屉统一改用半透明暖奶油底色（如 `bg-[#FFFDF7]/95`）；庆祝撒花粒子控制在 **≤ 30 个**；严禁引入 Three.js/WebGL。
   - 主舞台采用 `aspect-[4/3]` 居中自适应满屏容器，儿童端所有可点击按钮热区 `>= 64px`（关键主按钮 `>= 72px`），间距 `>= 12px`。
4. **4~6 岁无文字也能走通**：
   - 每个儿童端操作卡片与导航按钮必须有高辨识度大图标 + 对应中文语音播报触发（调用 `src/utils/speech.ts`）。
   - 涉及金币消费、现实奖励兑换、清空房间等操作，必须使用防误触组件 `HoldConfirmButton`（长按 0.8s 环形进度确认）。
5. **温柔儿童心理保护**：
   - 宠物状态（饱食/清洁）永不死亡、不离家出走，最低仅撒娇提示。
   - 达到每日任务金币上限（默认 80 币）后，孩子继续完成任务仍获得 `honorStars`（小红花/荣誉星星）和语音表扬，绝不报错扫兴。

## 2. 标准目录结构
```text
kids-checkin-game/
├── public/
│   ├── assets/
│   │   ├── scenes/
│   │   │   ├── exterior-manor.webp      # 已就位：室外大庄园空景底图
│   │   │   └── interior-room.webp       # 已就位：三面墙大别墅空房底图
│   │   ├── reference/
│   │   │   └── style-bible-characters.webp # 已就位：日系微缩3D女娃与4宠定调参考
│   │   ├── avatar/                      # 后续可选：透明分层 PNG 覆盖
│   │   ├── pets/                        # 后续可选：4只萌宠透明 PNG
│   │   ├── furniture/                   # 后续可选：家具透明 PNG
│   │   └── crops/                       # 后续可选：作物贴图
│   └── manifest.webmanifest             # PWA 离线配置（iPad 添加到主屏幕）
├── src/
│   ├── types/game.ts                    # [已锁定] 9 大模块核心类型
│   ├── db/database.ts                   # [已锁定] Dexie IndexedDB 与备份导出导入
│   ├── data/
│   │   ├── assetManifest.ts             # [已锁定] 场景路径与 4:3 热区锚点
│   │   ├── taskTemplates.ts             # [Batch 1] 6 大类 30+ 任务模板
│   │   ├── rewardTemplates.ts           # [Batch 1] 默认现实奖励模板（绘本/动画片/零食）
│   │   ├── catalogAvatar.ts             # [Batch 1] 小女孩分层换装目录
│   │   ├── catalogPets.ts               # [Batch 1] 4 萌宠 + 皮肤目录
│   │   ├── catalogFurniture.ts          # [Batch 1] 3 套装 18+ 家具目录
│   │   └── catalogCrops.ts              # [Batch 1] 5 作物与成长参数目录
│   ├── utils/
│   │   ├── date.ts                      # 逻辑自然日（按 dayResetHour 跨天）与周范围计算
│   │   ├── crypto.ts                    # 纯本地 PIN 简单安全哈希（兼容非 HTTPS 老 Safari）
│   │   ├── speech.ts                    # 中文 Web Speech API 封装（含 iOS 首次触摸激活）
│   │   └── sound.ts                     # Web Audio API 轻量音效（叮当/撒花/水滴/抚摸）
│   ├── store/
│   │   └── useGameStore.ts              # [主架构师/Phase 1 审定] 全量 Zustand 状态机
│   ├── components/
│   │   ├── common/                      # HoldConfirmButton, SpeechBadge, CoinCounter 等
│   │   ├── stage/                       # MainStage, TopBar, BottomDock, ExteriorScene, InteriorScene
│   │   ├── avatar/                      # PaperDollRenderer, WardrobeDrawer
│   │   ├── pets/                        # PetCompanion, PetCareDrawer
│   │   ├── home/                        # RoomGridEditor, FurnitureDrawer
│   │   ├── garden/                      # GardenBoard, GardenDrawer
│   │   ├── tasks/                       # TaskBoardDrawer, CelebrationOverlay
│   │   ├── rewards/                     # RealRewardShopDrawer, VoucherWallet
│   │   └── parent/                      # PinGateModal, ParentDashboard, TaskReviewTab, VoucherFulfillTab, TaskEditorTab, RewardEditorTab, StatsBackupTab
│   ├── App.tsx
│   └── main.tsx
└── docs/workorders/                     # 分批投喂给 WorkBuddy / Codex 的原子工单
```
