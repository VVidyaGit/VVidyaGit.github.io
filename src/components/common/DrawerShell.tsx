/**
 * 暖阳童话庄园 · 儿童端统一底部抽屉浮层外壳
 * 纯色面板让暂停的 3D 背景保持静止，避免实时模糊。
 */
import { StoryIcon } from './StoryIcon';
import type { ActiveDrawer } from '../../types/game';
import type { ReactNode } from 'react';

export interface DrawerShellProps {
  section: Exclude<ActiveDrawer, null>;
  title: string;
  subtitle?: string;
  headerExtra?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

export function DrawerShell({ section, title, subtitle, headerExtra, onClose, children }: DrawerShellProps) {
  return (
    <div
      className="story-shade absolute inset-0 z-40 flex flex-col"
      role="presentation"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-section={section}
        className="story-drawer"
      >
        <header className="story-heading">
          <div className="flex min-w-0 items-center gap-3">
            <div className="section-seal">
              <StoryIcon name={section} size={48} />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-2xl font-extrabold text-[#6B4A2B]">{title}</h2>
              {subtitle ? <p className="truncate text-sm font-semibold text-[#A08060]">{subtitle}</p> : null}
            </div>
          </div>
          <div className="heading-actions flex shrink-0 items-center gap-3">
            {headerExtra}
            <button type="button" onClick={onClose} aria-label="收起面板" className="paper-close">
              <span aria-hidden="true">×</span> 收起
            </button>
          </div>
        </header>
        <div className="story-body" style={{ WebkitOverflowScrolling: 'touch' }}>
          {children}
        </div>
      </section>
    </div>
  );
}
