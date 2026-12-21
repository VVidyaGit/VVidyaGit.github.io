/**
 * 暖阳童话庄园 · Batch 11 童话绘本小书架（4~6 岁有声绘本馆 + 庄园识字字宝宝 + 听音找字）
 * - 纯本地离线，内置 4 本原创 4 页有声互动绘本 + 24 个高频汉字（含拼音、组词、顺口溜）；
 * - 读完绘本或听音找字 3 连对均可赢得启蒙荣誉星星（每日温柔上限 3 颗）。
 */
import { useMemo, useState } from 'react';
import {
  LITERACY_CATEGORY_META,
  LITERACY_CHARS,
  STORY_BOOKS,
  type LiteracyCharDef,
  type StoryBookDef,
} from '../../data/studyContent';
import { useGameStore } from '../../store/useGameStore';
import { playCelebrate, playClick, playErrorSoft, playPetHappy } from '../../utils/sound';
import { speak, stopSpeaking } from '../../utils/speech';

type ShelfTab = 'books' | 'chars' | 'quiz';

function pickQuizRound(): { target: LiteracyCharDef; options: LiteracyCharDef[] } {
  const pool = [...LITERACY_CHARS];
  const targetIdx = Math.floor(Math.random() * pool.length);
  const target = pool.splice(targetIdx, 1)[0];
  const distractors: LiteracyCharDef[] = [];
  while (distractors.length < 3 && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    distractors.push(pool.splice(idx, 1)[0]);
  }
  const options = [target, ...distractors].sort(() => Math.random() - 0.5);
  return { target, options };
}

export function BookshelfStudyModal({ onClose }: { onClose: () => void }) {
  const profile = useGameStore((s) => s.profile);
  const inventory = useGameStore((s) => s.inventory);
  const markBookCompleted = useGameStore((s) => s.markBookCompleted);
  const markCharMastered = useGameStore((s) => s.markCharMastered);
  const claimStudyStarReward = useGameStore((s) => s.claimStudyStarReward);

  const speechOptions = { enabled: profile.speechEnabled, rate: profile.speechRate };
  const completedBooks = inventory.completedBookIds ?? [];
  const masteredChars = inventory.masteredCharIds ?? [];

  const [tab, setTab] = useState<ShelfTab>('books');
  const [activeBook, setActiveBook] = useState<StoryBookDef | null>(null);
  const [pageIndex, setPageIndex] = useState(0);

  const [charCat, setCharCat] = useState<LiteracyCharDef['category']>('nature');
  const [selectedChar, setSelectedChar] = useState<LiteracyCharDef>(LITERACY_CHARS[0]);

  const [quizRound, setQuizRound] = useState(() => pickQuizRound());
  const [quizStreak, setQuizStreak] = useState(0);
  const [notice, setNotice] = useState('挑一本童话绘本听故事，或者点字宝宝一起学认字吧！');

  const filteredChars = useMemo(
    () => LITERACY_CHARS.filter((c) => c.category === charCat),
    [charCat],
  );

  const openBook = (book: StoryBookDef) => {
    playClick();
    setActiveBook(book);
    setPageIndex(0);
    const firstPage = book.pages[0];
    setNotice(`正在阅读《${book.title}》第 1 页`);
    speak(`《${book.title}》。${firstPage.voiceText}`, speechOptions);
  };

  const turnPage = async (delta: number) => {
    if (!activeBook) return;
    const next = pageIndex + delta;
    if (next < 0) return;
    if (next >= activeBook.pages.length) {
      playCelebrate();
      const res = await markBookCompleted(activeBook.id, activeBook.title);
      setNotice(res.message);
      speak(res.message, speechOptions);
      setActiveBook(null);
      setPageIndex(0);
      return;
    }
    playClick();
    setPageIndex(next);
    const p = activeBook.pages[next];
    setNotice(`《${activeBook.title}》第 ${next + 1} / ${activeBook.pages.length} 页`);
    speak(p.voiceText, speechOptions);
  };

  const readCharCard = (c: LiteracyCharDef) => {
    playPetHappy();
    setSelectedChar(c);
    const msg = `${c.char}，${c.words[0]}、${c.words[1]}。${c.rhyme}`;
    setNotice(msg);
    speak(msg, speechOptions);
  };

  const startQuizTab = () => {
    playClick();
    setTab('quiz');
    const round = pickQuizRound();
    setQuizRound(round);
    const prompt = `请帮我找到「${round.target.char}」，${round.target.words[0]}的${round.target.char}！`;
    setNotice(prompt);
    speak(prompt, speechOptions);
  };

  const handleQuizPick = async (choice: LiteracyCharDef) => {
    if (choice.id !== quizRound.target.id) {
      playErrorSoft();
      const hint = `这是「${choice.char}」（${choice.words[0]}），再找找「${quizRound.target.char}」（${quizRound.target.words[0]}）吧！`;
      setNotice(hint);
      speak(hint, speechOptions);
      return;
    }

    playCelebrate();
    await markCharMastered(choice.id);
    const nextStreak = quizStreak + 1;
    let feedback: string;
    if (nextStreak >= 3) {
      setQuizStreak(0);
      const res = await claimStudyStarReward('听音找字小能手');
      feedback = res.message;
    } else {
      setQuizStreak(nextStreak);
      feedback = `找对啦！就是「${choice.char}」（${choice.words[0]}）！连对 ${nextStreak} / 3 题啦！`;
    }
    setNotice(feedback);
    const nextRound = pickQuizRound();
    setQuizRound(nextRound);
    // Let the feedback finish before the next prompt, even at slow playback rates.
    speak(`${feedback}下一题，请找到「${nextRound.target.char}」，${nextRound.target.words[0]}的${nextRound.target.char}！`, speechOptions);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#3E2C1C]/55 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="童话绘本小书架"
    >
      <div className="flex max-h-[94%] w-full max-w-[860px] flex-col overflow-hidden rounded-[36px] border-4 border-indigo-200 bg-[#FFFDF7] text-[#5B4636] shadow-[0_14px_0_0_rgba(92,84,142,0.32)]">
        {/* 顶部标题 */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-indigo-100 bg-indigo-50 px-5 py-3">
          <div className="flex items-center gap-2.5">
            <span className="text-4xl" aria-hidden="true">📚</span>
            <div>
              <h2 className="text-2xl font-black text-[#423B72]">童话绘本小书架 · 故事与识字</h2>
              <p className="text-xs font-bold text-[#6E67A3]">
                已读完 {completedBooks.length}/{STORY_BOOKS.length} 本绘本 · 已点亮 {masteredChars.length}/{LITERACY_CHARS.length} 个字宝宝
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              playClick();
              stopSpeaking();
              onClose();
            }}
            aria-label="关闭童话绘本小书架"
            className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-indigo-200 bg-white text-2xl font-black text-indigo-600 active:translate-y-[2px]"
          >
            ✕
          </button>
        </div>

        {/* 三馆切换 */}
        <div className="flex gap-2 border-b border-warm-100 bg-[#FFF8EE] px-4 py-2">
          <button
            type="button"
            aria-pressed={tab === 'books'}
            onClick={() => {
              playClick();
              stopSpeaking();
              setTab('books');
              setActiveBook(null);
            }}
            className={`flex min-h-[56px] flex-1 items-center justify-center rounded-full border-2 px-3 text-base font-extrabold active:translate-y-[2px] ${
              tab === 'books'
                ? 'border-indigo-400 bg-indigo-200 text-indigo-950'
                : 'border-warm-200 bg-white text-[#8A6A4A]'
            }`}
          >
            📖 童话绘本馆
          </button>
          <button
            type="button"
            aria-pressed={tab === 'chars'}
            onClick={() => {
              playClick();
              stopSpeaking();
              setTab('chars');
              setActiveBook(null);
            }}
            className={`flex min-h-[56px] flex-1 items-center justify-center rounded-full border-2 px-3 text-base font-extrabold active:translate-y-[2px] ${
              tab === 'chars'
                ? 'border-rose-400 bg-rose-200 text-rose-950'
                : 'border-warm-200 bg-white text-[#8A6A4A]'
            }`}
          >
            🔤 识字字宝宝
          </button>
          <button
            type="button"
            aria-pressed={tab === 'quiz'}
            onClick={startQuizTab}
            className={`flex min-h-[56px] flex-1 items-center justify-center rounded-full border-2 px-3 text-base font-extrabold active:translate-y-[2px] ${
              tab === 'quiz'
                ? 'border-emerald-400 bg-emerald-200 text-emerald-950'
                : 'border-warm-200 bg-white text-[#8A6A4A]'
            }`}
          >
            🎧 听音找字（{quizStreak}/3）
          </button>
        </div>

        {/* 语音气泡提示 */}
        <div className="mx-4 mt-2.5 rounded-3xl border-2 border-amber-200 bg-amber-50 px-4 py-2 text-sm font-extrabold text-amber-900">
          ✨ {notice}
        </div>

        {/* 主内容区 */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {tab === 'books' && activeBook ? (
            /* 正在阅读单本绘本 */
            (() => {
              const page = activeBook.pages[pageIndex];
              const isLast = pageIndex === activeBook.pages.length - 1;
              return (
                <div className="flex flex-col gap-3">
                  <div
                    className="flex flex-col items-center rounded-[32px] border-4 border-white px-6 py-6 text-center shadow-md"
                    style={{
                      background: `linear-gradient(135deg, ${page.bgFrom}, ${page.bgTo})`,
                    }}
                  >
                    <div className="flex items-center gap-4 text-6xl sm:text-7xl">
                      {page.sceneIcons.map((ico, i) => (
                        <span key={i} className="drop-shadow-sm">
                          {ico}
                        </span>
                      ))}
                    </div>
                    <h3 className="mt-4 text-2xl font-black text-[#5B3A29]">
                      {page.headline}
                    </h3>
                    <p className="mt-2 max-w-[580px] text-lg font-extrabold leading-relaxed text-[#6B4E3D]">
                      {page.text}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        speak(page.voiceText, speechOptions);
                      }}
                      className="mt-4 min-h-[56px] rounded-full border-2 border-amber-300 bg-white px-6 text-base font-black text-amber-800 active:translate-y-[2px]"
                    >
                      🔊 再听一遍这一页
                    </button>
                  </div>

                  {/* 翻页控制栏 */}
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        if (pageIndex === 0) {
                          playClick();
                          setActiveBook(null);
                        } else {
                          void turnPage(-1);
                        }
                      }}
                      className="min-h-[64px] rounded-full border-2 border-warm-200 bg-white px-6 text-lg font-black text-[#6B4A2B] active:translate-y-[2px]"
                    >
                      {pageIndex === 0 ? '📚 返回书架' : '⬅️ 上一页'}
                    </button>
                    <span className="text-base font-black text-[#8A6A4A]">
                      第 {pageIndex + 1} / {activeBook.pages.length} 页
                    </span>
                    <button
                      type="button"
                      onClick={() => void turnPage(1)}
                      className={`min-h-[64px] rounded-full px-7 text-lg font-black text-white active:translate-y-[2px] ${
                        isLast
                          ? 'bg-emerald-500 shadow-[0_5px_0_0_#2F855A]'
                          : 'bg-indigo-500 shadow-[0_5px_0_0_#3F3D8F]'
                      }`}
                    >
                      {isLast ? '🌟 读完打卡！' : '下一页 ➡️'}
                    </button>
                  </div>
                </div>
              );
            })()
          ) : tab === 'books' ? (
            /* 绘本封面墙 */
            <div className="grid gap-3 sm:grid-cols-2">
              {STORY_BOOKS.map((book) => {
                const done = completedBooks.includes(book.id);
                return (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => openBook(book)}
                    style={{ backgroundColor: book.themeColor }}
                    className="flex min-h-[126px] items-center gap-4 rounded-[28px] border-2 border-white p-4 text-left shadow-sm active:translate-y-[2px]"
                  >
                    <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl bg-white text-5xl shadow-inner">
                      {book.coverIcon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-extrabold text-indigo-700">
                          {book.badge}
                        </span>
                        {done && (
                          <span className="rounded-full bg-emerald-500 px-2.5 py-0.5 text-xs font-black text-white">
                            ✅ 已读完
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 text-xl font-black text-[#5B3A29]">{book.title}</h3>
                      <p className="mt-1 text-xs font-extrabold text-[#8A6150]">
                        共 {book.pages.length} 页 · 点我开始听有声故事 →
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : tab === 'chars' ? (
            /* 识字字宝宝馆 */
            <div className="grid gap-4 sm:grid-cols-[1fr_270px]">
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {LITERACY_CATEGORY_META.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        playClick();
                        setCharCat(cat.id);
                        const first = LITERACY_CHARS.find((c) => c.category === cat.id);
                        if (first) setSelectedChar(first);
                      }}
                      className={`min-h-[48px] rounded-full border-2 px-3.5 text-sm font-extrabold ${
                        charCat === cat.id
                          ? 'border-rose-400 bg-rose-200 text-rose-950'
                          : 'border-warm-200 bg-white text-[#8A6A4A]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {filteredChars.map((c) => {
                    const active = selectedChar.id === c.id;
                    const mastered = masteredChars.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => readCharCard(c)}
                        style={{ backgroundColor: c.accentColor }}
                        className={`relative flex min-h-[104px] flex-col items-center justify-center rounded-3xl border-3 p-2 active:translate-y-[2px] ${
                          active ? 'border-rose-500 ring-2 ring-rose-300' : 'border-white'
                        }`}
                      >
                        {mastered && (
                          <span className="absolute right-2 top-1.5 text-sm" title="已掌握">
                            ⭐
                          </span>
                        )}
                        <span className="text-xs font-extrabold text-[#8A6150]">{c.pinyin}</span>
                        <span className="text-4xl font-black text-[#4B3226]">{c.char}</span>
                        <span className="mt-0.5 text-xs font-bold text-[#7A5745]">
                          {c.icon} {c.words[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 右侧大号田字格详情卡 */}
              <div
                className="flex flex-col items-center justify-between rounded-[30px] border-2 border-rose-200 p-4 text-center"
                style={{ backgroundColor: selectedChar.accentColor }}
              >
                <div className="text-base font-black text-rose-700">{selectedChar.pinyin}</div>
                <div className="relative my-2 flex h-36 w-36 items-center justify-center rounded-3xl border-4 border-rose-300 bg-white shadow-inner">
                  <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t-2 border-dashed border-rose-200" />
                  <div className="pointer-events-none absolute inset-y-0 left-1/2 border-l-2 border-dashed border-rose-200" />
                  <span className="relative text-7xl font-black text-[#4B3226]">
                    {selectedChar.char}
                  </span>
                </div>
                <div className="text-3xl">{selectedChar.icon}</div>
                <div className="mt-1 flex gap-2">
                  {selectedChar.words.map((w) => (
                    <span
                      key={w}
                      className="rounded-full bg-white/95 px-3 py-1 text-base font-black text-[#5B3A29]"
                    >
                      {w}
                    </span>
                  ))}
                </div>
                <p className="mt-2 rounded-2xl bg-white/85 px-3 py-2 text-sm font-extrabold text-[#6B4A2B]">
                  {selectedChar.rhyme}
                </p>
                <button
                  type="button"
                  onClick={() => readCharCard(selectedChar)}
                  className="mt-3 min-h-[56px] w-full rounded-full bg-rose-500 text-base font-black text-white shadow-[0_4px_0_0_#C2415E] active:translate-y-[2px]"
                >
                  🔊 跟我一起读
                </button>
              </div>
            </div>
          ) : (
            /* 听音找字小游戏 */
            <div className="flex flex-col items-center gap-4">
              <div className="flex w-full flex-col items-center rounded-[30px] border-2 border-emerald-200 bg-emerald-50/80 p-5 text-center">
                <span className="text-5xl">{quizRound.target.icon}</span>
                <p className="mt-2 text-xl font-black text-emerald-950">
                  请找出「{quizRound.target.words[0]}」里的那个字宝宝！
                </p>
                <button
                  type="button"
                  onClick={() =>
                    speak(
                      `请帮我找到「${quizRound.target.char}」，${quizRound.target.words[0]}的${quizRound.target.char}！`,
                      speechOptions,
                    )
                  }
                  className="mt-3 min-h-[56px] rounded-full border-2 border-emerald-400 bg-white px-6 text-base font-black text-emerald-800 active:translate-y-[2px]"
                >
                  🔊 再听一遍读音
                </button>
              </div>
              <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4">
                {quizRound.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => void handleQuizPick(opt)}
                    style={{ backgroundColor: opt.accentColor }}
                    className="flex min-h-[124px] flex-col items-center justify-center rounded-[28px] border-4 border-white shadow-sm active:translate-y-[2px]"
                  >
                    <span className="text-6xl font-black text-[#4B3226]">{opt.char}</span>
                    <span className="mt-1 text-sm font-extrabold text-[#7A5745]">{opt.pinyin}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
