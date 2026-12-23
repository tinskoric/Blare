// the in-flow expand/collapse machine shared by every dropdown
// one generation-guarded driver owns the height and transform choreography
import { EXPAND_EASE as EASE, EXPAND_DUR as DUR } from '#lib/Animations/timing.js';

// keep in sync with the box border width
export const BORD = 2;

export function useExpand({ box, col, centerOnOpen, centerOnClose }) {
  let phase = $state('closed');
  let gen = 0;
  let trigH = 40;

  const isOpen = () => phase === 'opening' || phase === 'open';
  const heightOf = (el) => el?.getBoundingClientRect().height ?? 0;

  // rects are relative so mid-flight transforms cancel out of the measurement
  // a null row centers the column middle
  function centerOf(rowEl) {
    if (!col.el) return 0;
    if (!rowEl) return heightOf(col.el) / 2;
    const rr = rowEl.getBoundingClientRect();
    const cr = col.el.getBoundingClientRect();
    return rr.top - cr.top + rr.height / 2;
  }

  // center inside the content box so the last frame matches the trigger pixel for pixel
  const centeredAt = (h, c) => (h - 2 * BORD) / 2 - c;

  function open(h) {
    if (phase !== 'closed') return;
    trigH = h;
    phase = 'opening';
  }

  function close() {
    if (isOpen()) phase = 'closing';
  }

  $effect(() => {
    const p = phase;
    if ((p !== 'opening' && p !== 'closing') || !box.el || !col.el) return;

    const myGen = ++gen;
    const alive = () => myGen === gen;

    if (p === 'opening') {
      const boxH = heightOf(col.el) + 2 * BORD;
      const c = centerOf(centerOnOpen());
      box.el.style.transition = 'none';
      col.el.style.transition = 'none';
      box.el.style.height = `${trigH}px`;
      col.el.style.transform = `translateY(${centeredAt(trigH, c)}px)`;
      void box.el.offsetHeight;
      requestAnimationFrame(() => {
        if (!alive()) return;
        box.el.style.transition = `height ${DUR}ms ${EASE}`;
        col.el.style.transition = `transform ${DUR}ms ${EASE}`;
        box.el.style.height = `${boxH}px`;
        col.el.style.transform = 'translateY(0px)';
      });
    } else {
      const c = centerOf(centerOnClose());
      box.el.style.transition = `height ${DUR}ms ${EASE}`;
      col.el.style.transition = `transform ${DUR}ms ${EASE}`;
      box.el.style.height = `${trigH}px`;
      col.el.style.transform = `translateY(${centeredAt(trigH, c)}px)`;
    }

    const t = setTimeout(() => {
      if (!alive()) return;
      phase = p === 'opening' ? 'open' : 'closed';
    }, DUR + 60);

    return () => { gen++; clearTimeout(t); };
  });

  return { get phase() { return phase; }, get trigH() { return trigH; }, isOpen, open, close };
}
