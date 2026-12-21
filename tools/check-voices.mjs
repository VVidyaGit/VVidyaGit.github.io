// node tools/check-voices.mjs — exercise the production lookup without a save.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
try {
  const load = name => server.ssrLoadModule('/src/' + name + '.ts');
  const { matchVoice, planVoice } = await load('utils/voicePlan');
  const { voiceKey } = await load('utils/voiceText');
  const { STORY_BOOKS, LITERACY_CHARS, formatChineseTime, getRoutineHintForHour } = await load('data/studyContent');
  const { PET_SPECIES, PET_SKINS, PET_CARE_SHOP } = await load('data/catalogPets');
  const { AVATAR_CATALOG } = await load('data/catalogAvatar');
  const { CROP_CATALOG, DEFAULT_GARDEN_PLOTS } = await load('data/catalogCrops');
  const { FURNITURE_CATALOG, FURNITURE_SETS } = await load('data/catalogFurniture');
  const { DEFAULT_TASKS, STREAK_MILESTONES, getTaskStarReward } = await load('data/taskTemplates');
  const { DEFAULT_REAL_REWARDS, getRewardStarCost } = await load('data/rewardTemplates');
  const { KITCHEN_RECIPES } = await load('data/catalogRecipes');
  const clips = JSON.parse(readFileSync('src/data/voiceIndex.json','utf8'));
  const ids = new Set(Object.values(clips));
  const disk = new Set(readdirSync('public/assets/audio/voice').map(f => f.replace(/\.mp3$/, '')));
  assert.deepEqual(ids, disk);
  const checked = new Set();
  let max = 0;
  function check(...examples) {
    for (const text of examples) {
      const plan = matchVoice(text);
      assert.ok(plan && plan.length && plan.every(id => ids.has(id)), 'No complete recording: ' + text);
      checked.add(voiceKey(text));
      max = Math.max(max, plan.length);
    }
  }
  for (const key in clips) assert.deepEqual(matchVoice(key), [clips[key]]);
  check('你好呀，小宝贝！点点地面，一起去散步吧！', '打开小衣柜换装啦！', '想去哪儿玩？点一点吧！',
    '🛍️ 护理小铺','🧺 农产品背包','📦 我的仓库','长按开垦，需要220枚金币。','大丰收啦！大丰收！摘到一颗香甜的草莓，放进小背包啦！',
    '哇！你的大作已经稳稳挂到小屋的 3D 画架上啦！ 还赢得了 1 颗启蒙荣誉星星！',
    '已经把「小小画家作品 #9」挂上小屋画架啦！', '转好方向啦（顺时针转 270°）！');
  for (const p of DEFAULT_GARDEN_PLOTS) check('看看第' + (p.plotIndex + 1) + '块菜地吧！');
  for (const c of CROP_CATALOG) {
    check(c.voiceText + '长按买一颗种子。', '买到 1 颗' + c.name + '种子啦！', '背包里还没有' + c.name + '哦，去菜地种种吧！',
      '菜篮里还没有' + c.name + '，先烤免费的小熊黄油曲奇，或者去菜地摘一点吧！');
    for (let m=1; m<=c.growMinutes; m++) check(c.name + '还要' + m + '分钟就成熟啦。', c.name + '还要再长 ' + m + ' 分钟才熟哦！');
    for (let n=1; n<=c.sellPrice; n++) check('卖出' + c.name + '获得 ' + n + ' 枚金币（达到今日农场兑换上限）！',
      '卖出' + c.name + '获得 ' + n + ' 枚金币啦！');
  }
  for (const a of AVATAR_CATALOG.filter(a => !a.isDefault)) check(a.voiceText, a.voiceText + '需要 ' + a.price + ' 枚金币哦。',
    '试穿' + a.name + '，喜欢就长按买下吧！','解锁并穿上「' + a.name + '」啦！');
  for (const f of FURNITURE_CATALOG) check(f.voiceText + '需要' + f.price + '枚金币。','还差 105 枚金币才能买' + f.name + '哦！',
    '选好了' + f.name + '，拖动它试试吧！','放好「' + f.name + '」啦！');
  for (const s of FURNITURE_SETS) {
    for (let n=0; n<=s.itemIds.length; n++) check(s.voiceText + '已经摆好' + n + '件。');
    for (const m of s.milestones) check('哇！集齐了' + m.title + '，奖励你 ' + m.bonusCoins + ' 枚金币！');
  }
  for (const s of PET_SKINS) check(s.voiceText,'试穿' + s.name + '，需要' + s.price + '枚金币。');
  for (const c of PET_CARE_SHOP) check(c.voiceText + '长按购买哦！');
  for (const p of PET_SPECIES) {
    check(p.voiceText, p.name + '陪你一起玩！', p.name + '蹭了蹭你的小手，好喜欢你呀！','还差 236 枚金币才能领养' + p.name + '哦！');
    for (const r of KITCHEN_RECIPES) {
      const fav = r.cropId === p.favoriteCropId;
      const gain = Math.round(r.petIntimacyBonus * (fav ? 1.4 : 1));
      const food = Math.round(r.petHungerBonus * (fav ? 1.3 : 1));
      check(r.cookVoice, r.doneVoice, fav
        ? '端上小餐桌啦！' + p.name + '吃到最爱的' + r.name + '，开心得直冒爱心，亲密度 +' + gain + '！'
        : '和小女孩、' + p.name + '围坐餐桌一起享用' + r.name + '，香香甜甜，亲密度 +' + gain + '！',
      fav ? p.name + '一口吃掉最爱的' + r.name + '！饱食度 +' + food + '，亲密度 +' + gain + '！'
        : p.name + '开心地吃完了' + r.name + '，直夸你是小小大厨师！');
    }
  }
  for (const b of STORY_BOOKS) check('《' + b.title + '》。' + b.pages[0].voiceText, ...b.pages.map(p => p.voiceText));
  for (const c of LITERACY_CHARS) {
    const tag = '「' + c.char + '」（' + c.words[0] + '）';
    check(c.char + '，' + c.words[0] + '、' + c.words[1] + '。' + c.rhyme, '请帮我找到「' + c.char + '」，' + c.words[0] + '的' + c.char + '！');
    for (const t of LITERACY_CHARS) {
      const wrong = '这是' + tag + '，再找找「' + t.char + '」（' + t.words[0] + '）吧！';
      if (c !== t) {
        check(wrong);
        assert.equal(matchVoice(wrong).length, 2);
      }
      const next = '下一题，请找到「' + t.char + '」，' + t.words[0] + '的' + t.char + '！';
      for (const n of [1,2]) check('找对啦！就是' + tag + '！连对 ' + n + ' / 3 题啦！' + next);
      check('哇！完成「听音找字小能手」，奖励你 1 颗亮晶晶的启蒙荣誉星星！（今日 2/3）' + next);
    }
  }
  for (let h=0; h<24; h++) for (let m=0; m<60; m++) {
    const fmt = formatChineseTime(h,m);
    check('布谷布谷～现在是' + fmt.spoken + '！' + getRoutineHintForHour(h).tip,
      '布谷布谷～现在真实时间是 ' + fmt.spoken + '！',
      '布谷布谷～现在是 ' + h + ' 点 ' + m + ' 分，来拨一拨指针学认时间吧！');
    if (h>=7 && h<=20 && !(m%5)) check('布谷布谷～请帮我把指针拨到 ' + fmt.spoken + ' 吧！');
    if (h<12) for (let goal=1; goal<=12; goal++)
      check('还差一点点哦！现在是 ' + fmt.hour12 + ' 点' + (m===0?'整':m===30?'半':m+'分') +
        '，目标红粉时针指 ' + goal + '，再轻轻拨一拨试试！');
  }
  for (let i=1; i<=60; i++) check('玩满 ' + i + ' 分钟啦！太阳公公下班了，小女孩和小宠物也爬上小床呼呼大睡啦，我们休息一会儿保护小眼睛哦！');
  for (const t of DEFAULT_TASKS) {
    check(t.voiceText);
    for (let n=1; n<=t.coins; n++) for (let s=0; s<=getTaskStarReward(t.difficulty); s++)
      check('太棒啦！完成' + t.title + '，获得 ' + n + ' 枚金币' + (s ? '和 ' + s + ' 颗荣誉星星' : '') + '，还有 1 滴小水滴！');
  }
  for (const m of STREAK_MILESTONES)
    check('哇塞！连续打卡 ' + m.days + ' 天啦，获得' + m.title + '奖励 ' + m.bonusCoins + ' 枚金币和 ' + m.bonusStars + ' 颗荣誉星星！');
  for (const r of DEFAULT_REAL_REWARDS)
    check(r.voiceText, '兑换成功！花了 ' + getRewardStarCost(r) + ' 颗荣誉星星，快把「' + r.title + '」小奖券拿给爸爸妈妈吧！',
      '长按一下就能兑换「' + r.title + '」啦！', '快拿给爸爸妈妈兑现吧！我想兑换' + r.title + '！');
  for (let n=1; n<=999; n++) {
    check('还差 ' + n + ' 颗荣誉星星哦，认真完成小任务攒星星吧！');
    if (n<=380) check('还差 ' + n + ' 枚金币哦，再完成一个小任务就能买啦！');
    if (n<=200) check('哇！爸爸妈妈特别表扬你主动帮妈妈收碗，奖励 ' + n + ' 枚金币！');
  }
  for (const n of [12,100,105,110,201,999,1000,1001,1010,1156,8000,10000,12045,99999999])
    check('哇！小屋家具店全新升级成奶油蜜桃甜心屋啦！以前的旧家具已经全额退还 ' + n + ' 枚金币，快去挑小灶台和云朵沙发吧！');
  for (const fallback of ['task','reward','guide','praise']) {
    const custom = '家长自定义的小小探险';
    assert.equal(matchVoice(custom),null);
    assert.ok(ids.has(planVoice(custom,fallback)[0]));
  }
  console.log(ids.size, 'MP3,', checked.size, 'distinct test lines, no fallback, max', max, 'parts. Custom fallback OK.');
} finally {
  await server.close();
}
