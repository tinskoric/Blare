// the wp8 expand collapse machine shared by every in flow dropdown
// one generation guarded driver owns the height and transform choreography
// animations run through the waapi so they play reliably everywhere
import { EXPAND_EASE as EASE, EXPAND_DUR as DUR } from '#lib/Animations/timing.js';

// keep in sync with the box border width
export const BORD = 2;

export function useExpand({ box, col, centerOnOpen, centerOnClose }) {
  let phase = $state('closed');
  let gen = 0;
  let trigH = 40;
  let anims = [];

  const isOpen = () => phase === 'opening' || phase === 'open';
  const heightOf = (el) => el?.getBoundingClientRect().height ?? 0;

  // rect relative so mid flight transforms cancel out of the measurement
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
  const stop = () => {
    for (const a of anims) { try { a.cancel(); } catch {} }
    anims = [];
  };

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
    const opts = { duration: DUR, easing: EASE, fill: 'both' };
    stop();

    let landH = trigH;
    let landY = 0;

    if (p === 'opening') {
      const boxH = heightOf(col.el) + 2 * BORD;
      const c = centerOf(centerOnOpen());
      const y0 = centeredAt(trigH, c);

      box.el.style.height = `${trigH}px`;
      col.el.style.transform = `translateY(${y0}px)`;

      anims = [
        box.el.animate([{ height: `${trigH}px` }, { height: `${boxH}px` }], opts),
        col.el.animate([{ transform: `translateY(${y0}px)` }, { transform: 'translateY(0px)' }], opts)
      ];
      landH = boxH;
      landY = 0;
    } else {
      const c = centerOf(centerOnClose());
      const y1 = centeredAt(trigH, c);
      const startH = box.el.getBoundingClientRect().height;
      const cs = getComputedStyle(col.el).transform;
      const startT = cs && cs !== 'none' ? cs : 'translateY(0px)';

      anims = [
        box.el.animate([{ height: `${startH}px` }, { height: `${trigH}px` }], opts),
        col.el.animate([{ transform: startT }, { transform: `translateY(${y1}px)` }], opts)
      ];
      landH = trigH;
      landY = y1;
    }

    const t = setTimeout(() => {
      if (!alive()) return;
      if (p === 'opening') {
        // settle onto auto height so typing can grow the box
        box.el.style.height = 'auto';
        col.el.style.transform = 'none';
      } else {
        box.el.style.height = `${landH}px`;
        col.el.style.transform = `translateY(${landY}px)`;
      }
      stop();
      phase = p === 'opening' ? 'open' : 'closed';
    }, DUR + 60);

    return () => { gen++; clearTimeout(t); };
  });

  return { get phase() { return phase; }, get trigH() { return trigH; }, isOpen, open, close };
}
