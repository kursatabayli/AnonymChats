import { onUnmounted, watch, type Ref } from 'vue';

export function useSwipeToReply(
  containerRef: Ref<HTMLElement | null>,
  onSwipeReply: (index: number) => void,
): void {
  const THRESHOLD = 40;
  const MAX_OFFSET = 56;

  let activeRow: HTMLElement | null = null;
  let activeBubble: HTMLElement | null = null;
  let startX = 0;
  let startY = 0;
  let isOwn = false;
  let locked: 'horizontal' | 'vertical' | null = null;
  let currentOffset = 0;
  let vibrated = false;
  let attachedEl: HTMLElement | null = null;

  const resetVisuals = () => {
    if (activeBubble) {
      activeBubble.style.transition = 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)';
      activeBubble.style.transform = 'translateX(0px)';
    }
    if (activeRow) {
      activeRow.classList.remove('swiping', 'swipe-ready');
    }
    activeRow = null;
    activeBubble = null;
    locked = null;
    currentOffset = 0;
    vibrated = false;
  };

  const onTouchStart = (e: TouchEvent) => {
    if (e.touches.length !== 1) return;
    const target = e.target as HTMLElement | null;
    const row = target?.closest<HTMLElement>('.msg-row[data-msg-index]');
    if (!row) return;
    const bubble = row.querySelector<HTMLElement>('.msg-bubble');
    if (!bubble) return;

    activeRow = row;
    activeBubble = bubble;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    isOwn = row.classList.contains('own');
    locked = null;
    currentOffset = 0;
    vibrated = false;
  };

  const onTouchMove = (e: TouchEvent) => {
    if (!activeRow || !activeBubble || e.touches.length !== 1) return;

    const dx = e.touches[0].clientX - startX;
    const dy = e.touches[0].clientY - startY;

    if (locked === null) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        locked = 'vertical';
        return;
      }

      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        const inward = isOwn ? dx < 0 : dx > 0;
        if (!inward) {
          locked = 'vertical';
          return;
        }
        locked = 'horizontal';
        activeBubble.style.transition = 'none';
        activeRow.classList.add('swiping');
      } else {
        return;
      }
    }

    if (locked !== 'horizontal') return;

    const raw = isOwn ? Math.min(0, dx) : Math.max(0, dx);
    const abs = Math.abs(raw);
    const damped = Math.min(MAX_OFFSET, abs * 0.65);
    currentOffset = isOwn ? -damped : damped;

    activeBubble.style.transform = `translateX(${currentOffset}px)`;

    if (damped >= THRESHOLD) {
      activeRow.classList.add('swipe-ready');
      if (!vibrated) {
        vibrated = true;
        navigator.vibrate?.(10);
      }
    } else {
      activeRow.classList.remove('swipe-ready');
    }
  };

  const onTouchEnd = () => {
    if (!activeRow) return;
    const row = activeRow;
    const shouldReply = locked === 'horizontal' && Math.abs(currentOffset) >= THRESHOLD;
    resetVisuals();

    if (shouldReply) {
      const index = Number.parseInt(row.dataset.msgIndex ?? '', 10);
      if (!Number.isNaN(index)) {
        onSwipeReply(index);
      }
    }
  };

  const detach = () => {
    if (!attachedEl) return;
    attachedEl.removeEventListener('touchstart', onTouchStart);
    attachedEl.removeEventListener('touchmove', onTouchMove);
    attachedEl.removeEventListener('touchend', onTouchEnd);
    attachedEl.removeEventListener('touchcancel', onTouchEnd);
    resetVisuals();
    attachedEl = null;
  };

  const attach = (el: HTMLElement) => {
    if (attachedEl === el) return;
    detach();
    attachedEl = el;
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: true });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });
  };

  watch(
    containerRef,
    (el) => {
      if (el) {
        attach(el);
      } else {
        detach();
      }
    },
    { immediate: true },
  );

  onUnmounted(detach);
}
