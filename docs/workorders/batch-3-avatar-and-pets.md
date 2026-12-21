# Batch 3 工单：小女孩 7 层分层换装 + 4 只萌宠养成 + 主舞台活态展示

> **推荐执行模型**：**Codex（`gpt6.3`）**（涉及高精度日系软萌微缩立体感分层 SVG 绘制与试穿预览逻辑，用 Codex 出画质最稳；也可以由 WorkBuddy `deepseek 4.1 flash 1214` 协助抽屉壳）
> **工作目录**：`d:\antigravity\kids-checkin-game`
> **执行前必读（严禁修改以下核心文件）**：
> - `docs/ARCHITECTURE.md`（**iPad Air 2 · iPadOS 15.8.5 红线**：零 `backdrop-blur`、零 `100dvh`、零 `:has()`、单屏动效粒子 ≤ 30）
> - `public/assets/reference/style-bible-characters.webp`（**视觉定调参考图**：日系大眼软萌 2 头身小女孩 + 橘猫/小恐龙/白兔/柯基，**柔和微缩立体渐变质感、无粗黑硬描边**）
> - `src/types/game.ts`、`src/db/database.ts`、`src/data/assetManifest.ts`、`src/store/useGameStore.ts`
> - `src/data/catalogAvatar.ts`（全部 35 件小女孩装扮 ID 与槽位定义）
> - `src/data/catalogPets.ts`（4 只萌宠 + 12 款皮肤 + 护理商店定义）

---

## 任务目标
点亮 **模块 3（小女孩 7 层分层换装）** 与 **模块 4（萌宠领养、喂食/洗澡/抚摸、随行展示与皮肤）**，并把当前穿好新衣服的小女孩与随行小宠物正式放进室外大庄园和室内三面墙房间里互动！

---

## 详细交付清单

### 1. 小女孩 7 层分层纸娃娃渲染器（`src/components/avatar/PaperDollRenderer.tsx`）
- **画风与几何对齐红线**：
  - 统一 `viewBox="0 0 280 380"` 固定坐标系，确保换任意发型、连衣裙、上下装、鞋袜、头饰、配饰时**严丝合缝、零错位、零穿模**；
  - 视觉质感对齐 `style-bible-characters.webp`：2 头身可爱日系小女孩、大而晶亮的暖棕眼眸（带双高光 + 温柔自然眨眼 CSS 动画）、粉嫩脸颊、柔美线性/径向立体渐变填充 + 柔和浅棕微边（**禁止生硬粗黑线**），脚底自带柔和椭圆形暖光投影；
  - 严格按 **7 层 Z-Index 顺序** 渲染：
    1. `L0` 后发层（双马尾/麻花辫/长卷发/丸子头/波波头后部，位于身体后方）
    2. `L1` 基础小女孩素体（头部、自然微笑/开心表情、脖子、小手、小腿）
    3. `L2` 鞋袜层（覆盖 `catalogAvatar.ts` 中全部 5 款 `shoes`）
    4. `L3` 下装层（仅当 `equipped.dress === null` 时渲染，覆盖全部 5 款 `bottom`）
    5. `L4` 上衣 / 连衣裙层（若 `equipped.dress` 有值渲染对应 5 款连衣裙，否则渲染对应 5 款 `top`）
    6. `L5` 前发与刘海层（覆盖 5 款 `hair` 的前刘海与鬓角高光）
    7. `L6` 头饰与配饰层（覆盖全部 5 款 `headwear` 与 5 款 `accessory`，例如星星发卡、蝴蝶结、皇冠、贝雷帽、草莓包、魔法棒、精灵小翅膀——注意精灵翅膀可分置在 `L0.5` 背后层效果更佳！）
- **Props 设计**：
  - `equipped: EquippedAvatar`
  - `className?: string`
  - `interactive?: boolean`（主舞台模式下开启轻呼吸动画，点击触发开心招手/弹跳 + 回调）
  - `happyPulse?: boolean`（换新衣服或被点击时触发一次开心跳动）

### 2. 小女孩换装试衣间抽屉（`src/components/avatar/WardrobeDrawer.tsx`）
- 使用 `DrawerShell`（双栏横屏布局，完美契合老 iPad 4:3）：
  - **左侧试衣镜区（约占 38% 宽）**：
    - 暖奶油梦幻试衣镜底框，大尺寸渲染 `PaperDollRenderer`，传入 `previewEquipped`（**支持未解锁单品免费试穿预览！**）；
    - 如果当前试穿中包含**尚未解锁的单品**，下方显著显示该单品名称、金币价格、🔊 语音朗读按钮以及 `HoldConfirmButton`（长按 0.8s 调用 `buyAvatarItem` 解锁并正式穿戴；金币不够时语音温柔提示“还差 X 枚金币哦！”），另提供「恢复已穿穿搭」小按钮；
    - 如果试穿的是已拥有单品，直接实时 `equipAvatarItem` 并播放 `playClick()` + 语音播报 `item.voiceText`！
  - **右侧分类商城区（约占 62% 宽）**：
    - 顶部 7 个大图标槽位标签（`💇‍♀️发型` / `👗连衣裙` / `🧶上衣` / `🩳下装` / `👟鞋袜` / `🎀头饰` / `🪄配饰`）；
    - 大卡片网格展示对应槽位所有单品：显示图标、名称、色块点缀、状态角标（`✨ 穿着` / `✅ 已拥有` / `🔒 🪙价格`）；
    - 对 `headwear` 和 `accessory` 槽位额外提供一个「🚫 摘下」卡片按钮（调用 `unequipAvatarSlot`）。

### 3. 萌宠渲染组件与互动抽屉（`src/components/pets/`）
1. `PetSprite.tsx`：
   - 统一 `viewBox="0 0 200 200"`，采用与 `style-bible-characters.webp` 匹配的**无黑线圆润微缩立体渐变风格**精细绘制 4 只萌宠：
     - `orange_cat`（橘猫团团：暖橘虎斑、大眼粉颊、摇尾）
     - `baby_dino`（小恐龙咕噜：奶绿圆滚滚小恐龙、鹅黄背刺、微笑大嘴）
     - `white_bunny`（白兔雪球：雪白垂耳兔、粉色肉垫与软耳）
     - `corgi_pup`（柯基豆豆：棕白短腿微笑柯基、翘耳吐舌）
   - 若未来用户在 `public/assets/pets/${speciesId}.png` 放了透明 PNG 贴图，支持无缝优先展示或回退本精绘 SVG；
   - 叠加渲染 `equippedSkinId` 对应的全部 12 款宠物皮肤装饰（红铃铛项圈、小领结、草莓帽、彩虹围巾、星星墨镜、巫师帽、酷墨镜、花环、超人披风、花园皇冠、天使光环、精灵翅膀）；
   - 支持状态气泡：饱食度 `< 35` 显示可爱小饼干气泡，清洁度 `< 35` 显示小泡泡提示（温柔撒娇，绝无负面惊吓）；支持 `reaction?: 'idle' | 'happy' | 'eat' | 'bath'` 轻量动效（粒子 ≤ 12 个）。
2. `PetCareDrawer.tsx`：
   - 使用 `DrawerShell`，左侧为**当前选中宠物互动大舞台** + 底部 4 只萌宠切换栏（已领养点击切换查看、未领养显示 `🔒 🪙领养价` 与长按领养按钮 `adoptPet`）；
   - 互动舞台展示：
     - 超大可点击 `PetSprite`（点它抚摸触发 `petTouchInteract` + `playPetHappy()` + 冒小红心 + 语音撒娇）；
     - 3 条圆润直观大图标进度条：`🍖 饱食度`、`🫧 清洁度`、`💖 亲密度 Lv.X`；
     - 显眼切换按钮：`⭐ 设为今日随行伙伴`（调用 `setActiveCompanion`）；
   - 右侧 3 大功能标签：
     - **🍖 喂食与洗澡**：
       - 一键喂小饼干（显示 `inventory.petSnacks` 数量，调用 `feedPetWithSnack`）+ 一键泡泡洗澡（显示 `inventory.soapBubbles`，调用 `bathPet`）；
       - **用农场收获的果蔬喂宠物**：列出背包里数量 > 0 的 `harvestedCrops`，标注最爱果蔬「💖 亲密翻倍」徽章，点击调用 `feedPetWithCrop`；
       - 下方附带快捷护理小铺（买小饼干 10 币 / 泡泡沐浴露 8 币，用 `HoldConfirmButton` 防误买）。
     - **🎀 宠物皮肤衣橱**：展示适用于当前宠物的全部 `PET_SKINS`（`speciesId === 'all' || speciesId === current`），支持试穿/长按购买 (`buyPetSkin`) / 一键穿戴卸下 (`equipPetSkin`)。

### 4. 主舞台活态接入（更新 `src/components/stage/MainStage.tsx`）
- 在室外大庄园（`EXTERIOR_ANCHORS.girlFoot` 与 `EXTERIOR_ANCHORS.petFoot`）和室内三面墙房间（`INTERIOR_ANCHORS.girlFoot` 与 `INTERIOR_ANCHORS.petFoot`）中，正式渲染：
  - 当前穿着 `equippedAvatar` 的 `<PaperDollRenderer interactive />`（点击她开心跳起并语音问候，如“你好呀，小宝贝！今天要一起完成小任务吗？”）；
  - 当前随行宠物 `<PetSprite />`（点击抚摸触发 `petTouchInteract` + `playPetHappy()` + 语音互动）；
- 将 `MainStage.tsx` 中的 `activeDrawer === 'avatar'` 与 `activeDrawer === 'pets'` 从 `ComingSoonDrawer` 切换为 `<WardrobeDrawer />` 与 `<PetCareDrawer />`！

---

## 验收标准
1. 严禁修改 `src/types/game.ts`、`src/db/database.ts`、`src/data/assetManifest.ts`、`src/store/useGameStore.ts`；
2. 零 `backdrop-blur` / `100dvh` / `:has(` / `crypto.subtle`；
3. 小女孩 35 件装扮全部有独立清晰的视觉呈现（不得用文字或简单方框敷衍），穿连衣裙时自动隐藏上下装、切回上下装正常显示；
4. `npx tsc --noEmit` 与 `npm run build` 0 报错通过。
