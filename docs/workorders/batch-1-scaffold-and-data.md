# Batch 1 工单：项目脚手架 + 全部静态配置库 + 基础工具 + 防误触组件

> **推荐执行模型**：WorkBuddy（`hyflash` 或 `deepseek 4.1 flash -1214`）
> **工作目录**：`d:\antigravity\kids-checkin-game`
> **执行前必读**：
> - `docs/ARCHITECTURE.md`
> - `src/types/game.ts`（**严禁修改**）
> - `src/db/database.ts`（**严禁修改**）
> - `src/data/assetManifest.ts`（**严禁修改**）

---

## 任务目标
在不改动上述 3 个契约文件的前提下，完成项目初始化、老 iPad 兼容打包配置、6 份全量静态数据配置库、4 个核心工具库以及防误触长按按钮组件，最终确保 `npm run build` 0 报错通过，且开发服务器可在浏览器中打开基础欢迎/底图预览页。

---

## 详细交付清单（请逐项落盘）

### 1. 项目脚手架与老 iPad 兼容配置
- 先检查本机 Node.js 版本（若 PATH 未找到，检查 `C:\Program Files\nodejs` 等常见路径并提示）。
- 创建 `package.json` 并安装以下依赖：
  - `dependencies`: `react`, `react-dom`, `zustand`, `dexie`, `framer-motion`, `lucide-react`
  - `devDependencies`: `typescript`, `vite`, `@vitejs/plugin-react`, `@vitejs/plugin-legacy`, `terser`, `tailwindcss`, `postcss`, `autoprefixer`, `@types/react`, `@types/react-dom`
- 创建 `vite.config.ts`：
  - 启用 `@vitejs/plugin-react` 与 `@vitejs/plugin-legacy({ targets: ['ios >= 12', 'safari >= 12', 'defaults'] })`，确保老 iPad Safari 也能流畅运行；
  - `server: { host: true, port: 5173 }`（方便局域网用老 iPad 直接访问预览）。
- 创建 `tsconfig.json`、`tailwind.config.js`、`postcss.config.js`、`index.html`、`src/index.css`、`public/manifest.webmanifest`：
  - `index.html` 加入 iPad/iOS 全屏主屏幕元标签（`apple-mobile-web-app-capable`, `viewport` 禁止双指误缩放 `maximum-scale=1.0, user-scalable=no`）；
  - `src/index.css` 加入全局禁止长按选中文本与 iOS 点击灰框（`user-select: none; -webkit-tap-highlight-color: transparent; touch-action: manipulation;`）；
  - 字体全部使用系统圆润字体栈（`PingFang SC`, `Hiragino Sans GB`, `Microsoft YaHei`, `sans-serif`），**严禁外链 Google Fonts**。

### 2. 六份静态数据配置库（严格符合 `src/types/game.ts` 类型）
1. `src/data/taskTemplates.ts`：
   - 导出 `DEFAULT_TASKS: TaskItem[]` 与 `STREAK_MILESTONES: StreakMilestoneDef[]`（3天+15币、7天+40币+1免断签卡、14天+80币、30天+150币）；
   - 覆盖 6 大分类（`literacy`, `math`, `english`, `sports`, `logic`, `habit`），每个分类至少 **5 条**适合 4~6 岁小女孩的任务模板（共 ≥ 30 条），默认启用约 8~10 条日常高频任务，其余 `enabled: false` 供家长在模板库一键开启；
   - 每条任务必须包含温柔生动的儿童 `voiceText`（例如：“宝贝，今天认识 5 个新字宝宝，完成后就能得到 10 枚金币哦！”）。
2. `src/data/rewardTemplates.ts`：
   - 导出 `DEFAULT_REAL_REWARDS: RealRewardItem[]`；
   - 必须包含以下默认现实奖励（家长后续可自由增删改）：
     - `共读绘本`（15 币，不限次，📖）
     - `看英文动画片10分钟`（20 币，每日限 1 次，📺）
     - `自由看喜欢的动画片20分钟`（40 币，每日限 1 次，🎬）
     - `买一个喜欢的小零食`（50 币，每周限 2 次，🍓）
     - `周末去公园玩一次`（120 币，每周限 1 次，🎡）
     - `选一件小贴纸或小发卡`（80 币，每周限 1 次，🎀）
3. `src/data/catalogAvatar.ts`：
   - 导出 `AVATAR_CATALOG: AvatarItem[]` 与 `DEFAULT_EQUIPPED_AVATAR: EquippedAvatar`；
   - 面向 4~6 岁小女孩，覆盖全部 7 个槽位（`hair`, `top`, `dress`, `bottom`, `shoes`, `headwear`, `accessory`），总计 ≥ 28 件单品，定价遵循经济梯度（默认免费基础套 + 30~60 币单品 + 100~180 币精致公主裙/套装件）。
4. `src/data/catalogPets.ts`：
   - 导出 `PET_SPECIES: PetSpeciesDef[]`（4 种：`orange_cat` 免费初始伙伴、`baby_dino` 260 币、`white_bunny` 320 币、`corgi_pup` 380 币）；
   - 导出 `PET_SKINS: PetSkinItem[]`（≥ 10 款可爱宠物皮肤/配饰，40~120 币）；
   - 导出 `PET_CARE_SHOP`（宠物小饼干 10 币、泡泡沐浴露 8 币）。
5. `src/data/catalogFurniture.ts`：
   - 导出 `FURNITURE_CATALOG: FurnitureItem[]` 与 `FURNITURE_SETS: FurnitureSetDef[]`；
   - 3 套主题（`sunlit_wood` 暖阳木屋、`strawberry_sweet` 草莓甜心、`starry_tale` 童话星空），每套 6 件（共 18 件），覆盖 `rug`、`floor`、`wall_back` 三层，合理标注 `gridW` 与 `gridH`（如床 `2x2`、地毯 `3x2`、圆桌 `2x2`、绿植 `1x1`、挂钟 `1x1`）。
6. `src/data/catalogCrops.ts`：
   - 导出 `CROP_CATALOG: CropDef[]`（`strawberry`, `carrot`, `sunflower`, `pumpkin`, `blueberry` 5 种作物，成熟时长 15~60 分钟不等，种子价 5~18 币，售卖价 12~38 币）与 `DEFAULT_GARDEN_PLOTS: GardenPlotState[]`（前 4 块默认解锁，后 5 块按 60/100/150/220/300 币递增解锁）。

### 3. 四个核心基础工具库
1. `src/utils/date.ts`：
   - `getLogicalDateString(dayResetHour = 4, now = new Date()): LocalDateString`（凌晨 4 点前算前一天）；
   - `getDayOfWeek(dateStr: LocalDateString): number`（判断工作日/周末）；
   - `getPreviousDateString(dateStr: LocalDateString): LocalDateString`；
   - `getWeekStartDateString(dateStr: LocalDateString): LocalDateString`（周一为一周起点，供每周现实奖励次数上限校验）。
2. `src/utils/crypto.ts`：
   - **老 iPad 局域网 HTTP 兼容红线**：严禁依赖 `window.crypto.subtle`（非 HTTPS 局域网 IP 下不可用）！请使用纯 JS 实现轻量加盐哈希函数 `hashPin(pin: string): string` 与 `verifyPin(pin: string, hash: string): boolean`。
3. `src/utils/speech.ts`：
   - 封装中文语音播报 `speak(text: string, options?: { enabled?: boolean; rate?: number })`、`stopSpeaking()`、`unlockSpeechOnIOS()`；
   - 优先选取 `zh-CN` 中文女声，自动打断上一句防重叠队列，不报错兜底（无 SpeechSynthesis 环境静默跳过）。
4. `src/utils/sound.ts`：
   - 纯 Web Audio API 合成轻快儿童音效（零外部音频文件）：`playClick()`, `playCoin()`, `playCelebrate()`, `playWater()`, `playPetHappy()`, `playErrorSoft()`，内置 iOS `AudioContext.resume()` 解锁与静音开关判断。

### 4. 防误触长按确认组件 + 冒烟入口
- `src/components/common/HoldConfirmButton.tsx`：
  - 支持长按 `durationMs`（默认 `800ms`）沿按钮边缘或圆形进度条填满后触发 `onConfirm()`；
  - 同时兼容 `onPointerDown/Up/Cancel/Leave` 与触摸防拖拽误触发；
  - 短点（未满 0.8s 松手）时可触发 `onShortTap?.()`（用于播报语音提示“长按一下就能确认哦！”）。
- `src/App.tsx` & `src/main.tsx`：
  - 先渲染一个简洁的 **4:3 老 iPad 主舞台预览壳**，加载 `/assets/scenes/exterior-manor.webp` 与 `/assets/scenes/interior-room.webp` 切换按钮 + 一个 `HoldConfirmButton` 测试按钮（点击可测语音与音效），用于验证图片路径、字体、样式与构建完全正常。

---

## 验收标准（WorkBuddy 完成前必须自检）
1. 运行 `npx tsc --noEmit` 必须 **0 error**；
2. 运行 `npm run build` 必须 **成功产出 `dist/`**（含 legacy 兼容包）；
3. 不得修改 `src/types/game.ts`、`src/db/database.ts`、`src/data/assetManifest.ts`；
4. 完成后汇报：新建文件清单、已安装依赖版本以及 `tsc` / `build` 输出结果。
