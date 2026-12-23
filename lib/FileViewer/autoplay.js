// tries to start playback with sound; if the browser refuses (cold open with no
// user gesture) it starts muted and unmutes on the first interaction so the
// volume slider's level is restored as soon as possible
const UNLOCK_EVENTS = ['pointerdown', 'keydown', 'touchstart'];

export function autoplayMedia(el) {
  if (!el) return () => {};
  let dead = false;

  const removeUnlock = () => {
    for (const ev of UNLOCK_EVENTS) window.removeEventListener(ev, unlock, true);
  };
  const unlock = () => {
    if (dead) return;
    removeUnlock();
    el.muted = false;
    el.play().catch(() => {});
  };

  const attempt = () => {
    if (dead) return;
    el.muted = false;
    el.play().catch(() => {
      if (dead) return;
      // sound blocked: play muted now, unmute at the first gesture
      el.muted = true;
      el.play().catch(() => {});
      for (const ev of UNLOCK_EVENTS) window.addEventListener(ev, unlock, true);
    });
  };

  if (el.readyState >= 2) attempt();
  else {
    el.addEventListener('loadeddata', attempt, { once: true });
    el.addEventListener('canplay', attempt, { once: true });
  }

  return () => {
    dead = true;
    el.removeEventListener('loadeddata', attempt);
    el.removeEventListener('canplay', attempt);
    removeUnlock();
  };
}
