// the element transition vocab and the directional pane slide
import {
  EXPAND_EASE, EXPAND_DUR,
  SLIDE_EASE, SLIDE_DUR,
  SWIPE_EASE, TOAST_DUR, TICKER_DUR
} from './timing.js';

export const TRANSITIONS = ['flip', 'slide-h', 'slide-v', 'swivel'];
export const DIR_TRANSITIONS = ['slide-h', 'slide-v'];
export const VIEWER_TRANSITIONS = ['slide-h', 'slide-v'];
export const DIALOG_TRANSITIONS = ['flip', 'slide-h', 'slide-v', 'swivel'];

export const resolveTransition = (name) => (TRANSITIONS.includes(name) ? name : 'flip');
export const randomAnim = (list) => list[Math.floor(Math.random() * list.length)];

let installed = false;
export function ensureTransitionStyles() {
  if (installed || typeof document === 'undefined') { installed = true; return; }
  installed = true;
  const s = document.createElement('style');
  s.textContent = `
    :root {
      --ui-dur-expand: ${EXPAND_DUR}ms;
      --ui-dur-slide: ${SLIDE_DUR}ms;
      --ui-ease-expand: ${EXPAND_EASE};
      --ui-ease-slide: ${SLIDE_EASE};
      --ui-ease-swipe: ${SWIPE_EASE};
      --ui-dur-toast: ${TOAST_DUR}ms;
      --ui-dur-ticker: ${TICKER_DUR}ms;
    }

    /* entrances travel from --kit-from, exits to --kit-to
       distinct keyframe names so the class swap retriggers the animation */
    @keyframes kit-a {
      from { opacity: 0; transform: var(--kit-from, none); }
      to   { opacity: 1; transform: none; }
    }
    @keyframes kit-z {
      from { opacity: 1; transform: none; }
      to   { opacity: 0; transform: var(--kit-to, none); }
    }
    .kit-anim {
      animation-duration: ${SLIDE_DUR}ms;
      animation-timing-function: ${SLIDE_EASE};
      animation-fill-mode: both;
    }
    .kit-in-flip     { animation-name: kit-a; --kit-from: perspective(75rem) rotateX(-70deg); transform-origin: 50% 100%; }
    .kit-in-slide-h  { animation-name: kit-a; --kit-from: translateX(100%); }
    .kit-in-slide-v  { animation-name: kit-a; --kit-from: translateY(100%); }
    .kit-in-swivel   { animation-name: kit-a; --kit-from: perspective(75rem) rotateY(-75deg); transform-origin: 0% 50%; }
    .kit-out-flip    { animation-name: kit-z; --kit-to: perspective(75rem) rotateX(70deg); transform-origin: 50% 100%; }
    .kit-out-slide-h { animation-name: kit-z; --kit-to: translateX(-100%); }
    .kit-out-slide-v { animation-name: kit-z; --kit-to: translateY(-100%); }
    .kit-out-swivel  { animation-name: kit-z; --kit-to: perspective(75rem) rotateY(75deg); transform-origin: 100% 50%; }

    /* route change view transitions: the browser snapshots both states, we only move the root */
    ::view-transition-group(root),
    ::view-transition-image-pair(root) { animation: none; }
    ::view-transition-old(root),
    ::view-transition-new(root) {
      width: 100%; height: 100%;
      animation-duration: ${SLIDE_DUR}ms;
      animation-timing-function: ${SLIDE_EASE};
      animation-fill-mode: both;
      mix-blend-mode: normal;
    }

    html[data-vt-kind="slide-h"][data-vt-dir="fwd"]::view-transition-old(root)  { animation-name: vt-h-out-fwd; }
    html[data-vt-kind="slide-h"][data-vt-dir="fwd"]::view-transition-new(root)  { animation-name: vt-h-in-fwd; }
    html[data-vt-kind="slide-h"][data-vt-dir="back"]::view-transition-old(root) { animation-name: vt-h-out-back; }
    html[data-vt-kind="slide-h"][data-vt-dir="back"]::view-transition-new(root) { animation-name: vt-h-in-back; }
    html[data-vt-kind="slide-v"][data-vt-dir="fwd"]::view-transition-old(root)  { animation-name: vt-v-out-fwd; }
    html[data-vt-kind="slide-v"][data-vt-dir="fwd"]::view-transition-new(root)  { animation-name: vt-v-in-fwd; }
    html[data-vt-kind="slide-v"][data-vt-dir="back"]::view-transition-old(root) { animation-name: vt-v-out-back; }
    html[data-vt-kind="slide-v"][data-vt-dir="back"]::view-transition-new(root) { animation-name: vt-v-in-back; }

    @keyframes vt-h-out-fwd  { from { transform: none; }          to { transform: translateX(-100%); } }
    @keyframes vt-h-in-fwd   { from { transform: translateX(100%); } to { transform: none; } }
    @keyframes vt-h-out-back { from { transform: none; }          to { transform: translateX(100%); } }
    @keyframes vt-h-in-back  { from { transform: translateX(-100%); } to { transform: none; } }
    @keyframes vt-v-out-fwd  { from { transform: none; }          to { transform: translateY(-100%); } }
    @keyframes vt-v-in-fwd   { from { transform: translateY(100%); } to { transform: none; } }
    @keyframes vt-v-out-back { from { transform: none; }          to { transform: translateY(100%); } }
    @keyframes vt-v-in-back  { from { transform: translateY(-100%); } to { transform: none; } }
  `;
  document.head.appendChild(s);
}

// lift every clipping ancestor to visible so the sliding panes are never cut off
function liftClip(el, liftScroll) {
  const saved = [];
  let p = el?.parentElement;
  while (p && p !== document.body && p !== document.documentElement) {
    const cs = getComputedStyle(p);
    const scroll = cs.overflowX === 'auto' || cs.overflowY === 'auto'
      || cs.overflowX === 'scroll' || cs.overflowY === 'scroll';
    if (scroll && !liftScroll) break;

    if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
      saved.push({ p, ox: p.style.overflowX, oy: p.style.overflowY, top: p.scrollTop, left: p.scrollLeft });
      p.style.overflow = 'visible';
    }
    p = p.parentElement;
  }
  return () => {
    for (let i = saved.length - 1; i >= 0; i--) {
      const s = saved[i];
      s.p.style.overflowX = s.ox;
      s.p.style.overflowY = s.oy;
      s.p.scrollTop = s.top;
      s.p.scrollLeft = s.left;
    }
  };
}

// shared by the pivot and the quarto tabsets
export function slidePanes(outEl, inEl, dir, boxEl, { liftScroll = true } = {}) {
  const base = boxEl ?? inEl ?? outEl;
  const r = base.getBoundingClientRect();
  const vw = window.innerWidth;
  const fromRight = vw - r.left;
  const fromLeft = -r.right;
  const opts = { duration: SLIDE_DUR, easing: SLIDE_EASE, fill: 'both' };

  const restore = liftClip(base, liftScroll);

  const anims = [];
  if (outEl) {
    anims.push(outEl.animate([
      { transform: 'none', opacity: 1 },
      { transform: `translateX(${dir > 0 ? fromLeft : fromRight}px)`, opacity: 0 }
    ], opts));
  }
  if (inEl) {
    anims.push(inEl.animate([
      { transform: `translateX(${dir > 0 ? fromRight : fromLeft}px)`, opacity: 0 },
      { transform: 'none', opacity: 1 }
    ], opts));
  }

  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    for (const a of anims) { try { a.cancel(); } catch {} }
    restore();
  };

  const finished = Promise.all(anims.map((a) => a.finished.catch(() => {}))).then(finish);
  return { finished, cancel: finish };
}
