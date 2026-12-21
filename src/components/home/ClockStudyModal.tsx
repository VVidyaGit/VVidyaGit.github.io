/**
 * 暖阳童话庄园 · Batch 11 布谷鸟蜜桃挂钟（4~6 岁互动认时间教具）
 * - 自由拨指针学时间：支持手指直接在表盘拖动时针/分针，也提供大号步进按钮与生活作息小贴士；
 * - 布谷鸟时间小考官：整点半点 / 五分进阶两档难度，连续答对 3 题赢得启蒙荣誉星星。
 * - 严守老 iPad Air 2 红线：纯 SVG + 不透明暖奶油背景，无 backdrop-blur / 100dvh / :has()。
 */
import { useMemo, useRef, useState } from 'react';
import {
  formatChineseTime,
  getRoutineHintForHour,
} from '../../data/studyContent';
import { useGameStore } from '../../store/useGameStore';
import { playCelebrate, playClick, playCuckoo, playErrorSoft } from '../../utils/sound';
import { speak } from '../../utils/speech';

type ClockMode = 'learn' | 'quiz';
type QuizLevel = 'easy' | 'normal';

interface ClockQuestion {
  hour24: number;
  minute: number;
  prompt: string;
}

const EASY_SCENES: Array<{ hour24: number; minute: number; scene: string }> = [
  { hour24: 7, minute: 0, scene: '太阳公公起床，要自己刷牙洗脸啦' },
  { hour24: 8, minute: 30, scene: '要背上小书包准备出发啦' },
  { hour24: 10, minute: 0, scene: '去小菜地给草莓浇水啦' },
  { hour24: 12, minute: 0, scene: '香喷喷的午饭时间到啦' },
  { hour24: 13, minute: 30, scene: '盖上小被子甜甜午睡啦' },
  { hour24: 15, minute: 0, scene: '草莓下午茶派对开始啦' },
  { hour24: 16, minute: 30, scene: '骑上奶油小木马玩耍啦' },
  { hour24: 18, minute: 0, scene: '一家人围坐吃晚饭啦' },
  { hour24: 20, minute: 0, scene: '打开绘本小书架听故事啦' },
  { hour24: 21, minute: 0, scene: '月亮婆婆来值班，乖乖睡觉啦' },
];

function makeQuestion(level: QuizLevel): ClockQuestion {
  if (level === 'easy') {
    const pick = EASY_SCENES[Math.floor(Math.random() * EASY_SCENES.length)];
    const fmt = formatChineseTime(pick.hour24, pick.minute);
    return {
      hour24: pick.hour24,
      minute: pick.minute,
      prompt: `${fmt.spoken}，${pick.scene}！把指针拨到 ${fmt.hour12} 点${pick.minute === 30 ? '半' : '整'}吧！`,
    };
  }
  const hour24 = 7 + Math.floor(Math.random() * 14);
  const minuteSteps = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
  const minute = minuteSteps[Math.floor(Math.random() * minuteSteps.length)];
  const fmt = formatChineseTime(hour24, minute);
  return {
    hour24,
    minute,
    prompt: `布谷布谷～请帮我把指针拨到 ${fmt.spoken} 吧！`,
  };
}

export function ClockStudyModal({ onClose }: { onClose: () => void }) {
  const profile = useGameStore((s) => s.profile);
  const claimStudyStarReward = useGameStore((s) => s.claimStudyStarReward);
  const speechOptions = { enabled: profile.speechEnabled, rate: profile.speechRate };

  const nowInit = useMemo(() => new Date(), []);
  const [mode, setMode] = useState<ClockMode>('learn');
  const [hour24, setHour24] = useState(nowInit.getHours());
  const [minute, setMinute] = useState(Math.round(nowInit.getMinutes() / 5) * 5 % 60);
  const [cuckooBounce, setCuckooBounce] = useState(false);

  const [level, setLevel] = useState<QuizLevel>('easy');
  const [question, setQuestion] = useState<ClockQuestion>(() => makeQuestion('easy'));
  const [quizCorrectCount, setQuizCorrectCount] = useState(0);
  const [notice, setNotice] = useState('拨一拨红粉时针和蓝绿分针，或者点布谷鸟听报时吧！');

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragHandRef = useRef<'hour' | 'minute' | null>(null);
  const lastMinRef = useRef(minute);
  lastMinRef.current = minute;

  const formatted = formatChineseTime(hour24, minute);
  const routine = getRoutineHintForHour(hour24);

  const triggerCuckoo = (customText?: string) => {
    playCuckoo();
    setCuckooBounce(true);
    window.setTimeout(() => setCuckooBounce(false), 650);
    const text = customText ?? `布谷布谷～现在是${formatted.spoken}！${routine.tip}`;
    setNotice(text);
    speak(text, speechOptions);
  };

  const shiftMinutes = (delta: number) => {
    playClick();
    let total = hour24 * 60 + minute + delta;
    total = ((total % 1440) + 1440) % 1440;
    const nextH = Math.floor(total / 60);
    const nextM = total % 60;
    setHour24(nextH);
    setMinute(nextM);
    if (mode === 'learn') {
      const f = formatChineseTime(nextH, nextM);
      setNotice(`现在拨到了 ${f.spoken}（${f.digital}）`);
    }
  };

  const shiftHours = (delta: number) => {
    playClick();
    const nextH = (((hour24 + delta) % 24) + 24) % 24;
    setHour24(nextH);
    if (mode === 'learn') {
      const f = formatChineseTime(nextH, minute);
      setNotice(`现在拨到了 ${f.spoken}（${f.digital}）`);
    }
  };

  const setNowTime = () => {
    const n = new Date();
    const h = n.getHours();
    const m = n.getMinutes();
    setHour24(h);
    setMinute(m);
    const f = formatChineseTime(h, m);
    triggerCuckoo(`布谷布谷～现在真实时间是 ${f.spoken}！`);
  };

  const updateFromPointer = (clientX: number, clientY: number, isStart: boolean) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const distRatio = Math.hypot(dx, dy) / (rect.width / 2);
    if (isStart) {
      dragHandRef.current = distRatio < 0.52 ? 'hour' : 'minute';
    }
    const rawAngle = Math.atan2(dx, -dy);
    const normAngle = (rawAngle + Math.PI * 2) % (Math.PI * 2);
    if (dragHandRef.current === 'hour') {
      const h12 = Math.round((normAngle / (Math.PI * 2)) * 12) % 12;
      const isPm = hour24 >= 12;
      const nextH = isPm ? (h12 === 0 ? 12 : h12 + 12) : h12;
      if (nextH !== hour24) setHour24(nextH);
    } else {
      const snappedMin = (Math.round((normAngle / (Math.PI * 2)) * 12) * 5) % 60;
      const prev = lastMinRef.current;
      if (snappedMin !== prev) {
        if (prev >= 45 && snappedMin <= 15) {
          setHour24((h) => (h + 1) % 24);
        } else if (prev <= 15 && snappedMin >= 45) {
          setHour24((h) => (h + 23) % 24);
        }
        setMinute(snappedMin);
      }
    }
  };

  const startQuiz = (nextLevel: QuizLevel) => {
    playClick();
    setLevel(nextLevel);
    const q = makeQuestion(nextLevel);
    setQuestion(q);
    setNotice(q.prompt);
    speak(q.prompt, speechOptions);
  };

  const handleCheckQuiz = async () => {
    const targetH12 = question.hour24 % 12;
    const currentH12 = hour24 % 12;
    const isCorrect = targetH12 === currentH12 && minute === question.minute;
    if (!isCorrect) {
      playErrorSoft();
      const targetFmt = formatChineseTime(question.hour24, question.minute);
      const hint = `还差一点点哦！现在是 ${formatted.hour12} 点${minute === 0 ? '整' : minute === 30 ? '半' : `${minute}分`}，目标红粉时针指 ${targetFmt.hour12}，再轻轻拨一拨试试！`;
      setNotice(hint);
      speak(hint, speechOptions);
      return;
    }

    playCelebrate();
    const nextCount = quizCorrectCount + 1;
    if (nextCount >= 3) {
      setQuizCorrectCount(0);
      const res = await claimStudyStarReward('布谷鸟认时间挑战');
      setNotice(res.message);
      speak(res.message, speechOptions);
    } else {
      setQuizCorrectCount(nextCount);
      const msg = `太棒啦，拨得一分不差！已经连对 ${nextCount} / 3 题，再答对 ${3 - nextCount} 题就赢小星星啦！`;
      setNotice(msg);
      speak(msg, speechOptions);
    }
    const nextQ = makeQuestion(level);
    setQuestion(nextQ);
  };

  const hourAngle = ((hour24 % 12) + minute / 60) * 30;
  const minuteAngle = minute * 6;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#3E2C1C]/55 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="布谷鸟蜜桃挂钟认时间"
    >
      <div className="flex max-h-[94%] w-full max-w-[840px] flex-col overflow-hidden rounded-[36px] border-4 border-amber-200 bg-[#FFFDF7] text-[#5B4636] shadow-[0_14px_0_0_rgba(145,96,52,0.32)]">
        {/* 顶部标题 */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-amber-100 bg-amber-50 px-5 py-3">
          <div className="flex items-center gap-2.5">
            <span className="text-4xl" aria-hidden="true">🕰️</span>
            <div>
              <h2 className="text-2xl font-black text-[#6B4326]">布谷鸟蜜桃挂钟 · 学认时间</h2>
              <p className="text-xs font-bold text-[#9C6C44]">
                短红针看小时，长蓝针看分钟，手指直接拖指针或点大按钮都可以哦！
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              playClick();
              onClose();
            }}
            aria-label="关闭布谷鸟挂钟"
            className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-200 bg-white text-2xl font-black text-amber-700 active:translate-y-[2px]"
          >
            ✕
          </button>
        </div>

        {/* 双模式切换 */}
        <div className="flex gap-2 border-b border-warm-100 bg-[#FFF8EE] px-4 py-2">
          {[
            { id: 'learn' as const, label: '🕰️ 自由拨指针学时间' },
            { id: 'quiz' as const, label: `🎯 布谷鸟时间小考官（${quizCorrectCount}/3）` },
          ].map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  playClick();
                  setMode(tab.id);
                  if (tab.id === 'quiz') {
                    const q = makeQuestion(level);
                    setQuestion(q);
                    setNotice(q.prompt);
                    speak(q.prompt, speechOptions);
                  } else {
                    setNotice('拨动指针看看指针和生活作息怎么变化吧！');
                  }
                }}
                className={`flex min-h-[56px] flex-1 items-center justify-center rounded-full border-2 px-3 text-base font-extrabold active:translate-y-[2px] ${
                  active
                    ? 'border-amber-400 bg-amber-200 text-[#5B3618]'
                    : 'border-warm-200 bg-white text-[#8A6A4A]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* 主交互区（左右双栏适配 iPad 4:3 横屏） */}
        <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-4 sm:grid-cols-[310px_1fr]">
          {/* 左侧：大号可拖拽布谷鸟时钟表盘 */}
          <div className="flex flex-col items-center justify-center rounded-[30px] border-2 border-rose-200 bg-rose-50/70 p-3">
            <button
              type="button"
              onClick={() => triggerCuckoo()}
              className={`mb-1 flex min-h-[48px] items-center gap-2 rounded-full border-2 border-amber-300 bg-amber-100 px-4 text-base font-black text-[#6B3E26] transition-transform ${
                cuckooBounce ? '-translate-y-1.5 scale-105' : ''
              }`}
            >
              <span className="text-2xl">🐦</span>
              <span>点布谷鸟报时</span>
            </button>

            <svg
              ref={svgRef}
              viewBox="0 0 260 260"
              className="h-[246px] w-[246px] touch-none select-none cursor-grab active:cursor-grabbing"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                updateFromPointer(e.clientX, e.clientY, true);
              }}
              onPointerMove={(e) => {
                if (!dragHandRef.current) return;
                updateFromPointer(e.clientX, e.clientY, false);
              }}
              onPointerUp={() => {
                if (dragHandRef.current) {
                  dragHandRef.current = null;
                  playClick();
                }
              }}
              onPointerCancel={() => {
                dragHandRef.current = null;
              }}
            >
              {/* 外圈木框与表盘 */}
              <circle cx="130" cy="130" r="122" fill="#F9B5A8" stroke="#D97D54" strokeWidth="8" />
              <circle cx="130" cy="130" r="108" fill="#FFFDF7" stroke="#F4C06A" strokeWidth="4" />

              {/* 60 个刻度 */}
              {Array.from({ length: 60 }, (_, idx) => {
                const rad = (idx * 6 * Math.PI) / 180;
                const major = idx % 5 === 0;
                const r1 = major ? 92 : 98;
                const r2 = 104;
                return (
                  <line
                    key={idx}
                    x1={130 + r1 * Math.sin(rad)}
                    y1={130 - r1 * Math.cos(rad)}
                    x2={130 + r2 * Math.sin(rad)}
                    y2={130 - r2 * Math.cos(rad)}
                    stroke={major ? '#E26A7E' : '#D9C2A8'}
                    strokeWidth={major ? 3.5 : 1.5}
                    strokeLinecap="round"
                  />
                );
              })}

              {/* 1~12 大号数字 */}
              {Array.from({ length: 12 }, (_, idx) => {
                const num = idx + 1;
                const rad = (num * 30 * Math.PI) / 180;
                const r = 77;
                return (
                  <text
                    key={num}
                    x={130 + r * Math.sin(rad)}
                    y={130 - r * Math.cos(rad) + 7}
                    textAnchor="middle"
                    fontSize="20"
                    fontWeight="900"
                    fill={num % 3 === 0 ? '#D94862' : '#6B4630'}
                  >
                    {num}
                  </text>
                );
              })}

              {/* 分针（长、蓝绿色） */}
              <g transform={`rotate(${minuteAngle} 130 130)`}>
                <line
                  x1="130"
                  y1="142"
                  x2="130"
                  y2="46"
                  stroke="#2B9EB3"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                <circle cx="130" cy="48" r="6" fill="#2B9EB3" />
              </g>

              {/* 时针（短、草莓红） */}
              <g transform={`rotate(${hourAngle} 130 130)`}>
                <line
                  x1="130"
                  y1="140"
                  x2="130"
                  y2="72"
                  stroke="#E85879"
                  strokeWidth="10"
                  strokeLinecap="round"
                />
                <circle cx="130" cy="74" r="6.5" fill="#E85879" />
              </g>

              {/* 中心金色圆扣 */}
              <circle cx="130" cy="130" r="10" fill="#F3B34F" stroke="#FFFDF7" strokeWidth="3" />
            </svg>

            <div className="mt-1 flex items-center gap-3 text-xs font-extrabold">
              <span className="flex items-center gap-1 text-rose-600">
                <span className="inline-block h-3 w-3 rounded-full bg-rose-500" />
                短针=小时
              </span>
              <span className="flex items-center gap-1 text-cyan-700">
                <span className="inline-block h-3 w-3 rounded-full bg-cyan-600" />
                长针=分钟
              </span>
            </div>
          </div>

          {/* 右侧：数字对照、步进调节与小考官任务 */}
          <div className="flex flex-col justify-between gap-3">
            {/* 语音提示条 */}
            <div className="rounded-3xl border-2 border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-extrabold text-amber-900">
              ✨ {notice}
            </div>

            {mode === 'learn' ? (
              <div className="rounded-[28px] border-2 border-sky-200 bg-sky-50/70 p-4 text-center">
                <div className="text-4xl font-black tracking-wider text-[#5B3A29]">
                  {formatted.digital}
                </div>
                <div className="mt-1 text-2xl font-black text-rose-600">
                  {formatted.spoken}
                </div>
                <div className="mt-3 flex items-center justify-center gap-2 rounded-2xl bg-white px-3 py-2 text-sm font-extrabold text-[#6B4A2B]">
                  <span className="text-2xl">{routine.icon}</span>
                  <span>
                    {routine.title}：{routine.tip}
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-[28px] border-2 border-rose-200 bg-rose-50/80 p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-base font-black text-rose-700">🎯 题目要求</span>
                  <div className="flex gap-1.5">
                    {(
                      [
                        ['easy', '🌟 整点半点'],
                        ['normal', '🚀 五分进阶'],
                      ] as const
                    ).map(([lv, label]) => (
                      <button
                        key={lv}
                        type="button"
                        onClick={() => startQuiz(lv)}
                        className={`min-h-[40px] rounded-full border-2 px-3 text-xs font-extrabold ${
                          level === lv
                            ? 'border-rose-400 bg-rose-200 text-rose-900'
                            : 'border-rose-200 bg-white text-rose-600'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-lg font-black text-[#5B3E36]">{question.prompt}</p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => speak(question.prompt, speechOptions)}
                    className="min-h-[56px] rounded-full border-2 border-amber-300 bg-amber-100 px-4 text-sm font-black text-amber-900"
                  >
                    🔊 再听一遍
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCheckQuiz()}
                    className="flex min-h-[56px] flex-1 items-center justify-center rounded-full bg-emerald-500 px-5 text-lg font-black text-white shadow-[0_5px_0_0_#2F855A] active:translate-y-[2px]"
                  >
                    ✅ 拨好啦，检查！
                  </button>
                </div>
              </div>
            )}

            {/* 超大儿童友好指针微调按钮 */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => shiftHours(-1)}
                className="min-h-[60px] rounded-2xl border-2 border-rose-200 bg-rose-50 text-base font-black text-rose-700 active:translate-y-[2px]"
              >
                ⏪ 小时 -1
              </button>
              <button
                type="button"
                onClick={() => shiftHours(1)}
                className="min-h-[60px] rounded-2xl border-2 border-rose-200 bg-rose-100 text-base font-black text-rose-800 active:translate-y-[2px]"
              >
                小时 +1 ⏩
              </button>
              <button
                type="button"
                onClick={() => shiftMinutes(-5)}
                className="min-h-[60px] rounded-2xl border-2 border-cyan-200 bg-cyan-50 text-base font-black text-cyan-800 active:translate-y-[2px]"
              >
                ⏪ 分钟 -5
              </button>
              <button
                type="button"
                onClick={() => shiftMinutes(5)}
                className="min-h-[60px] rounded-2xl border-2 border-cyan-200 bg-cyan-100 text-base font-black text-cyan-900 active:translate-y-[2px]"
              >
                分钟 +5 ⏩
              </button>
            </div>

            {mode === 'learn' && (
              <button
                type="button"
                onClick={setNowTime}
                className="min-h-[56px] w-full rounded-full border-2 border-amber-300 bg-amber-100 text-base font-black text-[#6B4326] active:translate-y-[2px]"
              >
                ☀️ 对齐现在的真实时间
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
