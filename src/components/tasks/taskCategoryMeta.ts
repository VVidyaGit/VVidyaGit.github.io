/**
 * 暖阳童话庄园 · 六大任务分类的展示元信息（图标 / 中文名 / 进度条配色）
 * 供孩子端任务筛选、家长端任务管理、审核与统计看板共用。
 */
import type { TaskCategory } from '../../types/game';

export interface TaskCategoryMeta {
  label: string;
  emoji: string;
  /** 统计横向进度条配色（Tailwind 完整类名，便于 JIT 扫描） */
  barClass: string;
}

export const TASK_CATEGORY_ORDER: TaskCategory[] = [
  'literacy',
  'math',
  'english',
  'sports',
  'logic',
  'habit',
];

export const TASK_CATEGORY_META: Record<TaskCategory, TaskCategoryMeta> = {
  literacy: { label: '识字', emoji: '📖', barClass: 'bg-amber-400' },
  math: { label: '算术', emoji: '🔢', barClass: 'bg-sky-400' },
  english: { label: '英语', emoji: '🔤', barClass: 'bg-violet-400' },
  sports: { label: '运动', emoji: '🏃', barClass: 'bg-emerald-400' },
  logic: { label: '逻辑', emoji: '🧩', barClass: 'bg-rose-400' },
  habit: { label: '好习惯', emoji: '🌟', barClass: 'bg-orange-300' },
};
