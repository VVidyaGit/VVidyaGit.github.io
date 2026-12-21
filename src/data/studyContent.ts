/**
 * 暖阳童话庄园 · Batch 11 成长互动角启蒙教具本地内容库（100% 纯本地零网络）
 * 包含：
 * 1. 童话绘本馆：4 本原创 4~6 岁 4 页互动绘本；
 * 2. 庄园识字字宝宝馆：24 个高频生活/自然汉字（含拼音、象形提示、组词与押韵顺口溜）；
 * 3. 布谷鸟认时间生活作息对照表。
 */

export interface StoryBookPage {
  sceneIcons: [string, string, string];
  bgFrom: string;
  bgTo: string;
  headline: string;
  text: string;
  voiceText: string;
}

export interface StoryBookDef {
  id: string;
  title: string;
  coverIcon: string;
  badge: string;
  themeColor: string;
  pages: StoryBookPage[];
}

export interface LiteracyCharDef {
  id: string;
  char: string;
  pinyin: string;
  category: 'nature' | 'food' | 'animal' | 'life';
  icon: string;
  words: [string, string];
  rhyme: string;
  accentColor: string;
}

export const STORY_BOOKS: StoryBookDef[] = [
  {
    id: 'book_strawberry_tea',
    title: '草莓小熊的下午茶',
    coverIcon: '🍓',
    badge: '分享与礼貌',
    themeColor: '#FFE4EC',
    pages: [
      {
        sceneIcons: ['🐻', '🍓', '🏡'],
        bgFrom: '#FFF0F5',
        bgTo: '#FFE4D6',
        headline: '香香的草莓熟啦',
        text: '清晨的阳光洒进庄园，小熊提着小竹篮，摘了好多红彤彤的大草莓。',
        voiceText: '第一页，香香的草莓熟啦！清晨的阳光洒进庄园，小熊提着小竹篮，摘了好多红彤彤的大草莓。',
      },
      {
        sceneIcons: ['🍳', '🎂', '✨'],
        bgFrom: '#FFF6E5',
        bgTo: '#FFE8EE',
        headline: '小灶台咕嘟咕嘟',
        text: '小熊戴上小厨师帽，打鸡蛋、抹奶油，烤出了一个软绵绵的草莓奶油蛋糕。',
        voiceText: '第二页，小灶台咕嘟咕嘟！小熊戴上小厨师帽，打鸡蛋、抹奶油，烤出了一个软绵绵的草莓奶油蛋糕。',
      },
      {
        sceneIcons: ['🐱', '🐰', '🍽️'],
        bgFrom: '#EEFAF2',
        bgTo: '#FFF5E1',
        headline: '邀请好朋友来分享',
        text: '叮咚！橘猫团团和白兔雪球来了，小熊说：“请坐呀，好东西要和朋友一起分享！”',
        voiceText: '第三页，邀请好朋友来分享！橘猫团团和白兔雪球来了，小熊说，请坐呀，好东西要和朋友一起分享！',
      },
      {
        sceneIcons: ['💖', '🍰', '🌈'],
        bgFrom: '#FFF0F7',
        bgTo: '#E8F7FF',
        headline: '甜甜的魔法笑容',
        text: '大家一起说“谢谢你”，哇，分享过的草莓蛋糕，吃起来比平时还要甜一倍呢！',
        voiceText: '第四页，甜甜的魔法笑容！大家一起说谢谢你，分享过的草莓蛋糕，吃起来比平时还要甜一倍呢！故事讲完啦！',
      },
    ],
  },
  {
    id: 'book_sun_clock',
    title: '橘猫团团找太阳',
    coverIcon: '☀️',
    badge: '作息与昼夜',
    themeColor: '#FFF2CC',
    pages: [
      {
        sceneIcons: ['🌅', '🐱', '🪥'],
        bgFrom: '#FFF7D6',
        bgTo: '#FFE4C4',
        headline: '早上七点起床啦',
        text: '公鸡喔喔叫，太阳公公爬上山坡，团团伸个大懒腰，自己刷牙洗脸真棒！',
        voiceText: '第一页，早上七点起床啦！公鸡喔喔叫，太阳公公爬上山坡，团团伸个大懒腰，自己刷牙洗脸真棒！',
      },
      {
        sceneIcons: ['☀️', '🌻', '🥣'],
        bgFrom: '#E8F8FF',
        bgTo: '#FFF7CC',
        headline: '中午十二点太阳高高',
        text: '太阳公公升到头顶正中间啦，影子变得短短的，正是吃营养午饭的好时候！',
        voiceText: '第二页，中午十二点太阳高高！太阳公公升到头顶正中间啦，影子变得短短的，正是吃营养午饭的好时候！',
      },
      {
        sceneIcons: ['🌇', '🐾', '🏡'],
        bgFrom: '#FFE5D1',
        bgTo: '#FFD6E0',
        headline: '傍晚六点云朵变橘色',
        text: '天空披上了蜜桃色的晚霞，太阳公公准备回家啦，团团也蹦蹦跳跳回到温暖小屋。',
        voiceText: '第三页，傍晚六点云朵变橘色！天空披上了蜜桃色的晚霞，太阳公公准备回家啦，团团也回到温暖小屋。',
      },
      {
        sceneIcons: ['🌙', '⭐', '🛏️'],
        bgFrom: '#EAE6FF',
        bgTo: '#D9ECFF',
        headline: '晚上八点半晚安好梦',
        text: '月亮婆婆和星星来值班啦！团团钻进软乎乎的被窝，早睡早起才能长得高高的！',
        voiceText: '第四页，晚上八点半晚安好梦！月亮婆婆和星星来值班啦，早睡早起才能长得高高的！故事讲完啦！',
      },
    ],
  },
  {
    id: 'book_rainbow_seed',
    title: '小菜地里的彩虹种子',
    coverIcon: '🌱',
    badge: '自然百科',
    themeColor: '#E3F8EA',
    pages: [
      {
        sceneIcons: ['🌰', '🤎', '🖐️'],
        bgFrom: '#F5EFE6',
        bgTo: '#E8F7EA',
        headline: '一颗小小圆种子',
        text: '把圆滚滚的小种子轻轻埋进松软的泥土里，就像给它盖上一层暖暖的土被子。',
        voiceText: '第一页，一颗小小圆种子！把圆滚滚的小种子轻轻埋进松软的泥土里，就像给它盖上一层暖暖的土被子。',
      },
      {
        sceneIcons: ['💧', '☀️', '🌱'],
        bgFrom: '#E6F7FF',
        bgTo: '#E8F8EA',
        headline: '喝饱水冒出小绿芽',
        text: '咕噜咕噜浇上清凉的水滴，再晒晒暖洋洋的太阳，种子伸出两片嫩绿的小叶子！',
        voiceText: '第二页，喝饱水冒出小绿芽！浇上清凉的水滴，再晒晒暖洋洋的太阳，种子伸出两片嫩绿的小叶子！',
      },
      {
        sceneIcons: ['🐝', '🌼', '🦋'],
        bgFrom: '#FFF8DB',
        bgTo: '#FFEAF2',
        headline: '开出漂亮的小花朵',
        text: '小芽一天天长大，开出香香的小花，小蜜蜂和蝴蝶都飞来给它跳舞唱歌呢！',
        voiceText: '第三页，开出漂亮的小花朵！小芽一天天长大，开出香香的小花，小蜜蜂和蝴蝶都飞来给它跳舞唱歌！',
      },
      {
        sceneIcons: ['🥕', '🎃', '🧺'],
        bgFrom: '#FFEBD6',
        bgTo: '#E9F9E7',
        headline: '耐心等待大丰收',
        text: '花朵谢了就会结出甜甜的果实！原来每一颗好吃的果果，都需要阳光、水滴和耐心呀。',
        voiceText: '第四页，耐心等待大丰收！原来每一颗好吃的果果，都需要阳光、水滴和耐心呀！故事讲完啦！',
      },
    ],
  },
  {
    id: 'book_brush_teeth',
    title: '勇敢刷牙打败糖果怪',
    coverIcon: '🪥',
    badge: '生活好习惯',
    themeColor: '#E2F2FF',
    pages: [
      {
        sceneIcons: ['🍬', '👾', '🦷'],
        bgFrom: '#F3EAFF',
        bgTo: '#FFE8F0',
        headline: '调皮的糖果小怪兽',
        text: '吃完甜甜的点心后，爱藏在牙齿缝里的糖果小怪兽悄悄跑出来想盖房子啦！',
        voiceText: '第一页，调皮的糖果小怪兽！吃完甜甜的点心后，糖果小怪兽悄悄跑出来想在牙齿缝里盖房子啦！',
      },
      {
        sceneIcons: ['🪥', '🫧', '💪'],
        bgFrom: '#E4F6FF',
        bgTo: '#EBFCEF',
        headline: '牙刷超人出动啦',
        text: '挤上豌豆大小的草莓牙膏，牙刷超人出动！上刷刷、下刷刷，吐出香香白泡泡！',
        voiceText: '第二页，牙刷超人出动啦！挤上豌豆大小的草莓牙膏，上刷刷、下刷刷，吐出香香白泡泡！',
      },
      {
        sceneIcons: ['🌀', '🦷', '✨'],
        bgFrom: '#E8FAFF',
        bgTo: '#FFF6D8',
        headline: '画圈圈刷满两分钟',
        text: '门牙画圆圈、大牙来回刷，连躲在最里面的小角落都不放过，糖果怪全被冲跑啦！',
        voiceText: '第三页，画圈圈刷满两分钟！门牙画圆圈、大牙来回刷，糖果怪全被泡泡冲跑啦！',
      },
      {
        sceneIcons: ['😁', '⭐', '👑'],
        bgFrom: '#FFF3D9',
        bgTo: '#E6F9FF',
        headline: '亮晶晶的小白牙',
        text: '早晚认真刷刷牙，牙齿白白又坚固，吃苹果咔嚓脆，对着镜子笑得像星星一样亮！',
        voiceText: '第四页，亮晶晶的小白牙！早晚认真刷刷牙，牙齿白白又坚固，对着镜子笑得像星星一样亮！故事讲完啦！',
      },
    ],
  },
];

export const LITERACY_CATEGORY_META = [
  { id: 'nature' as const, label: '☀️ 自然天地' },
  { id: 'food' as const, label: '🍓 美味果蔬' },
  { id: 'animal' as const, label: '🐱 可爱动物' },
  { id: 'life' as const, label: '🏡 暖心生活' },
];

export const LITERACY_CHARS: LiteracyCharDef[] = [
  // 自然天地
  { id: 'char_ri', char: '日', pinyin: 'rì', category: 'nature', icon: '☀️', words: ['太阳', '日光'], rhyme: '圆圆红日挂天边，照得庄园暖洋洋。', accentColor: '#FFF3C4' },
  { id: 'char_yue', char: '月', pinyin: 'yuè', category: 'nature', icon: '🌙', words: ['月亮', '月光'], rhyme: '弯弯月亮像小船，晚上陪我做好梦。', accentColor: '#EDE7FF' },
  { id: 'char_shui', char: '水', pinyin: 'shuǐ', category: 'nature', icon: '💧', words: ['水滴', '浇水'], rhyme: '清清凉凉小水滴，小花喝了笑嘻嘻。', accentColor: '#E0F4FF' },
  { id: 'char_huo', char: '火', pinyin: 'huǒ', category: 'nature', icon: '🔥', words: ['小火', '火苗'], rhyme: '红红火苗跳呀跳，煮汤烤饼真香甜。', accentColor: '#FFE5D4' },
  { id: 'char_shan', char: '山', pinyin: 'shān', category: 'nature', icon: '⛰️', words: ['大山', '山坡'], rhyme: '三座峰头连一起，高高大大是青山。', accentColor: '#E3F7E8' },
  { id: 'char_hua', char: '花', pinyin: 'huā', category: 'nature', icon: '🌸', words: ['花朵', '鲜花'], rhyme: '春风吹过开红花，蝴蝶蜜蜂都爱它。', accentColor: '#FFE4EE' },

  // 美味果蔬
  { id: 'char_guo', char: '果', pinyin: 'guǒ', category: 'food', icon: '🍎', words: ['水果', '果子'], rhyme: '木字上面结圆果，又红又甜真好吃。', accentColor: '#FFE3E3' },
  { id: 'char_gua', char: '瓜', pinyin: 'guā', category: 'food', icon: '🎃', words: ['南瓜', '西瓜'], rhyme: '藤上结个大圆瓜，做成甜派香万家。', accentColor: '#FFECD1' },
  { id: 'char_cai', char: '菜', pinyin: 'cài', category: 'food', icon: '🥬', words: ['菜地', '青菜'], rhyme: '天天吃点小青菜，身体棒棒跑得快。', accentColor: '#E4F9E5' },
  { id: 'char_mi', char: '米', pinyin: 'mǐ', category: 'food', icon: '🍚', words: ['大米', '米饭'], rhyme: '白白米粒像珍珠，每顿光盘不浪费。', accentColor: '#FFF7E0' },
  { id: 'char_cha', char: '茶', pinyin: 'chá', category: 'food', icon: '🫖', words: ['茶杯', '下午茶'], rhyme: '草木中间住着人，泡壶蜂蜜下午茶。', accentColor: '#F3F7DC' },
  { id: 'char_tian', char: '甜', pinyin: 'tián', category: 'food', icon: '🍰', words: ['甜点', '香甜'], rhyme: '舌头尝到蜂蜜糖，心里美得甜滋滋。', accentColor: '#FFE6F2' },

  // 可爱动物
  { id: 'char_mao', char: '猫', pinyin: 'māo', category: 'animal', icon: '🐱', words: ['小猫', '橘猫'], rhyme: '喵喵叫的小橘猫，爱晒太阳爱撒娇。', accentColor: '#FFEDD5' },
  { id: 'char_tu', char: '兔', pinyin: 'tù', category: 'animal', icon: '🐰', words: ['白兔', '兔子'], rhyme: '长长耳朵红眼睛，蹦蹦跳跳吃萝卜。', accentColor: '#FDE8F3' },
  { id: 'char_gou', char: '狗', pinyin: 'gǒu', category: 'animal', icon: '🐶', words: ['小狗', '柯基'], rhyme: '汪汪叫的乖小狗，摇着尾巴跟我走。', accentColor: '#FEF3C7' },
  { id: 'char_niao', char: '鸟', pinyin: 'niǎo', category: 'animal', icon: '🐦', words: ['小鸟', '布谷鸟'], rhyme: '尖尖小嘴拍翅膀，站在枝头唱早安。', accentColor: '#E0F2FE' },
  { id: 'char_yu', char: '鱼', pinyin: 'yú', category: 'animal', icon: '🐟', words: ['小鱼', '金鱼'], rhyme: '小鱼水里吐泡泡，摇摇尾巴游得欢。', accentColor: '#DCFCE7' },
  { id: 'char_ma', char: '马', pinyin: 'mǎ', category: 'animal', icon: '🎠', words: ['木马', '小马'], rhyme: '奶油木马摇呀摇，驾驾驾呀真开心。', accentColor: '#FCE7F3' },

  // 暖心生活
  { id: 'char_jia', char: '家', pinyin: 'jiā', category: 'life', icon: '🏡', words: ['回家', '家人'], rhyme: '屋顶下面暖融融，爸爸妈妈和我在一起。', accentColor: '#FFEDD5' },
  { id: 'char_shu', char: '书', pinyin: 'shū', category: 'life', icon: '📚', words: ['绘本', '看书'], rhyme: '翻开图画故事书，天天认识新朋友。', accentColor: '#E0E7FF' },
  { id: 'char_hua2', char: '画', pinyin: 'huà', category: 'life', icon: '🎨', words: ['画画', '画板'], rhyme: '拿起彩笔画太阳，挂在小屋最漂亮。', accentColor: '#FCE7F3' },
  { id: 'char_xiao', char: '笑', pinyin: 'xiào', category: 'life', icon: '😊', words: ['微笑', '开心笑'], rhyme: '眉毛弯弯像竹叶，每天开心笑哈哈。', accentColor: '#FEF9C3' },
  { id: 'char_ai', char: '爱', pinyin: 'ài', category: 'life', icon: '💖', words: ['爱心', '友爱'], rhyme: '小小爱心藏胸口，爱护宠物爱朋友。', accentColor: '#FFE4E6' },
  { id: 'char_xing', char: '星', pinyin: 'xīng', category: 'life', icon: '⭐', words: ['星星', '小红星'], rhyme: '一闪一闪亮晶晶，勇敢打卡赢星星。', accentColor: '#FEF3C7' },
];

export interface ClockRoutineHint {
  hour: number;
  icon: string;
  title: string;
  tip: string;
}

export const CLOCK_ROUTINES: ClockRoutineHint[] = [
  { hour: 7, icon: '🌅', title: '早安起床', tip: '早上 7 点，太阳起床啦，穿衣刷牙精神棒！' },
  { hour: 8, icon: '🥛', title: '营养早餐', tip: '早上 8 点，喝牛奶吃早餐，能量满满去玩耍！' },
  { hour: 10, icon: '🎨', title: '快乐探索', tip: '上午 10 点，画画、认字、浇花的好时光！' },
  { hour: 12, icon: '🍚', title: '香香午饭', tip: '中午 12 点，两根指针重逢啦，大口吃午饭！' },
  { hour: 13, icon: '😴', title: '甜甜午睡', tip: '下午 1 点，盖好小被子睡个香香午觉！' },
  { hour: 15, icon: '🍰', title: '草莓下午茶', tip: '下午 3 点，和小宠物一起吃水果点心啦！' },
  { hour: 17, icon: '🏃', title: '户外运动', tip: '傍晚 5 点，蹦蹦跳跳晒暖阳，身体更强壮！' },
  { hour: 18, icon: '🥣', title: '温馨晚餐', tip: '晚上 6 点，一家人围坐一起吃热腾腾的晚饭！' },
  { hour: 20, icon: '📖', title: '睡前绘本', tip: '晚上 8 点，洗香香换睡衣，听一本童话故事吧！' },
  { hour: 21, icon: '🌙', title: '晚安好梦', tip: '晚上 9 点，月亮婆婆来值班，乖乖上床呼呼睡！' },
];

export function formatChineseTime(hour24: number, minute: number): {
  period: string;
  hour12: number;
  spoken: string;
  digital: string;
} {
  const h24 = ((hour24 % 24) + 24) % 24;
  const m = ((minute % 60) + 60) % 60;
  const period =
    h24 < 6 ? '凌晨' : h24 < 11 ? '上午' : h24 < 13 ? '中午' : h24 < 18 ? '下午' : '晚上';
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const minText =
    m === 0
      ? '整'
      : m === 30
        ? '半'
        : m < 10
          ? `零 ${m} 分`
          : `${m} 分`;
  const spoken = m === 0 ? `${period} ${hour12} 点整` : m === 30 ? `${period} ${hour12} 点半` : `${period} ${hour12} 点 ${minText}`;
  const digital = `${String(h24).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  return { period, hour12, spoken, digital };
}

export function getRoutineHintForHour(hour24: number): ClockRoutineHint {
  const h = ((hour24 % 24) + 24) % 24;
  let best = CLOCK_ROUTINES[0];
  for (const r of CLOCK_ROUTINES) {
    if (h >= r.hour) best = r;
  }
  return best;
}
