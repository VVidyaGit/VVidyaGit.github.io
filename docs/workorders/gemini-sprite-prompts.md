# 美术贴图按需扩展提示词（Gemini 透明感素材清单）

> 说明：程序在 MVP 阶段会自动具备精美的分层矢量/图标渲染，**零贴图也能直接完整游玩**；如果你想把 **4 只萌宠、代表性主题家具、农作物** 全部升级成与这两张满级木屋底图 100% 同款的「无黑线微缩 3D 透明 PNG 贴图」，后续可以随时按下面模板在 Gemini 里出图（白底生成后抠图放入 `public/assets/` 对应目录，代码无缝热替换！）。

## 1. 4 只萌宠独立单图（放入 `public/assets/pets/`）
将 `public/assets/reference/style-bible-characters.webp` 作为参考图上传到 Gemini，分别生成纯白背景单图（方便一键抠透明底）：
- `orange_cat.png` / `baby_dino.png` / `white_bunny.png` / `corgi_pup.png`

```text
Extract ONLY the adorable [orange tabby kitten with red bell collar / plump pastel-green baby dinosaur / fluffy white floppy-eared bunny with pink bow / smiling corgi puppy] from the reference image in the exact same smooth matte 3D miniature blind-box figurine rendering style (no black outlines, warm soft lighting, full body front-facing sitting pose). Isolate the single pet centered on a pure solid flat #FFFFFF white background with no floor, no wood texture, no cast shadow on background, no text, no other objects.
```

## 2. 暖阳木屋 & 草莓甜心家具单品（放入 `public/assets/furniture/`）
附上 `public/assets/scenes/interior-room.webp` 作为材质参考图：

```text
A single isolated cute miniature 3D fairy-tale [wooden princess bed with strawberry-pink quilt / round cream woven rug / round honey-wood tea table with two tiny stools / cozy wooden bookshelf with colorful books / potted leafy green plant / wooden cuckoo wall clock] rendered in the exact same smooth matte warm sunlit 3D dollhouse style as the reference wooden room (ZERO dark outlines, rounded cozy wood texture, ~35-degree elevated front view matching the room perspective). Centered on a pure solid flat #FFFFFF white background with no room floor, no text, no extra props.
```
