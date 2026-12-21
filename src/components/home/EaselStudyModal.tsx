/**
 * 暖阳童话庄园 · Batch 11 小小画家涂鸦板（自由涂鸦 + 趣味描红 + 魔法印章 + 实时挂上 3D 画架）
 * - 画布严格采用 512×410 比例，与 3D EaselCanvas (1.239 × 0.994) 1:1 匹配零拉伸；
 * - 保存后自动持久化到 IndexedDB 并实时贴到小屋里的 3D 画架上，支持最多 8 幅画廊切换；
 * - 严守老 iPad Air 2 红线：纯 Canvas 2D + 不透明暖奶油 UI，无 backdrop-blur / 100dvh / :has()。
 */
import { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { playCelebrate, playClick, playErrorSoft, playPetHappy } from '../../utils/sound';
import { speak } from '../../utils/speech';

const CANVAS_W = 512;
const CANVAS_H = 410;
const PAPER_BG = '#FFFBF4';

const PALETTE = [
  { name: '草莓红', color: '#E85879' },
  { name: '蜜桃粉', color: '#FF9EB5' },
  { name: '暖阳橙', color: '#FA8C42' },
  { name: '鹅黄', color: '#F5C83B' },
  { name: '嫩草绿', color: '#45B874' },
  { name: '薄荷蓝', color: '#48C2C5' },
  { name: '天空蓝', color: '#4B96E8' },
  { name: '香芋紫', color: '#9B7CE8' },
  { name: '可可棕', color: '#8C5332' },
  { name: '墨水黑', color: '#3E2B26' },
];

const STAMPS = ['⭐', '❤️', '🌸', '🍓', '🌈', '🐾'] as const;

type StencilId = 'none' | 'strawberry' | 'cat' | 'house' | 'sun' | 'tulip';

const STENCILS: Array<{ id: StencilId; label: string }> = [
  { id: 'none', label: '📄 空白画纸' },
  { id: 'strawberry', label: '🍓 描大草莓' },
  { id: 'cat', label: '🐱 描萌小猫' },
  { id: 'house', label: '🏠 描小木屋' },
  { id: 'sun', label: '☀️ 描微笑太阳' },
  { id: 'tulip', label: '🌷 描郁金香' },
];

type ToolMode = 'brush' | 'eraser' | 'stamp';

function renderStencilSvg(id: StencilId) {
  const stroke = '#D2C2B4';
  const common = {
    fill: 'none',
    stroke,
    strokeWidth: 4.5,
    strokeDasharray: '10 9',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  if (id === 'strawberry') {
    return (
      <>
        <path d="M256 105 C180 105 142 170 158 245 C172 312 225 358 256 365 C287 358 340 312 354 245 C370 170 332 105 256 105 Z" {...common} />
        <path d="M196 112 L236 86 L256 116 L276 86 L316 112" {...common} />
        <line x1="256" y1="60" x2="256" y2="96" {...common} />
      </>
    );
  }
  if (id === 'cat') {
    return (
      <>
        <circle cx="256" cy="232" r="112" {...common} />
        <path d="M168 164 L154 78 L224 126" {...common} />
        <path d="M344 164 L358 78 L288 126" {...common} />
        <circle cx="218" cy="220" r="11" {...common} />
        <circle cx="294" cy="220" r="11" {...common} />
        <path d="M236 258 Q256 276 276 258" {...common} />
      </>
    );
  }
  if (id === 'house') {
    return (
      <>
        <path d="M116 205 L256 88 L396 205" {...common} />
        <rect x="150" y="205" width="212" height="156" rx="12" {...common} />
        <path d="M226 361 L226 278 Q256 254 286 278 L286 361" {...common} />
        <rect x="174" y="236" width="38" height="38" rx="6" {...common} />
        <rect x="300" y="236" width="38" height="38" rx="6" {...common} />
      </>
    );
  }
  if (id === 'sun') {
    return (
      <>
        <circle cx="256" cy="205" r="82" {...common} />
        {Array.from({ length: 10 }, (_, i) => {
          const a = (i * Math.PI * 2) / 10;
          return (
            <line
              key={i}
              x1={256 + Math.cos(a) * 102}
              y1={205 + Math.sin(a) * 102}
              x2={256 + Math.cos(a) * 138}
              y2={205 + Math.sin(a) * 138}
              {...common}
            />
          );
        })}
        <path d="M225 220 Q256 250 287 220" {...common} />
      </>
    );
  }
  if (id === 'tulip') {
    return (
      <>
        <path d="M196 155 C196 235 316 235 316 155 L292 108 L256 150 L220 108 Z" {...common} />
        <line x1="256" y1="224" x2="256" y2="352" {...common} />
        <path d="M256 305 Q195 292 178 242 Q228 248 256 305" {...common} />
        <path d="M256 305 Q317 292 334 242 Q284 248 256 305" {...common} />
      </>
    );
  }
  return null;
}

export function EaselStudyModal({ onClose }: { onClose: () => void }) {
  const profile = useGameStore((s) => s.profile);
  const inventory = useGameStore((s) => s.inventory);
  const saveEaselArtwork = useGameStore((s) => s.saveEaselArtwork);
  const selectEaselArtwork = useGameStore((s) => s.selectEaselArtwork);
  const deleteEaselArtwork = useGameStore((s) => s.deleteEaselArtwork);
  const claimStudyStarReward = useGameStore((s) => s.claimStudyStarReward);

  const speechOptions = { enabled: profile.speechEnabled, rate: profile.speechRate };
  const gallery = inventory.easelGallery ?? [];
  const activeUrl = inventory.easelArtworkDataUrl ?? null;

  const [tab, setTab] = useState<'draw' | 'gallery'>('draw');
  const [tool, setTool] = useState<ToolMode>('brush');
  const [color, setColor] = useState(PALETTE[0].color);
  const [brushSize, setBrushSize] = useState(12);
  const [stamp, setStamp] = useState<(typeof STAMPS)[number]>('⭐');
  const [stencil, setStencil] = useState<StencilId>('none');
  const [notice, setNotice] = useState('拿起彩笔自由涂鸦或盖魔法印章，画完点右下角就能挂到小屋 3D 画架上哦！');
  const [saving, setSaving] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const undoStackRef = useRef<ImageData[]>([]);
  const hasDrawnRef = useRef(false);

  const fillCleanPaper = (ctx: CanvasRenderingContext2D) => {
    ctx.save();
    ctx.fillStyle = PAPER_BG;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.restore();
  };

  // 初始化画布：若 3D 画架已有作品则自动载入方便继续添笔，否则铺干净奶油画纸
  useEffect(() => {
    if (tab !== 'draw') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    fillCleanPaper(ctx);
    if (activeUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
      };
      img.src = activeUrl;
    }
  }, [tab]);

  const pushUndo = () => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const snap = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
    undoStackRef.current.push(snap);
    if (undoStackRef.current.length > 12) undoStackRef.current.shift();
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    pushUndo();
    hasDrawnRef.current = true;

    if (tool === 'stamp') {
      playPetHappy();
      ctx.save();
      ctx.font = `${Math.round(brushSize * 3.4 + 22)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(stamp, pt.x, pt.y);
      ctx.restore();
      return;
    }

    drawingRef.current = true;
    lastPtRef.current = pt;
    ctx.save();
    ctx.fillStyle = tool === 'eraser' ? PAPER_BG : color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, (tool === 'eraser' ? brushSize * 1.5 : brushSize) / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastPtRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    const prev = lastPtRef.current;
    ctx.save();
    ctx.strokeStyle = tool === 'eraser' ? PAPER_BG : color;
    ctx.lineWidth = tool === 'eraser' ? brushSize * 1.5 : brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    ctx.restore();
    lastPtRef.current = pt;
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
    lastPtRef.current = null;
  };

  const handleUndo = () => {
    const ctx = canvasRef.current?.getContext('2d');
    const prev = undoStackRef.current.pop();
    if (!ctx || !prev) {
      playErrorSoft();
      setNotice('已经退回最开始啦！');
      return;
    }
    playClick();
    ctx.putImageData(prev, 0, 0);
  };

  const handleClear = () => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    playClick();
    pushUndo();
    fillCleanPaper(ctx);
    setNotice('换好一张干净的新画纸啦，尽情创作吧！');
  };

  const handleHangOnEasel = async () => {
    const canvas = canvasRef.current;
    if (!canvas || saving) return;
    setSaving(true);
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const stencilName = STENCILS.find((s) => s.id === stencil)?.label.slice(2).trim();
      const title =
        stencil !== 'none' && stencilName ? `${stencilName}画作` : `小小画家作品 #${gallery.length + 1}`;
      const res = await saveEaselArtwork(dataUrl, title);
      if (res.ok) {
        playCelebrate();
        const starMsg = hasDrawnRef.current ? (await claimStudyStarReward('小小画家画作')).message : res.message;
        hasDrawnRef.current = false;
        const msg = `${res.message} ${starMsg.includes('奖励') ? '还赢得了 1 颗启蒙荣誉星星！' : ''}`;
        setNotice(msg);
        speak(msg, speechOptions);
      }
    } finally {
      setSaving(false);
    }
  };

  const loadIntoCanvas = (dataUrl: string, title: string) => {
    playClick();
    setTab('draw');
    window.setTimeout(() => {
      const ctx = canvasRef.current?.getContext('2d');
      if (!ctx) return;
      fillCleanPaper(ctx);
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
        setNotice(`已经把「${title}」铺回画板啦，可以继续添颜色哦！`);
      };
      img.src = dataUrl;
    }, 30);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#3E2C1C]/55 p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="小小画家涂鸦板"
    >
      <div className="flex max-h-[96%] w-full max-w-[920px] flex-col overflow-hidden rounded-[34px] border-4 border-pink-200 bg-[#FFFDF7] text-[#5B4636] shadow-[0_14px_0_0_rgba(145,86,102,0.32)]">
        {/* 顶部栏 */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-pink-100 bg-pink-50 px-5 py-2.5">
          <div className="flex items-center gap-2.5">
            <span className="text-4xl" aria-hidden="true">🎨</span>
            <div>
              <h2 className="text-2xl font-black text-[#6B334E]">小小画家涂鸦板</h2>
              <p className="text-xs font-bold text-[#9C5C79]">
                画完点「挂到 3D 画架上」，关掉窗口就能在小屋木画架上看到你的画啦！
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playClick();
                setTab(tab === 'draw' ? 'gallery' : 'draw');
              }}
              className="min-h-[56px] rounded-full border-2 border-pink-300 bg-white px-4 text-sm font-black text-pink-700 active:translate-y-[2px]"
            >
              {tab === 'draw' ? `🖼️ 我的画廊（${gallery.length}）` : '🎨 返回画板'}
            </button>
            <button
              type="button"
              onClick={() => {
                playClick();
                onClose();
              }}
              aria-label="关闭小小画家涂鸦板"
              className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-pink-200 bg-white text-2xl font-black text-pink-600 active:translate-y-[2px]"
            >
              ✕
            </button>
          </div>
        </div>

        {/* 提示栏 */}
        <div className="mx-4 mt-2 rounded-2xl border-2 border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-extrabold text-amber-900 sm:text-sm">
          ✨ {notice}
        </div>

        {tab === 'draw' ? (
          <div className="grid min-h-0 flex-1 gap-3 overflow-y-auto p-3.5 sm:grid-cols-[1fr_268px]">
            {/* 左侧：大画板 + 虚线描红层 */}
            <div className="flex flex-col items-center justify-center">
              <div className="relative w-full max-w-[540px] overflow-hidden rounded-[26px] border-4 border-amber-300 bg-[#FFFBF4] shadow-md">
                <canvas
                  ref={canvasRef}
                  width={CANVAS_W}
                  height={CANVAS_H}
                  className="block aspect-[512/410] w-full touch-none cursor-crosshair"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                />
                {stencil !== 'none' && (
                  <svg
                    viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
                    className="pointer-events-none absolute inset-0 h-full w-full opacity-75"
                  >
                    {renderStencilSvg(stencil)}
                  </svg>
                )}
              </div>

              {/* 底部描红底图快速切换 */}
              <div className="mt-2.5 flex w-full max-w-[540px] flex-wrap justify-center gap-1.5">
                {STENCILS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      playClick();
                      setStencil(s.id);
                    }}
                    className={`min-h-[42px] rounded-full border-2 px-3 text-xs font-extrabold ${
                      stencil === s.id
                        ? 'border-amber-400 bg-amber-200 text-amber-950'
                        : 'border-warm-200 bg-white text-[#7A5745]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 右侧：童趣工具箱 */}
            <div className="flex flex-col justify-between gap-2.5 rounded-[26px] border-2 border-pink-100 bg-pink-50/60 p-3">
              {/* 模式切换 */}
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['brush', '🖍️ 画笔'],
                    ['stamp', '✨ 印章'],
                    ['eraser', '🧽 橡皮'],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      playClick();
                      setTool(m);
                    }}
                    className={`min-h-[50px] rounded-2xl border-2 text-xs font-black ${
                      tool === m
                        ? 'border-pink-400 bg-pink-200 text-pink-950'
                        : 'border-white bg-white text-[#7A5745]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* 调色盘 或 魔法印章盘 */}
              {tool === 'stamp' ? (
                <div>
                  <p className="mb-1.5 text-xs font-black text-pink-800">选一个魔法印章，点画纸就盖上！</p>
                  <div className="grid grid-cols-3 gap-2">
                    {STAMPS.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          playClick();
                          setStamp(st);
                        }}
                        className={`flex min-h-[54px] items-center justify-center rounded-2xl border-2 text-3xl ${
                          stamp === st ? 'border-pink-500 bg-white shadow-sm' : 'border-transparent bg-white/75'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <p className="mb-1.5 text-xs font-black text-pink-800">马卡龙蜡笔色</p>
                  <div className="grid grid-cols-5 gap-2">
                    {PALETTE.map((p) => (
                      <button
                        key={p.color}
                        type="button"
                        aria-label={p.name}
                        onClick={() => {
                          playClick();
                          setColor(p.color);
                          if (tool === 'eraser') setTool('brush');
                        }}
                        style={{ backgroundColor: p.color }}
                        className={`h-11 w-11 rounded-full border-3 shadow-sm ${
                          tool === 'brush' && color === p.color
                            ? 'scale-110 border-[#4B3226] ring-2 ring-white'
                            : 'border-white'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* 粗细/大小 */}
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { size: 6, label: '细笔' },
                  { size: 12, label: '中笔' },
                  { size: 22, label: '粗笔' },
                ].map((b) => (
                  <button
                    key={b.size}
                    type="button"
                    onClick={() => {
                      playClick();
                      setBrushSize(b.size);
                    }}
                    className={`min-h-[44px] rounded-xl border-2 text-xs font-black ${
                      brushSize === b.size
                        ? 'border-amber-400 bg-amber-100 text-amber-950'
                        : 'border-white bg-white text-[#7A5745]'
                    }`}
                  >
                    ● {b.label}
                  </button>
                ))}
              </div>

              {/* 撤销 & 清空 */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleUndo}
                  className="min-h-[50px] rounded-2xl border-2 border-warm-200 bg-white text-sm font-black text-[#6B4A2B] active:translate-y-[1px]"
                >
                  ↩️ 撤销一步
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className="min-h-[50px] rounded-2xl border-2 border-rose-200 bg-white text-sm font-black text-rose-600 active:translate-y-[1px]"
                >
                  🗑️ 换新画纸
                </button>
              </div>

              {/* 核心按钮：保存并挂到 3D 画架 */}
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleHangOnEasel()}
                className="flex min-h-[66px] w-full items-center justify-center rounded-full bg-gradient-to-r from-rose-400 to-pink-500 px-4 text-lg font-black text-white shadow-[0_6px_0_0_#B83B66] active:translate-y-[2px]"
              >
                🖼️ 挂到 3D 画架上！
              </button>
            </div>
          </div>
        ) : (
          /* 我的画廊 */
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-base font-black text-[#6B334E]">
                🖼️ 我的画廊（共 {gallery.length} / 8 幅）
              </p>
              {activeUrl && (
                <button
                  type="button"
                  onClick={async () => {
                    playClick();
                    const res = await selectEaselArtwork(null);
                    setNotice(res.message);
                  }}
                  className="min-h-[46px] rounded-full border-2 border-warm-200 bg-white px-4 text-xs font-black text-[#7A5745]"
                >
                  📄 3D 画架换回白纸
                </button>
              )}
            </div>
            {gallery.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-[28px] border-2 border-dashed border-pink-200 bg-white py-10 text-center">
                <span className="text-5xl">🎨</span>
                <p className="text-lg font-extrabold text-[#8A6A4A]">画廊里还没有作品呢，快去画第一幅画吧！</p>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setTab('draw');
                  }}
                  className="min-h-[60px] rounded-full bg-pink-500 px-6 text-base font-black text-white shadow-[0_4px_0_0_#B83B66]"
                >
                  去画第一幅画 →
                </button>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {gallery.map((art) => {
                  const isCurrent = activeUrl === art.dataUrl;
                  return (
                    <div
                      key={art.id}
                      className={`flex flex-col gap-2 rounded-3xl border-3 bg-white p-3 shadow-sm ${
                        isCurrent ? 'border-rose-400' : 'border-pink-100'
                      }`}
                    >
                      <img
                        src={art.dataUrl}
                        alt={art.title}
                        className="aspect-[512/410] w-full rounded-2xl border border-amber-100 object-cover"
                      />
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-sm font-black text-[#5B3A29]">{art.title}</span>
                        {isCurrent && (
                          <span className="shrink-0 rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-black text-white">
                            挂在小屋中
                          </span>
                        )}
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            playCelebrate();
                            const res = await selectEaselArtwork(art.id);
                            setNotice(res.message);
                            speak(res.message, speechOptions);
                          }}
                          className="min-h-[44px] flex-1 rounded-full bg-emerald-500 px-2 text-xs font-black text-white"
                        >
                          📌 挂上画架
                        </button>
                        <button
                          type="button"
                          onClick={() => loadIntoCanvas(art.dataUrl, art.title)}
                          className="min-h-[44px] rounded-full border-2 border-amber-200 bg-amber-50 px-3 text-xs font-black text-amber-900"
                        >
                          ✏️ 接着画
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            playClick();
                            const res = await deleteEaselArtwork(art.id);
                            setNotice(res.message);
                          }}
                          aria-label="删除画作"
                          className="min-h-[44px] rounded-full border-2 border-rose-100 bg-rose-50 px-2.5 text-xs font-black text-rose-500"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
