/**
 * 暖阳童话庄园 · 家长端 PIN 门禁弹窗
 * - 首次使用（pinHash === null）：设置 4 位数字 PIN + 确认 PIN + 安全问题与答案，调用 setupParentPin 后直接进入家长端；
 * - 已设置 PIN：大号 0~9 数字键盘 + 4 个密码圆点，输满 4 位自动 verifyParentPin，通过后 setParentModeOpen(true)；
 * - 「忘记密码？」：展示安全问题，输入答案与新 4 位 PIN 调用 resetParentPinWithAnswer 纯本地找回。
 */
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { playClick, playCoin, playErrorSoft } from '../../utils/sound';

type PinMode = 'verify' | 'setup' | 'forgot';

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const INPUT_CLS =
  'h-14 w-full rounded-2xl border-2 border-warm-200 bg-white px-4 text-lg font-extrabold tracking-widest text-[#5B4636] outline-none focus:border-warm-400';

function onlyDigits(value: string, maxLength: number): string {
  return value.replace(/\D/g, '').slice(0, maxLength);
}

export function PinGateModal({
  onClose,
  onVerified,
}: {
  onClose: () => void;
  onVerified?: () => void;
}) {
  const parentSettings = useGameStore((s) => s.parentSettings);
  const setupParentPin = useGameStore((s) => s.setupParentPin);
  const verifyParentPin = useGameStore((s) => s.verifyParentPin);
  const resetParentPinWithAnswer = useGameStore((s) => s.resetParentPinWithAnswer);
  const setParentModeOpen = useGameStore((s) => s.setParentModeOpen);

  const [mode, setMode] = useState<PinMode>(parentSettings.pinHash ? 'verify' : 'setup');
  const [info, setInfo] = useState('');
  const [error, setError] = useState('');

  // 验证模式
  const [pin, setPin] = useState('');

  // 首次设置模式
  const [setupPin, setSetupPin] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [setupQuestion, setSetupQuestion] = useState(
    parentSettings.securityQuestion || '妈妈的出生年份（4位数字）',
  );
  const [setupAnswer, setSetupAnswer] = useState('');

  // 忘记密码模式
  const [answer, setAnswer] = useState('');
  const [newPin, setNewPin] = useState('');
  const [newPinConfirm, setNewPinConfirm] = useState('');

  const [submitting, setSubmitting] = useState(false);

  const enterParentMode = () => {
    if (onVerified) {
      onVerified();
    } else {
      setParentModeOpen(true);
    }
    onClose();
  };

  const handleDigit = (digit: string) => {
    if (!/^\d$/.test(digit)) return;
    playClick();
    setError('');
    const next = (pin + digit).slice(0, 4);
    if (next.length < 4) {
      setPin(next);
      return;
    }
    if (verifyParentPin(next)) {
      playCoin();
      setPin('');
      enterParentMode();
    } else {
      playErrorSoft();
      setPin('');
      setError('密码不对哦，再想一想～');
    }
  };

  const handleBackspace = () => {
    playClick();
    setError('');
    setPin((prev) => prev.slice(0, -1));
  };

  // 桌面端调试友好：验证模式支持键盘数字 / 退格 / Esc
  useEffect(() => {
    if (mode !== 'verify') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (/^\d$/.test(event.key)) {
        handleDigit(event.key);
      } else if (event.key === 'Backspace') {
        handleBackspace();
      } else if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const switchMode = (nextMode: PinMode) => {
    playClick();
    setMode(nextMode);
    setError('');
    setInfo('');
    setPin('');
  };

  const handleSetupSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!/^\d{4}$/.test(setupPin)) {
      setError('请输入 4 位数字密码');
      return;
    }
    if (setupPin !== setupConfirm) {
      setError('两次输入的密码不一样哦，请再检查一下');
      return;
    }
    if (!setupQuestion.trim() || !setupAnswer.trim()) {
      setError('请填写安全问题与答案，方便忘记密码时本地找回');
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await setupParentPin(setupPin, setupQuestion, setupAnswer);
      if (!res.ok) {
        playErrorSoft();
        setError(res.message);
        return;
      }
      playCoin();
      enterParentMode();
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!answer.trim()) {
      setError('请填写安全问题答案');
      return;
    }
    if (!/^\d{4}$/.test(newPin)) {
      setError('新密码必须是 4 位数字');
      return;
    }
    if (newPin !== newPinConfirm) {
      setError('两次输入的新密码不一样哦');
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await resetParentPinWithAnswer(answer, newPin);
      if (!res.ok) {
        playErrorSoft();
        setError(res.message);
        return;
      }
      playCoin();
      setAnswer('');
      setNewPin('');
      setNewPinConfirm('');
      setPin('');
      setMode('verify');
      setInfo('密码已重置成功！请用新密码解锁家长端～');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#3E2C1C]/60 p-3"
      role="dialog"
      aria-modal="true"
      aria-label="家长门禁"
    >
      <div className="max-h-[94%] w-full max-w-[520px] overflow-y-auto overscroll-contain rounded-[34px] border-4 border-warm-200 bg-[#FFFDF7] p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-2xl font-black text-[#5B4636]">
            {mode === 'setup'
              ? '🔐 首次设置家长密码'
              : mode === 'forgot'
                ? '🔑 找回家长密码'
                : '🔒 家长验证'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭家长验证"
            className="inline-flex h-12 min-w-[48px] items-center justify-center rounded-full border-2 border-warm-200 bg-white px-3 text-sm font-extrabold text-[#8A6A4A]"
          >
            ✕ 关闭
          </button>
        </div>

        {info ? (
          <div className="mb-3 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-extrabold text-emerald-700">
            {info}
          </div>
        ) : null}

        {error ? (
          <div className="mb-3 rounded-2xl border-2 border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-extrabold text-rose-600">
            {error}
          </div>
        ) : null}

        {mode === 'verify' ? (
          <div>
            <p className="text-center text-sm font-bold text-[#A08060]">
              请输入 4 位家长密码，保护孩子的小小世界
            </p>
            <div className="my-4 flex justify-center gap-5" aria-label={`已输入 ${pin.length} 位`}>
              {[0, 1, 2, 3].map((index) => (
                <span
                  key={index}
                  className={`h-5 w-5 rounded-full border-2 ${
                    index < pin.length
                      ? 'border-warm-500 bg-warm-500'
                      : 'border-warm-300 bg-white'
                  }`}
                />
              ))}
            </div>

            <div className="mx-auto grid max-w-[360px] grid-cols-3 gap-2.5">
              {KEYPAD_DIGITS.map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleDigit(digit)}
                  className="flex min-h-[64px] items-center justify-center rounded-2xl border-2 border-warm-200 bg-white text-2xl font-black text-[#5B4636] shadow-[0_3px_0_0_#EBD9BE] active:translate-y-[2px] active:shadow-none"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                onClick={() => switchMode('forgot')}
                className="flex min-h-[64px] items-center justify-center rounded-2xl border-2 border-warm-200 bg-warm-50 px-1 text-sm font-extrabold text-[#8A6A4A]"
              >
                忘记密码？
              </button>
              <button
                type="button"
                onClick={() => handleDigit('0')}
                className="flex min-h-[64px] items-center justify-center rounded-2xl border-2 border-warm-200 bg-white text-2xl font-black text-[#5B4636] shadow-[0_3px_0_0_#EBD9BE] active:translate-y-[2px] active:shadow-none"
              >
                0
              </button>
              <button
                type="button"
                onClick={handleBackspace}
                aria-label="删除一位密码"
                className="flex min-h-[64px] items-center justify-center rounded-2xl border-2 border-warm-200 bg-warm-50 text-base font-extrabold text-[#8A6A4A] active:translate-y-[2px]"
              >
                ⌫ 删除
              </button>
            </div>
          </div>
        ) : null}

        {mode === 'setup' ? (
          <form onSubmit={(event) => void handleSetupSubmit(event)} className="space-y-3">
            <p className="text-sm font-bold text-[#A08060]">
              第一次进入家长端，先设置一个只有爸爸妈妈知道的 4 位数字密码吧。密码只保存在本机，不会上传网络。
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">
                  4 位数字密码
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={4}
                  value={setupPin}
                  onChange={(event) => setSetupPin(onlyDigits(event.target.value, 4))}
                  className={INPUT_CLS}
                  placeholder="••••"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">
                  再输一次确认密码
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={4}
                  value={setupConfirm}
                  onChange={(event) => setSetupConfirm(onlyDigits(event.target.value, 4))}
                  className={INPUT_CLS}
                  placeholder="••••"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">安全问题</label>
              <input
                type="text"
                value={setupQuestion}
                onChange={(event) => setSetupQuestion(event.target.value)}
                className={`${INPUT_CLS} tracking-normal`}
                placeholder="例如：妈妈的出生年份（4位数字）"
                maxLength={40}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">安全问题答案</label>
              <input
                type="text"
                value={setupAnswer}
                onChange={(event) => setSetupAnswer(event.target.value)}
                className={`${INPUT_CLS} tracking-normal`}
                placeholder="只有爸爸妈妈知道答案哦"
                maxLength={40}
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[56px] items-center justify-center rounded-full border-2 border-warm-200 bg-white px-5 text-base font-extrabold text-[#8A6A4A]"
              >
                先不了
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[56px] items-center justify-center rounded-full bg-[#E8933A] px-6 text-lg font-extrabold text-white shadow-[0_4px_0_0_#C97A2B] active:translate-y-[2px] disabled:opacity-50"
              >
                {submitting ? '设置中…' : '完成设置并进入家长端'}
              </button>
            </div>
          </form>
        ) : null}

        {mode === 'forgot' ? (
          <form onSubmit={(event) => void handleResetSubmit(event)} className="space-y-3">
            <div className="rounded-2xl border-2 border-sky-200 bg-sky-50 px-4 py-3">
              <p className="text-xs font-extrabold text-sky-600">当前安全问题</p>
              <p className="mt-1 text-base font-extrabold text-[#5B4636]">
                {parentSettings.securityQuestion || '（尚未设置安全问题）'}
              </p>
            </div>
            <div>
              <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">安全问题答案</label>
              <input
                type="text"
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                className={`${INPUT_CLS} tracking-normal`}
                placeholder="请输入当初设置的安全问题答案"
                maxLength={40}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">新的 4 位密码</label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={4}
                  value={newPin}
                  onChange={(event) => setNewPin(onlyDigits(event.target.value, 4))}
                  className={INPUT_CLS}
                  placeholder="••••"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">确认新密码</label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={4}
                  value={newPinConfirm}
                  onChange={(event) => setNewPinConfirm(onlyDigits(event.target.value, 4))}
                  className={INPUT_CLS}
                  placeholder="••••"
                />
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => switchMode('verify')}
                className="inline-flex min-h-[56px] items-center justify-center rounded-full border-2 border-warm-200 bg-white px-5 text-base font-extrabold text-[#8A6A4A]"
              >
                ← 返回输入密码
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[56px] items-center justify-center rounded-full bg-[#E8933A] px-6 text-lg font-extrabold text-white shadow-[0_4px_0_0_#C97A2B] active:translate-y-[2px] disabled:opacity-50"
              >
                {submitting ? '验证中…' : '重置家长密码'}
              </button>
            </div>
          </form>
        ) : null}
      </div>
    </div>
  );
}
