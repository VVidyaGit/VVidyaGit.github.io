/**
 * 暖阳童话庄园 · 防误触长按确认按钮
 * ============================================================================
 * - 面向 4~6 岁儿童：涉及金币消费、现实奖励兑换、清空房间等敏感操作时使用；
 * - 按住按钮，暖阳进度填满（默认 800ms）后触发 onConfirm()；
 * - 短点松手触发 onShortTap?.()（用于语音提示“长按一下就能确认哦！”）；
 * - 手指拖动超过阈值 / 移出按钮 / 被打断时取消，防止拖拽误触发；
 * - 同时兼容 Pointer Events 与老 iPad Safari 15 的触摸事件。
 * ============================================================================
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';

export interface HoldConfirmButtonProps {
  /** 按钮内容（大图标 + 文字） */
  children?: ReactNode;
  /** 长按进度填满后触发的确认回调 */
  onConfirm: () => void;
  /** 短点（未满 durationMs 即松手）时触发，可用于语音提示 */
  onShortTap?: () => void;
  /** 长按确认时长（毫秒），默认 800ms */
  durationMs?: number;
  /** 禁用状态 */
  disabled?: boolean;
  /** 额外样式（可覆盖尺寸 / 圆角 / 配色） */
  className?: string;
  /** 进度填充层样式（默认暖阳橙粉渐变） */
  fillClassName?: string;
  /** 无障碍标签 */
  ariaLabel?: string;
  /** 尺寸：sm=紧凑（顶栏家长锁）/ md=标准 / lg=大号庆祝按钮 */
  size?: 'sm' | 'md' | 'lg';
}

const DEFAULT_DURATION_MS = 800;
/** 手指移动超过该像素距离视为拖拽，取消长按，防误触 */
const DRAG_CANCEL_PX = 18;

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'min-h-[64px] min-w-[64px] border-2 px-4 py-2 text-base shadow-none',
  md: 'min-h-[72px] min-w-[180px] border-4 px-8 py-4 text-xl shadow-soft-btn',
  lg: 'min-h-[84px] min-w-[240px] border-4 px-10 py-5 text-2xl shadow-soft-btn',
};

interface WindowListeners {
  move: (event: PointerEvent) => void;
  up: () => void;
  cancel: () => void;
}

export function HoldConfirmButton({
  children,
  onConfirm,
  onShortTap,
  durationMs = DEFAULT_DURATION_MS,
  disabled = false,
  className = '',
  fillClassName = 'bg-gradient-to-r from-amber-300 via-orange-300 to-rose-300',
  ariaLabel,
  size = 'md',
}: HoldConfirmButtonProps) {
  const [progress, setProgress] = useState(0);

  const holdingRef = useRef(false);
  const progressRef = useRef(0);
  const startTimeRef = useRef(0);
  const startPointRef = useRef({ x: 0, y: 0 });
  const rafRef = useRef<number | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const windowListenersRef = useRef<WindowListeners | null>(null);

  const onConfirmRef = useRef(onConfirm);
  const onShortTapRef = useRef(onShortTap);
  const durationRef = useRef(durationMs);

  useEffect(() => {
    onConfirmRef.current = onConfirm;
    onShortTapRef.current = onShortTap;
    durationRef.current = durationMs;
  }, [onConfirm, onShortTap, durationMs]);

  const cancelRaf = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const clearResetTimer = useCallback(() => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  }, []);

  const cleanupWindowListeners = useCallback(() => {
    const listeners = windowListenersRef.current;
    if (!listeners) return;
    window.removeEventListener('pointermove', listeners.move);
    window.removeEventListener('pointerup', listeners.up);
    window.removeEventListener('pointercancel', listeners.cancel);
    windowListenersRef.current = null;
  }, []);

  const finishHold = useCallback(
    (cancelled: boolean) => {
      if (!holdingRef.current) return;
      holdingRef.current = false;
      cancelRaf();
      cleanupWindowListeners();

      const elapsed = performance.now() - startTimeRef.current;
      const duration = Math.max(1, durationRef.current);
      const completed = progressRef.current >= 1 || elapsed >= duration;

      progressRef.current = 0;
      setProgress(0);

      if (completed) {
        onConfirmRef.current();
        return;
      }
      // 拖拽 / 移出 / 被打断的取消不触发短点提示；只有正常松手才算短点
      if (!cancelled) {
        onShortTapRef.current?.();
      }
    },
    [cancelRaf, cleanupWindowListeners],
  );

  const startHold = useCallback(
    (clientX: number, clientY: number) => {
      if (holdingRef.current) return;
      clearResetTimer();
      cancelRaf();

      holdingRef.current = true;
      progressRef.current = 0;
      startTimeRef.current = performance.now();
      startPointRef.current = { x: clientX, y: clientY };
      setProgress(0);

      const tick = () => {
        if (!holdingRef.current) return;
        const duration = Math.max(1, durationRef.current);
        const elapsed = performance.now() - startTimeRef.current;
        const nextProgress = Math.min(1, elapsed / duration);
        progressRef.current = nextProgress;
        setProgress(nextProgress);

        if (nextProgress >= 1) {
          holdingRef.current = false;
          rafRef.current = null;
          cleanupWindowListeners();
          try {
            if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
              navigator.vibrate(30);
            }
          } catch {
            // 部分 Safari 不支持震动，忽略
          }
          onConfirmRef.current();
          // 确认完成后保留一小会儿满格进度，再平滑归零
          resetTimerRef.current = window.setTimeout(() => {
            resetTimerRef.current = null;
            if (!holdingRef.current) {
              progressRef.current = 0;
              setProgress(0);
            }
          }, 240);
          return;
        }
        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);

      const move = (event: PointerEvent) => {
        if (!holdingRef.current) return;
        const dx = event.clientX - startPointRef.current.x;
        const dy = event.clientY - startPointRef.current.y;
        if (dx * dx + dy * dy > DRAG_CANCEL_PX * DRAG_CANCEL_PX) {
          finishHold(true);
        }
      };
      const up = () => finishHold(false);
      const cancel = () => finishHold(true);

      windowListenersRef.current = { move, up, cancel };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', cancel);
    },
    [cancelRaf, cleanupWindowListeners, clearResetTimer, finishHold],
  );

  // 组件卸载时清理所有计时器与全局监听
  useEffect(() => {
    return () => {
      holdingRef.current = false;
      cancelRaf();
      cleanupWindowListeners();
      clearResetTimer();
    };
  }, [cancelRaf, cleanupWindowListeners, clearResetTimer]);

  // 外部切换为禁用状态时，立即取消进行中的长按
  useEffect(() => {
    if (disabled) {
      finishHold(true);
    }
  }, [disabled, finishHold]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (disabled) return;
    // 仅响应鼠标左键 / 触摸 / 笔
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (event.cancelable) event.preventDefault();
    startHold(event.clientX, event.clientY);
  };

  const handlePointerUp = () => {
    finishHold(false);
  };

  const handlePointerCancel = () => {
    finishHold(true);
  };

  const handlePointerLeave = (event: ReactPointerEvent<HTMLButtonElement>) => {
    // 鼠标移出按钮即取消；触摸使用隐式捕获，靠位移阈值取消
    if (event.pointerType === 'mouse') {
      finishHold(true);
    }
  };

  const percent = Math.round(progress * 100);

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={ariaLabel}
      aria-disabled={disabled}
      data-hold-progress={percent}
      className={`no-select relative inline-flex cursor-pointer items-center justify-center overflow-hidden rounded-full border-warm-300 bg-cream font-bold text-[#6B4A2B] transition-transform duration-100 active:translate-y-[2px] disabled:cursor-not-allowed disabled:opacity-50 ${
        SIZE_CLASSES[size]
      } ${disabled ? 'pointer-events-none' : ''} ${className}`}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onPointerLeave={handlePointerLeave}
      onContextMenu={(event) => event.preventDefault()}
      onDragStart={(event) => event.preventDefault()}
      onClick={(event) => event.preventDefault()}
    >
      {/* 长按进度填充层：沿按钮从左侧填满到右侧 */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 left-0 rounded-full ${fillClassName}`}
        style={{
          width: `${percent}%`,
          opacity: percent > 0 ? 0.9 : 0,
        }}
      />
      <span className="pointer-events-none relative z-10 flex items-center justify-center gap-2">
        {children}
      </span>
    </button>
  );
}
