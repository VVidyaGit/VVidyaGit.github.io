// Run from the project root. The Python recorder consumes this JSON on stdout.
import ts from 'typescript';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
const load = (name) => server.ssrLoadModule('/src/' + name + '.ts');
const { voiceKey } = await load('utils/voiceText');
const { FURNITURE_SETS } = await load('data/catalogFurniture');
const lines = new Map();
const easyScenes = [];
function record(text, reading = text) {
  const key = voiceKey(text);
  if (!key) return;
  const spoken = reading.trim().replace(/duang duang/g, '当当').replace(/3D/g, '立体');
  if (lines.has(key) && lines.get(key) !== spoken) throw Error('Conflicting readings: ' + text);
  lines.set(key, spoken);
}

// Follow literal branches, including forwarded speak / say / tell results.
// Exclude parent-only status and backup messages (never read aloud).
function literal(n) {
  if (!n) return;
  if (ts.isStringLiteralLike(n)) record(n.text);
  if (ts.isConditionalExpression(n)) {
    literal(n.whenTrue);
    literal(n.whenFalse);
  }
  if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.BarBarToken) literal(n.right);
}
const argumentsByCall = new Map([['speak',0], ['say',0], ['tell',0], ['perform',2], ['stop',1]]);
for (const file of readdirSync('src', { recursive: true }).filter(f => /\.tsx?$/.test(f))) {
  const sf = ts.createSourceFile(file, readFileSync('src/' + file, 'utf8'), ts.ScriptTarget.Latest, true);
  function visit(n, action = '') {
    if (ts.isCallExpression(n)) {
      const i = argumentsByCall.get(n.expression.getText());
      if (i !== undefined) literal(n.arguments[i]);
    }
    if (ts.isVariableDeclaration(n) && n.name.getText() === 'EASY_SCENES') {
      for (const o of n.initializer.elements) {
        easyScenes.push(Object.fromEntries(o.properties.map(p => [p.name.getText(), p.initializer.text])));
      }
    }
    if (ts.isPropertyAssignment(n)) {
      const name = n.name.getText();
      if (ts.isArrowFunction(n.initializer)) action = name;
      if (['voiceText','cookVoice','doneVoice','speakText','tip'].includes(name)) literal(n.initializer);
      if (name === 'message' && file.endsWith('useGameStore.ts') &&
          /^(submitTaskDone|redeemRealReward|buy|equip|adopt|feed|bath|petTouch|place|move|rotate|remove|cook|serve|saveEasel|selectEasel|unlockGarden|plant|water|harvest|sell)/.test(action)) {
        literal(n.initializer);
      }
    }
    if (ts.isVariableDeclaration(n) && n.name.getText() === 'STIR_PHRASES') n.initializer.elements.forEach(literal);
    ts.forEachChild(n, child => visit(child, action));
  }
  visit(sf);
}
for (const label of ['盲盒造型','头饰','魔法配饰','种子小铺','农产品背包','我的仓库','甜心家具店','生活角奖励','全部',
  '喂食与洗澡','皮肤衣橱','护理小铺', ...FURNITURE_SETS.map(s => s.name)]) record(label);

const { STORY_BOOKS, LITERACY_CHARS, formatChineseTime } = await load('data/studyContent');
const { KITCHEN_RECIPES } = await load('data/catalogRecipes');
const { PET_SPECIES, PET_CARE_SHOP, PET_SKINS } = await load('data/catalogPets');
const { CROP_CATALOG, DEFAULT_GARDEN_PLOTS } = await load('data/catalogCrops');
const { AVATAR_CATALOG } = await load('data/catalogAvatar');
const { FURNITURE_CATALOG } = await load('data/catalogFurniture');
const { DEFAULT_TASKS, STREAK_MILESTONES, getTaskStarReward } = await load('data/taskTemplates');
const { DEFAULT_REAL_REWARDS, getRewardStarCost } = await load('data/rewardTemplates');

// Record natural breath groups. The resolver only joins fully matched groups.
function phrases(...items) {
  for (const item of items) record(item);
}
phrases('你好呀，小宝贝！点点地面，一起去散步吧！', '宝贝，点一点，一起试试看吧！',
  '太棒啦！你做得真好，继续加油哦！', '来看看这个小任务吧！', '和爸爸妈妈一起看看这份奖励吧！');
for (const place of ['风车广场','小溪集市','彩虹花坡']) record('一起去' + place + '吧！');
for (const p of DEFAULT_GARDEN_PLOTS) {
  record('看看第' + (p.plotIndex + 1) + '块菜地吧！');
  if (p.unlockPrice) record('长按开垦，需要' + p.unlockPrice + '枚金币。');
}

// Book covers and pages remain independently replayable. Two sets of 24
// corrections cover every wrong answer without recording 552 combinations.
for (const b of STORY_BOOKS) record('《' + b.title + '》。');
for (const c of LITERACY_CHARS) {
  const label = '「' + c.char + '」（' + c.words[0] + '）';
  const clue = '「' + c.char + '」，' + c.words[0] + '的' + c.char + '！';
  const word = c.words.find(w => w.includes(c.char)) ?? c.words[0];
  const reading = c.char + '，' + word + '的' + c.char + '！';
  record(c.char + '，' + c.words.join('、') + '。' + c.rhyme);
  record('请帮我找到' + clue, '请帮我找到' + reading);
  record('下一题，请找到' + clue, '下一题，请找到' + reading);
  record('这是' + label + '，', '这是' + c.char + '，' + c.words[0] + '。');
  record('再找找' + label + '吧！', '再找找' + c.char + '，' + c.words[0] + '吧！');
  record('找对啦！就是' + label + '！', '找对啦！就是' + c.char + '，' + c.words[0] + '！');
}
for (const count of [1, 2]) {
  record('连对' + count + '/3题啦！', '三道题，已经连对' + count + '题啦！');
  record('太棒啦，拨得一分不差！已经连对' + count + '/3题，再答对' + (3-count) + '题就赢小星星啦！',
    '太棒啦，拨得一分不差！已经连对' + count + '题，再答对' + (3-count) + '题就赢小星星啦！');
}
for (const activity of [...STORY_BOOKS.map(b => '读完《' + b.title + '》'), '听音找字小能手', '布谷鸟认时间挑战', '小小画家画作']) {
  record('太厉害啦，完成「' + activity + '」！今天已经集齐3颗启蒙小星星，你是最棒的小小学霸！');
  record('哇！完成「' + activity + '」，奖励你1颗亮晶晶的启蒙荣誉星星！');
}
for (const n of [1,2,3]) record('今日' + n + '/3', '今天已经拿到' + n + '颗啦！');
record('还赢得了1颗启蒙荣誉星星！');
for (const title of ['描大草莓','描萌小猫','描小木屋','描微笑太阳','描郁金香'])
  record('已经把「' + title + '画作」挂上小屋画架啦！');
for (let i=1; i<=9; i++) record('已经把「小小画家作品 #' + i + '」挂上小屋画架啦！',
  '已经把第' + i + '幅小小画家作品，挂上小屋画架啦！');

phrases('布谷布谷～现在是', '布谷布谷～现在真实时间是', '来拨一拨指针学认时间吧！',
  '布谷布谷～请帮我把指针拨到', '还差一点点哦！现在是', '点整', '点半', '整', '半', '吧！');
for (let hour=0; hour<24; hour++) {
  const { period, hour12 } = formatChineseTime(hour, 0);
  record(period + hour12 + '点');
  record(hour + '点');
  if (hour < 12) record('目标红粉时针指' + hour12 + '，再轻轻拨一拨试试！');
}
for (let m=0; m<60; m++) {
  record(m + '分');
  if (m > 0 && m < 10) record('零' + m + '分');
}
for (const { hour24, minute, scene } of easyScenes) {
  const fmt = formatChineseTime(+hour24, +minute);
  record(fmt.spoken + '，' + scene + '！把指针拨到' + fmt.hour12 + '点' + (+minute === 30 ? '半' : '整') + '吧！');
}

for (const a of AVATAR_CATALOG.filter(a => !a.isDefault)) {
  phrases('试穿' + a.name + '，喜欢就长按买下吧！', '需要' + a.price + '枚金币哦。', '解锁并穿上「' + a.name + '」啦！');
}
for (const f of FURNITURE_CATALOG) {
  phrases('选好了' + f.name + '，拖动它试试吧！', '长按购买' + f.name, '需要' + f.price + '枚金币。',
    '买到「' + f.name + '」啦，快摆进小屋看看吧！', '放好「' + f.name + '」啦！',
    f.name + '，拖动它试试看！', '枚金币才能买' + f.name + '哦！');
}
for (const s of FURNITURE_SETS) {
  for (const m of s.milestones) record('哇！集齐了' + m.title + '，奖励你' + m.bonusCoins + '枚金币！');
  for (let i=0; i<=s.itemIds.length; i++) record('已经摆好' + i + '件。');
}
for (const dir of ['朝向前方', '顺时针转90°', '朝向后方', '顺时针转270°']) {
  record('转好方向啦（' + dir + '）！', '转好方向啦，' + dir.replace('°', '度') + '！');
}
for (const c of PET_CARE_SHOP) record('买到1份' + c.name + '啦！');
for (const s of PET_SKINS) phrases('买到「' + s.name + '」啦，快给小宠物戴上吧！', '试穿' + s.name + '，需要' + s.price + '枚金币。');
phrases('长按购买哦！', '长按买一颗种子。', '大丰收啦！');
for (const p of PET_SPECIES) {
  phrases(p.name + '陪你一起玩！', p.name + '吃得好开心，好感度上升啦！', p.name + '洗得香喷喷、亮晶晶的！',
    p.name + '蹭了蹭你的小手，好喜欢你呀！', '枚金币才能领养' + p.name + '哦！');
  for (const c of CROP_CATALOG) {
    record(c.id === p.favoriteCropId ? '哇！' + c.name + '是' + p.name + '的最爱，亲密度翻倍上涨！'
      : p.name + '吃掉了香甜的' + c.name + '，开心极了！');
  }
  for (const r of KITCHEN_RECIPES) {
    const fav = p.favoriteCropId === r.cropId;
    const hunger = Math.round(r.petHungerBonus * (fav ? 1.3 : 1));
    const intimacy = Math.round(r.petIntimacyBonus * (fav ? 1.4 : 1));
    const table = (fav ? '端上小餐桌啦！' + p.name + '吃到最爱的' + r.name + '，开心得直冒爱心，'
      : '和小女孩、' + p.name + '围坐餐桌一起享用' + r.name + '，香香甜甜，') + '亲密度 +' + intimacy + '！';
    const pet = fav ? p.name + '一口吃掉最爱的' + r.name + '！饱食度 +' + hunger + '，亲密度 +' + intimacy + '！'
      : p.name + '开心地吃完了' + r.name + '，直夸你是小小大厨师！';
    for (const msg of [table,pet]) record(msg, msg.replace(/ \+/g, '增加了'));
  }
}
for (const r of KITCHEN_RECIPES) {
  phrases('啊呜啊呜～' + r.name + '真好吃！', r.name + '已经香喷喷摆上草莓餐桌啦，点一下就能和小伙伴一起开吃！');
  if (r.cropId) record('还缺' + r.cropQty + '个' + CROP_CATALOG.find(c => c.id === r.cropId).name + '哦，去菜地摘一点，或者先烤免费的小熊黄油曲奇吧！');
}

// Garden, purchases, study, and reward amounts. Numbers are spoken as
// cardinal numbers, including the leading zero in e.g. 105 and 1005.
for (const { name } of CROP_CATALOG) {
  phrases(name + '种子用完啦，去小铺看看吧！', name + '还要', '长按买一颗' + name + '种子吧！',
    '选好' + name + '啦，点一块空地播种吧！', '给' + name + '浇点水吧！',
    '背包里还没有' + name + '哦，去菜地种种吧！', '菜篮里还没有' + name + '，先烤免费的小熊黄油曲奇，或者去菜地摘一点吧！',
    '买到1颗' + name + '种子啦！', '没有' + name + '种子啦，先去买几颗吧！', '种下' + name + '种子啦，记得浇水哦！',
    name + '已经成熟啦，快采摘吧！', '哗啦啦！' + name + '喝饱水成熟啦，快摘下来吧！', '浇水成功，' + name + '又长高了一点点！',
    name + '还要再长', '大丰收！摘到一颗香甜的' + name + '，放进小背包啦！', '背包里' + name + '不够啦',
    '卖出' + name + '获得', '颗' + name + '种子啦！');
}
phrases('分钟就成熟啦。', '分钟才熟哦！', '开垦新菜地还差', '买种子还差', '买到', '还差',
  '枚金币哦！', '枚金币啦！', '枚金币（达到今日农场兑换上限）！', '枚金币哦，再做一个小任务就能买啦！',
  '枚金币哦，再完成一个小任务就能买啦！', '颗荣誉星星哦，认真完成小任务攒星星吧！',
  '今天已经换过', '这周已经换过', '次啦，改天再来换吧！',
  '哇！小屋家具店全新升级成奶油蜜桃甜心屋啦！以前的旧家具已经全额退还',
  '枚金币，快去挑小灶台和云朵沙发吧！',
  '玩满', '分钟啦！太阳公公下班了，小女孩和小宠物也爬上小床呼呼大睡啦，我们休息一会儿保护小眼睛哦！');
for (let i=1; i<=60; i++) {
  record(i + '分钟');
  record('玩满' + i + '分钟啦！');
}
record('太阳公公下班了，小女孩和小宠物也爬上小床呼呼大睡啦，我们休息一会儿保护小眼睛哦！');
phrases('就成熟啦。', '才熟哦！');

// A migration refund can exceed the price of a single catalogue item.
record('万');
const digits = '零一二三四五六七八九';
for (let n=0; n<100; n++) {
  const tens = Math.floor(n/10);
  const cn = n < 10 ? digits[n] : (tens > 1 ? digits[tens] : '') + '十' + (n % 10 ? digits[n%10] : '');
  record(String(n), cn);
  if (n > 0 && n < 10) {
    record(n + '00', digits[n] + '百');
    record(n + '000', digits[n] + '千');
  }
}
for (const t of DEFAULT_TASKS) {
  const start = '太棒啦！完成' + t.title + '，获得';
  record(start);
  record(start + t.coins + '枚金币和' + getTaskStarReward(t.difficulty) + '颗荣誉星星，还有1滴小水滴！');
  record('宝贝，完成「' + t.title + '」，就能得到');
}
phrases('枚金币', '枚金币和', '颗荣誉星星，还有1滴小水滴！', '枚金币，还有1滴小水滴！',
  '太棒啦！今天金币罐已经装满啦，额外奖励你', '颗闪亮的荣誉星星！');
for (let n=1; n<=3; n++) {
  record(n + '颗荣誉星星，还有1滴小水滴！');
  record('太棒啦！今天金币罐已经装满啦，额外奖励你' + n + '颗闪亮的荣誉星星！');
}
for (const n of [5,10,15,20]) record(n + '枚金币和');
for (const m of STREAK_MILESTONES) {
  const earned = '哇塞！连续打卡' + m.days + '天啦，获得' + m.title + '奖励' + m.bonusCoins + '枚金币';
  record(earned + '！');
  if (m.bonusStars) record(earned + '和' + m.bonusStars + '颗荣誉星星！');
}
for (const note of ['爸爸妈妈特别表扬','主动帮妈妈收碗','自己乖乖收玩具','今天特别有礼貌']) {
  record('哇！爸爸妈妈特别表扬你' + note + '，奖励', '哇！爸爸妈妈特别表扬你' +
    (note === '爸爸妈妈特别表扬' ? '' : note) + '，奖励');
}
for (const r of DEFAULT_REAL_REWARDS) {
  phrases('快拿给爸爸妈妈兑现吧！我想兑换' + r.title + '！', '长按一下就能兑换「' + r.title + '」啦！',
    '兑换成功！花了' + getRewardStarCost(r) + '颗荣誉星星，快把「' + r.title + '」小奖券拿给爸爸妈妈吧！',
    '颗荣誉星星，快把「' + r.title + '」小奖券拿给爸爸妈妈吧！', '颗荣誉星星，换一次「' + r.title + '」吧！');
}
phrases('兑换成功！花了', '用');

// Prefer a full take for all regular quiz questions and hour/half-hour readings.
for (let hour=0; hour<24; hour++) {
  for (const minute of [0,30]) record(formatChineseTime(hour, minute).spoken);
  if (hour >= 7 && hour <= 20) {
    for (let m=0; m<60; m+=5)
      record('布谷布谷～请帮我把指针拨到' + formatChineseTime(hour, m).spoken + '吧！');
  }
}

await server.close();
console.log(JSON.stringify(Object.fromEntries(lines)));
