interface Actions {
  enabled: () => boolean;
  start: (e: PointerEvent) => void;
  drag: (e: PointerEvent, dx: number, dy: number) => void;
  end: (e: PointerEvent, tap: boolean) => void;
  cancel: () => void;
  zoom: (ratio: number) => void;
  jump: () => void;
}

export function bindControls(canvas: HTMLCanvasElement, actions: Actions) {
  const keys = new Set<string>();
  const pointers = new Map<number, PointerEvent>();
  let start: PointerEvent | null = null;
  let moved = false;
  function reset() {
    pointers.clear();
    keys.clear();
    start = null;
    actions.cancel();
  }
  function down(e: PointerEvent) {
    if (!actions.enabled() || e.button !== 0 || pointers.size >= 2) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    if (pointers.size === 1) {
      start = e;
      moved = false;
      actions.start(e);
    } else {
      start = null;
      actions.cancel();
    }
  }
  function distance() {
    const [a, b] = Array.from(pointers.values());
    return Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY));
  }
  function move(e: PointerEvent) {
    const last = pointers.get(e.pointerId);
    if (!last) return;
    if (!actions.enabled()) {
      reset();
      return;
    }
    if (pointers.size === 2) {
      const before = distance();
      pointers.set(e.pointerId, e);
      actions.zoom(before / distance());
    } else if (start && (moved || Math.hypot(start.clientX - e.clientX, start.clientY - e.clientY) >= 8)) {
      moved = true;
      pointers.set(e.pointerId, e);
      actions.drag(e, e.clientX - last.clientX, e.clientY - last.clientY);
    }
  }
  function up(e: PointerEvent) {
    if (!pointers.has(e.pointerId)) return;
    if (start && actions.enabled()) {
      move(e);
      actions.end(e, !moved);
    }
    pointers.delete(e.pointerId);
    start = null;
  }
  function wheel(e: WheelEvent) {
    if (!actions.enabled()) return;
    e.preventDefault();
    actions.zoom(Math.exp(Math.sign(e.deltaY) * Math.min(0.24, Math.abs(e.deltaY) * 0.0015)));
  }
  function keydown(e: KeyboardEvent) {
    if (
      !actions.enabled() ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      !/^(Key[WASD]|Arrow(Up|Down|Left|Right)|Space)$/.test(e.code)
    )
      return;
    if (e.target instanceof HTMLElement && e.target.closest('input,textarea,select,[contenteditable=true]'))
      return;
    e.preventDefault();
    if (e.code === 'Space' && !e.repeat) actions.jump();
    keys.add(e.code);
  }
  function keyup(e: KeyboardEvent) {
    keys.delete(e.code);
  }
  function cancel(e: PointerEvent) {
    if (pointers.has(e.pointerId)) reset();
  }
  // pointerup 可能会立即显示抽屉。阻止随后合成的鼠标点击落在刚出现的按钮上。
  function preventTouchClick(e: TouchEvent) {
    if (e.cancelable) e.preventDefault();
  }
  canvas.addEventListener('touchend', preventTouchClick, { passive: false });
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('lostpointercapture', cancel);
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('wheel', wheel, { passive: false });
  window.addEventListener('keydown', keydown);
  window.addEventListener('keyup', keyup);
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', reset);
  function dispose() {
    canvas.removeEventListener('touchend', preventTouchClick);
    canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', up);
    canvas.removeEventListener('pointercancel', cancel);
    canvas.removeEventListener('lostpointercapture', cancel);
    canvas.removeEventListener('wheel', wheel);
    window.removeEventListener('keydown', keydown);
    window.removeEventListener('keyup', keyup);
    window.removeEventListener('blur', reset);
    document.removeEventListener('visibilitychange', reset);
  }
  return { keys, reset, dispose };
}
