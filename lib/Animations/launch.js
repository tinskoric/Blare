// the viewer slide transitions
// the live viewer re-parents into a fixed holder so its geometry survives the flight
import { SLIDE_DUR as DUR, SLIDE_EASE as EASE, reducedMotion } from './timing.js';

function stageHolder(vvEl) {
  const r = vvEl.getBoundingClientRect();
  const holder = document.createElement('div');
  holder.style.cssText =
    `position:fixed;z-index:1450;left:${r.left}px;top:${r.top}px;` +
    `width:${r.width}px;height:${r.height}px;` +
    `display:flex;flex-direction:column;pointer-events:none;`;
  const parent = vvEl.parentElement;
  document.body.appendChild(holder);
  holder.appendChild(vvEl);
  return { holder, parent };
}

// grammar is slide-h or slide-v
async function slide(vvEl, grammar, exiting) {
  if (!vvEl || reducedMotion()) return;
  const r = vvEl.getBoundingClientRect();
  const staged = stageHolder(vvEl);
  const dist = grammar === 'slide-v'
    ? `translateY(${window.innerHeight - r.top}px)`
    : `translateX(${-(r.left + r.width)}px)`;
  const anim = vvEl.animate(
    exiting ? [{ transform: 'none' }, { transform: dist }] : [{ transform: dist }, { transform: 'none' }],
    { duration: DUR, easing: EASE, fill: exiting ? 'forwards' : 'none' }
  );
  await anim.finished.catch(() => {});
  staged.parent.appendChild(vvEl);
  staged.holder.remove();
}

export const viewerEnter = (vvEl, grammar = 'slide-h') => slide(vvEl, grammar, false);
export const viewerExit = (vvEl, grammar = 'slide-h') => slide(vvEl, grammar, true);
