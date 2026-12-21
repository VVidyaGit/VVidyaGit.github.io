# Batch 5 工单：真 Three.js 3D 开心农场（复用 `farm_lod.glb`）+ 3D 三面墙 DIY 盒屋 + 3D 自由漫游

> **推荐执行模型**：**Codex（`gpt6.3`）**
> **工作目录**：`d:\antigravity\kids-checkin-game`
> **架构定位**：主架构师已把原版 3D 资产（`farm_lod.glb`、`brothers_lod.glb`、`workshop_lod.glb`、`farm_bgm.wav`）导进 `public/assets/` 并测清全部精确节点名与坐标，且安装好了 `three` 和 `@types/three`。本工单由 Codex 负责**把主舞台从静态贴片彻底升级为真正的 Three.js 3D 交互世界**，同时 **100% 保留已完工的全部 9 大打卡系统 UI 与本地 IndexedDB 存档**！
>
> **严禁修改以下核心契约与业务模块**：
> - `src/types/game.ts`、`src/db/database.ts`、`src/store/useGameStore.ts`
> - `src/utils/roomCollision.ts`、`src/utils/gardenLogic.ts`、`src/utils/speech.ts`
> - `src/components/tasks/*`、`src/components/rewards/*`、`src/components/parent/*`、`src/components/avatar/WardrobeDrawer.tsx`、`src/components/pets/PetCareDrawer.tsx`、`src/components/garden/GardenDrawer.tsx`、`src/components/home/FurnitureDrawer.tsx`
> - 严守 **iPad Air 2 (iPadOS 15.8.5)** 红线：零 `backdrop-blur`、零 `100dvh`、零 `:has()`、WebGL `pixelRatio <= 1.5`、及时 `dispose` 避免 2GB 内存泄漏。

---

## 一、已入库的原版 3D 美术与音频资产清单（实测坐标）

| 路径 | 大小 | 说明与精确节点坐标 |
| :--- | :---: | :--- |
| `/assets/models/farm_lod.glb` | 17.5 MB | 原版 3D《开心农场》主世界（含二层木屋、彩木拱桥、风车塔、水车、麦穗、云朵羊、小黑猫小满、菜地、远山、积云）。<br>**加载后必须隐藏的 3 个旧角色节点名（`obj.visible = false`）**：<br>• `阿七 · R7`<br>• `摩尔旅人 · 青芽`<br>• `中级拉姆`<br>**实时动画节点名**：<br>• `棉布风帆`（位于 `[6.68, 4.35, -12.11]`，每帧旋转风车扇叶）<br>• `溪流水轮`（位于 `[4.05, 1.28, -1.90]`，每帧旋转水车）<br>• `晴空积云`（轻柔漂移）<br>**实测坐标基准**：<br>• 地面高度 `y = 0`<br>• 主角出生点（原摩尔起点）：`(-1.96, 0, 6.95)`<br>• 随行宠物出生点：`(-2.79, 0, 6.66)`<br>• 门前石板路与桥头可走区参考：`x ∈ [-10, 12]`、`z ∈ [1.2, 10.5]`（`门前与桥头 · 磨圆的砂岩碎砖` 与 `溪桥 · 石拱与木板`）<br>• 房屋大门位置：约 `(-2.0, 1.2, 2.2)`（点击木屋门或走近提示进入室内小屋）<br>• 菜地区域：`播种畦、南瓜藤和稻草垛` 前景左下方（约 `x ∈ [-10.5, -4.5], z ∈ [4.2, 9.2]`） |
| `/assets/models/workshop_lod.glb` | 1.38 MB | 原版二楼发明屋（可选作为彩蛋参观屋；如加载需隐藏 `阿七 · R7` 与 `大卫`） |
| `/assets/audio/farm_bgm.wav` | 7.8 MB | 原版治愈农场背景配乐（需随顶部音效开关控制，默认低音量 `0.22`，首次用户触摸解锁播放，不盖过中文语音播报） |

---

## 二、核心交付清单（升级 `src/scene3d/` 并接入 `MainStage.tsx`）

### 1. 精修 3D 角色与萌宠模型（完善 `src/scene3d/buildCharacters3D.ts`）
- 主架构师已写好初版 `src/scene3d/buildCharacters3D.ts`，请进一步提升其精致度，确保：
  - **可爱 3D 日系小女孩**（彻底避开摩尔红鼻子造型）：高光水灵大眼 + 柔和粉颊 + 对应 15 套 `equippedAvatar.dress` 的精细色彩/裙摆/帽子（贝雷帽、小兔耳连体帽、圣诞帽、小厨师帽、水手帽、皇冠、汉服双髻、冰雪蓝纱裙等）+ 5 款头饰 + 5 款配饰（3D 精灵翅膀、星星魔法棒、小气球、草莓包）；
  - **4 只圆润可爱 3D 萌宠**（橘猫团团、小恐龙咕噜、白兔雪球、柯基豆豆）+ 皮肤挂件（铃铛、魔法帽、花环、披风、天使光环、小翅膀）；
  - 当 Store 中 `equippedAvatar`、`pets`（随行宠物或皮肤）变化时，**无缝热更新 3D 舞台中的人物与宠物模型**，并保持当前位置不重置！

### 2. 3D 室外《开心农场》加载器与菜地联动（新建 `src/scene3d/loadExteriorFarm.ts`）
- 使用 `GLTFLoader`（`three/examples/jsm/loaders/GLTFLoader.js`）加载 `/assets/models/farm_lod.glb`；
- 遍历场景：
  1. 隐藏 `阿七 · R7`、`摩尔旅人 · 青芽`、`中级拉姆`（匹配 `obj.name` 包含关键词即可，防止子节点遗漏）；
  2. 记录 `棉布风帆`、`溪流水轮`、`晴空积云` 节点，在渲染循环中丝滑转动/漂移；
  3. 给所有建筑/地面 Mesh 开启合理的 `castShadow / receiveShadow`（注意不要给整个天空球开阴影），收集可行走地面/石板路/桥面 Mesh 供射线拾取（Raycaster）；
- **3D 互动 3×3 菜地同步**：
  - 在农场左下角菜地位置精准放置一个与 `useGameStore.gardenPlots` 实时同步的 **3×3 立体农作物阵列**（未解锁显示金色小锁牌，播种/发芽/开花/成熟显示立体 3D 草莓/胡萝卜/向日葵/南瓜/蓝莓，成熟果实带旋转发光金环）；
  - 点击任意 3D 菜地地块：若已成熟直接调用 `harvestPlot` + 播放 `playCelebrate()` + 语音表扬；否则打开 `GardenDrawer` 并选中对应地块！
- **木屋大门 3D 交互**：
  - 点击房屋正门区域（或在门口悬浮柔和 3D 发光入口标识）无缝切换到室内 3D 小屋 (`setActiveScene('interior_room')`)。

### 3. 3D 室内《三面墙 DIY 盒屋》精修与 3D 拖拽家具（升级 `src/scene3d/buildInteriorRoom.ts`）
- 主架构师已搭好 `src/scene3d/buildInteriorRoom.ts`（宽敞 U 型三面墙木屋 + 石阶拱门 + 复式木梯阁楼 + 右墙大窗斜射阳光 + 8×5 网格 + 18 件 3D 家具初版），请打磨质感与交互：
  - 提升木屋光影与 18 件 3D 家具细节（柔光环境反射、柔和投影、精致枕头/被子/书本/绿植/星空灯发光效果），让室内画质与室外 `farm_lod.glb` 处于同一水准；
  - 实时同步 `useGameStore.roomLayout`（购买摆放、移动、翻转、收回仓库立即在 3D 房间内生效）；
  - 支持 **3D 房间内直接点选与拖拽家具**（编辑态或打开 `FurnitureDrawer` 时显示 3D 地板网格线，拖动手势通过射线投射到 `y = 0` 地板平面，调用 `worldToGrid` + `hasGridCollision` 实时显示绿色/红色 3D 占地光块，松手调用 `movePlacedFurniture`；选中家具在屏幕上方浮出大号快捷条：`🔄 翻转` / `📦 收回仓库` / `✅ 完成摆设`）；
  - 集齐套装里程碑时，在 3D 房间内点亮柔和星尘/暖阳漂浮微光特效（轻量粒子 ≤ 24 个）；
  - 点击左墙石阶拱门返回室外 3D 开心农场！

### 4. 核心 3D 交互视口组件（新建 `src/scene3d/Manor3DCanvas.tsx`）
- 创建全屏自适应的 WebGL 3D 画布（兼容老 iPad Air 2 4:3 横屏与电脑宽屏，**铺满整个视口，彻底告别“贴片相框感”！**）：
  - `renderer.toneMapping = THREE.ACESFilmicToneMapping`、`toneMappingExposure = 1.08`、`outputColorSpace = THREE.SRGBColorSpace`；
  - `pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5)`，阴影贴图 `1024×1024`（`PCFSoftShadowMap`），保障老 iPad Air 2 稳定流畅；
  - **流畅 3D 操控（复刻原版手感并适配老 iPad 触屏）**：
    1. **轻点地面（位移 < 8px 视为点击）**：Raycaster 命中地面/桥面/木地板 → 生成 3D 金色扩散光圈 → 小女孩平滑转向并迈腿走过去，随行 3D 萌宠在身后约 1.3 米处屁颠屁颠小跑跟随；
    2. **单指/鼠标左键拖动**：平滑环顾旋转 3D 轨道镜头（限制俯仰角防穿地下）；
    3. **滚轮 / 双指捏合**：丝滑拉近/拉远镜头距离；
    4. **桌面键盘**：`W A S D` / 方向键自由行走，`空格` 开心跳跃；
    5. **点 3D 宠物 / 点 3D 小女孩**：触发跳跃开心动画 + `petTouchInteract` / 温柔语音问候；
  - **视角模式 & 晨昏时光切换**（暴露回调给 `TopBar` 或右上悬浮轻胶囊）：
    - `☀️ 晨光 / 🌇 日暮`：动态切换天空背景渐变、平行太阳光颜色与角度、窗灯与灯笼自发光强度；
    - `🎥 视角`：一键循环切换「自由跟随镜头 / 庄园全景镜头」；
  - **优雅的加载进度罩**：加载 `farm_lod.glb` 时显示暖奶油童话进度条（“正在打开暖阳庄园的小木门… 68%”），模型缓存到内存中，**后续室外↔室内反复切换 0 秒瞬切，不重复下载解析**！
  - **卸载安全清理**：组件卸载时完整释放 renderer、geometries、materials、textures，防内存泄漏。

### 5. 接入 `MainStage.tsx` 与 BGM 联动
- 更新 `src/components/stage/MainStage.tsx`：
  - 用 `<Manor3DCanvas />` 替换原先的静态 `<img src={sceneImage} />`、2D `<PaperDollRenderer />`、`GardenOverlay` 和 `RoomGridEditor` 贴片层（保留 `WardrobeDrawer`、`PetCareDrawer`、`FurnitureDrawer`、`GardenDrawer`、`TaskBoardDrawer`、`RealRewardShopDrawer`、`CelebrationOverlay`、`PinGateModal`、`ParentDashboard` 全部 9 大业务抽屉与弹窗原样工作！）；
  - 顶部保留清晰悬浮的 `TopBar`（新增小巧的 `☀️/🌇 时光` 与 `🎥 视角` 按钮）+ 底部悬浮 `BottomDock`（6 大图标）；
  - 新增 `src/utils/bgm.ts`：管理 `/assets/audio/farm_bgm.wav` 循环播放，跟随 `profile.soundEnabled` 静音/恢复，首次用户点击自动解锁（音量柔和约 `0.2`），绝不阻塞页面加载。

---

## 三、验收标准（Codex 完成前必须自检）
1. 运行 `npx tsc --noEmit` 与 `npm run build` **0 报错通过**；
2. 室外场景真实加载 `/assets/models/farm_lod.glb`，画面中**看不到**红鼻子摩尔、拉姆和阿七，看到的是**可爱的 3D 日系小女孩 + 3D 随行萌宠**，风车与水车持续转动；
3. 支持**拖动旋转 3D 镜头 + 滚轮/双指缩放 + 点地面 3D 自由行走 + WASD 移动 + 晨光/日暮光影切换**；
4. 点击木屋门或顶部「🛋️ 小屋」进入 **3D 三面墙盒屋**，能看到 3D 家具且支持在 3D 地板上拖拽移动、红绿碰撞检测、翻转、收回仓库；
5. 点击 3D 菜地、3D 宠物、顶部/底部全部 6 大功能抽屉与家长端 2 秒 PIN 锁均正常工作，无控制台红错，零 `backdrop-blur` / `100dvh` / `:has(` 违规。
