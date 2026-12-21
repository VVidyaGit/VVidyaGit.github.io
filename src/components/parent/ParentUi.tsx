/**
 * 暖阳童话庄园 · 家长端共用小控件与样式常量
 * （家长端为高对比清爽后台风格，非儿童端 64px 触控热区约束；仍保证手指可点）
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

export interface ParentNotice {
  kind: 'success' | 'error' | 'info';
  text: string;
}

/** 短暂提示条状态：自动在 durationMs 后消失 */
export function useTransientNotice(durationMs = 4500) {
  const [notice, setNotice] = useState<ParentNotice | null>(null);
  const timerRef = useRef<number | null>(null);

  const showNotice = useCallback(
    (next: ParentNotice) => {
      setNotice(next);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        setNotice(null);
      }, durationMs);
    },
    [durationMs],
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  return { notice, showNotice };
}

export function NoticeBanner({ notice }: { notice: ParentNotice | null }) {
  if (!notice) return null;
  const cls =
    notice.kind === 'success'
      ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
      : notice.kind === 'error'
        ? 'border-rose-300 bg-rose-50 text-rose-600'
        : 'border-sky-300 bg-sky-50 text-sky-700';
  const prefix = notice.kind === 'success' ? '✅ ' : notice.kind === 'error' ? '⚠️ ' : 'ℹ️ ';
  return (
    <div className={`mb-4 rounded-2xl border-2 px-4 py-3 text-base font-extrabold ${cls}`} role="status">
      {prefix}
      {notice.text}
    </div>
  );
}

export function SectionCard({
  title,
  icon,
  right,
  children,
  className = '',
}: {
  title: string;
  icon?: string;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-[28px] border-2 border-warm-200 bg-white/95 p-4 shadow-[0_4px_0_0_#F3E2C7] ${className}`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xl font-extrabold text-[#5B4636]">
          {icon ? (
            <span className="text-2xl" aria-hidden="true">
              {icon}
            </span>
          ) : null}
          {title}
        </h3>
        {right}
      </div>
      {children}
    </section>
  );
}

export function EmptyHint({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-warm-200 bg-[#FFFDF7] px-4 py-6 text-center text-sm font-bold text-[#A08060]">
      {text}
    </div>
  );
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-9 w-16 shrink-0 items-center rounded-full border-2 transition-colors disabled:opacity-50 ${
        checked ? 'border-emerald-500 bg-emerald-400' : 'border-stone-300 bg-stone-200'
      }`}
    >
      <span
        className={`inline-block h-7 w-7 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-8' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

export const PARENT_BTN_PRIMARY =
  'inline-flex min-h-[52px] items-center justify-center gap-1.5 rounded-full bg-[#E8933A] px-5 text-base font-extrabold text-white shadow-sm active:translate-y-[2px] disabled:opacity-40';

export const PARENT_BTN_SECONDARY =
  'inline-flex min-h-[52px] items-center justify-center gap-1.5 rounded-full border-2 border-warm-300 bg-white px-4 text-base font-extrabold text-[#8A5A2B] active:translate-y-[2px] disabled:opacity-40';

export const PARENT_BTN_SUCCESS =
  'inline-flex min-h-[52px] items-center justify-center gap-1.5 rounded-full bg-emerald-500 px-5 text-base font-extrabold text-white shadow-sm active:translate-y-[2px] disabled:opacity-40';

export const PARENT_BTN_DANGER =
  'inline-flex min-h-[52px] items-center justify-center gap-1.5 rounded-full border-2 border-rose-200 bg-rose-50 px-4 text-base font-extrabold text-rose-600 active:translate-y-[2px] disabled:opacity-40';

export const PARENT_INPUT =
  'h-12 rounded-2xl border-2 border-warm-200 bg-white px-3 text-base font-bold text-[#5B4636] outline-none focus:border-warm-400';
