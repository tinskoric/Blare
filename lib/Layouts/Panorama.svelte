<script>
  // horizontally panning segments under a stacked typographic header
  // the header rides the active pane's scroll so it scrolls off with the page
  // content is clipped only by the screen edges, no background gutters
  // pan via scroll, swipe, arrows or the scrub bar; dialogs freeze it
  // each segment is a fixed main column with a scrollport and an overlay shelf
  // so viewers seat the visible main content area, never the whole document
  // only the current pane (plus the one being dragged toward) is mounted, so
  // off-screen grids, images and docs cost nothing until they are needed
  // per-pane scroll offsets persist and the header animates between panes
  // a swipe follows the finger 1:1 and commits on a short pull or a flick,
  // so little travel is needed without ever speeding up the animation
  // scroll and pointer updates are rAF-coalesced to keep touch scrolling smooth
  // an optional bottom appbar is one slab: it rises and falls as one element and
  // grows a row above itself to hold the return-to-top button
  import { modal } from '#lib/Dialogs/modalState.svelte.js';
  import Button from '#lib/Inputs/Button.svelte';
  import { SLIDE_DUR, EXPAND_DUR } from '#lib/Animations/timing.js';
  import './Panorama.css';

  let {
    items = [], title = '', accentWord = '', head = null, origin = null, compact = false,
    bottom = null, footer = null,
    barHidden = false,
    bottomMounted = true,
    bottomLeaving = false,
    activeKey = $bindable(''),
    canScroll = $bindable(false),
    atTop = $bindable(true)
  } = $props();

  let trackEl;
  let viewportEl;
  let titlesEl;
  let hdrEl;
  let markerEl;
  let edgeEl = $state(null);
  let progressEl;
  let x = $state(0);
  let segW = $state(0);
  let titlesW = $state(0);
  let peekPx = $state(0);

  let titleRide = $state(false);

  let hdrH = $state(0);
  let activeScroll = $state(0);
  let hdrAnim = $state(false);
  let animT;
  const scrolls = new Map();
  // keyed by segment key: attachments re-run per key, never per index
  const scrollEls = new Map();

  let bottomEl = $state(null);
  let bottomH = $state(0);

  let barEl = $state(null);
  let barH = $state(0);
  $effect(() => {
    if (!barEl) { barH = 0; return; }
    const upd = () => (barH = barEl.offsetHeight);
    upd();
    const ro = new ResizeObserver(upd);
    ro.observe(barEl);
    return () => ro.disconnect();
  });

  // the stacked-title row geometry: a base row in px, each step scaled by RATIO
  const ROW_FONT_PX = 22.4;
  const GAP_PX = 2.4;
  const LH = 1.5;
  const RATIO = 0.78;
  const MIN_LEVEL_SIZE = 9;
  const STACK_MAX = 4;
  const ROW_GAP = 16;
  const CLEAR = 16;
  const PEEK_TEXT_PAD = 20;
  const STACK_MIN_INSET = 24;

  let mqWide = $state(true);
  $effect(() => {
    const mq = matchMedia('(min-width: 900px)');
    const on = () => (mqWide = mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  });
  const wide = $derived(mqWide && !compact);

  const segments = $derived.by(() => {
    const out = [];
    for (const it of items) {
      const sideName = it.sideTitle ?? `${it.title} side`;
      if (it.side && !wide) {
        out.push({ ...it, side: null });
        out.push({ key: `${it.key}:side`, title: sideName, sideOnly: true, side: it.side, content: null, appbar: null });
      } else {
        out.push({ ...it, sideTitle: undefined, title: it.title });
        if (it.side) out[out.length - 1].sideName = sideName;
      }
    }
    return out.map((s) => ({ ...s, key: s.key ?? s.title }));
  });

  const fpos = $derived(segW > 0
    ? Math.max(0, Math.min(segments.length - 1, x / segW))
    : 0);
  const floorI = $derived(Math.floor(fpos));
  const frac = $derived(fpos - floorI);
  const activeI = $derived(Math.round(fpos));
  const activeItem = $derived(segments[activeI] ?? null);

  // mount the resting pane and its neighbors so the peek sliver always has content;
  // frac still pulls in the pane being dragged toward during the gesture
  const mounted = (i) => Math.abs(i - activeI) <= 1;

  const actOf = (i) => Math.max(0, 1 - Math.abs(fpos - i));

  const visitedRow = $derived(segments.slice(0, floorI + 1));
  const stack = $derived(segments.slice(floorI + 1, floorI + 1 + STACK_MAX));
  const rest = $derived(stack.slice(1));
  const edgeSeg = $derived(stack[0] ?? null);

  let availH = $state(120);
  $effect(() => {
    if (!hdrEl || !titlesEl) return;
    const upd = () => {
      availH = titlesEl.offsetTop + titlesEl.offsetHeight - 2;
      hdrH = hdrEl.offsetHeight;
    };
    upd();
    const ro = new ResizeObserver(upd);
    ro.observe(hdrEl);
    ro.observe(titlesEl);
    return () => ro.disconnect();
  });

  $effect(() => {
    if (!bottomEl) { bottomH = 0; return; }
    const upd = () => (bottomH = bottomEl.offsetHeight);
    upd();
    const ro = new ResizeObserver(upd);
    ro.observe(bottomEl);
    return () => ro.disconnect();
  });

  // the stack shrinks its exponent until every row fits the header budget
  const stackHeight = (exp) => {
    let sum = ROW_FONT_PX;
    for (let j = 1; j < STACK_MAX; j++) sum += ROW_FONT_PX * Math.pow(RATIO, j * exp);
    return LH * sum + (STACK_MAX - 1) * GAP_PX;
  };
  const stackExp = $derived.by(() => {
    const budget = Math.max(40, availH - 4);
    if (stackHeight(1) <= budget) return 1;
    if (stackHeight(0.25) > budget) return 0.25;
    let lo = 0.25, hi = 1;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      if (stackHeight(mid) <= budget) hi = mid; else lo = mid;
    }
    return hi;
  });

  const itemFont = (level) =>
    Math.max(MIN_LEVEL_SIZE, ROW_FONT_PX * Math.pow(RATIO, Math.max(0, level) * stackExp));

  const stackInset = $derived(Math.max(peekPx - PEEK_TEXT_PAD, STACK_MIN_INSET));
  const progress = $derived(segments.length > 1 ? fpos / (segments.length - 1) : 1);

  const frozen = $derived(modal.count > 0);

  const NO_PAN = '.sd, iframe, .html-widget, .no-pan';

  const originIndex = $derived.by(() => {
    const i = segments.findIndex((s) => s.key === origin);
    return i >= 0 ? i : 0;
  });

  let edgeT = $state(0);
  let restY = $state(0);
  let shift = $state(0);

  $effect(() => {
    void frac; void titlesW; void visitedRow; void stack; void stackInset;
    const rowW = markerEl?.offsetLeft ?? 0;
    const availW = titlesW - stackInset - CLEAR;

    if (!edgeSeg) {
      edgeT = 0; restY = 0;
      shift = Math.max(0, rowW - availW);
      return;
    }

    const edgeW = edgeEl?.offsetWidth ?? 0;
    const edgeH = (edgeEl?.offsetHeight ?? 0) + GAP_PX;

    const rowWVirt = rowW + (edgeW + ROW_GAP) * frac;
    shift = Math.max(0, rowWVirt - availW);

    const shiftEnd = Math.max(0, (rowW + edgeW + ROW_GAP) - availW);
    const home = titlesW - stackInset;
    const landVis = rowW - shiftEnd;
    edgeT = (landVis - home) * frac;
    restY = edgeH * frac;
  });

  function measure() {
    if (!trackEl) return;
    const s = trackEl.querySelector('.pano-segment');
    segW = s ? s.getBoundingClientRect().width : 0;
    if (!segW) segW = trackEl.parentElement?.clientWidth ?? 0;
    peekPx = Math.max(0, (viewportEl?.clientWidth ?? segW) - segW);
    if (titlesEl) titlesW = titlesEl.offsetWidth;
    x = Math.max(0, Math.min(x, (segments.length - 1) * segW));
  }

  let prevSegments = [];
  let inited = false;
  $effect(() => {
    const next = segments;
    queueMicrotask(() => {
      measure();
      if (!inited) {
        inited = true;
        x = originIndex * segW;
      } else if (prevSegments.length) {
        const w = segW || 1;
        const i = Math.max(0, Math.min(prevSegments.length - 1, Math.round(x / w)));
        const key = prevSegments[i]?.key ?? '';
        let j = next.findIndex((s) => s.key === key);
        if (j < 0 && key.endsWith(':side')) j = next.findIndex((s) => s.key === key.slice(0, -5));
        x = (j >= 0 ? j : Math.min(i, next.length - 1)) * segW;
      }
      prevSegments = next;
    });
  });

  // fit the title via a --fit multiplier; never truncate it
  $effect(() => {
    if (!hdrEl) return;
    void segments.length;
    void stackInset;

    const fit = () => {
      const el = hdrEl.querySelector('.title-text, .page-title');
      if (!el) return;

      const prevTransform = el.style.transform;
      el.style.setProperty('--fit', '1');
      el.style.transform = 'none';

      const natural = Math.max(el.scrollWidth, 1);
      const n = Math.max(1, segments.length);
      const reserve = n > 2 ? stackInset + CLEAR : 0;

      const rect = el.getBoundingClientRect();
      const hrect = hdrEl.getBoundingClientRect();
      const left = rect.left - hrect.left;
      const singleRoom = Math.max(48, hdrEl.clientWidth - left);

      const avail = n > 2
        ? Math.max(48, hdrEl.clientWidth - left - reserve)
        : Math.max(48, n * hdrEl.clientWidth - Math.max(0, left));

      hdrEl.style.setProperty('--pano-reserve', `${reserve}px`);
      el.style.transform = prevTransform;

      const f = natural > avail ? Math.max(0.3, avail / natural) : 1;
      el.style.setProperty('--fit', f.toFixed(4));

      titleRide = n <= 2 && natural * f > singleRoom + 1;
    };

    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(hdrEl);
    const mo = new MutationObserver(fit);
    mo.observe(hdrEl, { childList: true, subtree: true, characterData: true });
    return () => { ro.disconnect(); mo.disconnect(); };
  });

  $effect(() => {
    if (!hdrEl) return;
    const xx = x;
    const ride = titleRide;
    const el = hdrEl.querySelector('.title-text, .page-title');
    if (!el) return;
    el.style.transform = ride ? `translateX(${-xx}px)` : '';
  });

  $effect(() => {
    if (!trackEl) return;
    const ro = new ResizeObserver(measure);
    ro.observe(trackEl);
    return () => ro.disconnect();
  });

  // ---- per pane scroll tracking and header ride ----

  const paneEl = (i) => {
    const key = segments[i]?.key;
    return key ? scrollEls.get(key) ?? null : null;
  };

  // geometry reads happen only when layout changes, never per scroll event
  function refreshPaneState() {
    const el = paneEl(activeI);
    if (!el) { canScroll = false; atTop = true; return; }
    canScroll = el.scrollHeight > el.clientHeight + 1;
    atTop = el.scrollTop <= 1;
  }

  function recordScroll(i, top) {
    const key = segments[i]?.key;
    if (key) scrolls.set(key, top);
    if (i !== activeI) return;
    activeScroll = top;
    atTop = top <= 1;
  }

  // attachment factory: {@attach scrollPort(s.key)} yields node => cleanup
  function scrollPort(key) {
    return (node) => {
      scrollEls.set(key, node);
      const isMine = () => segments[activeI]?.key === key;
      const ro = new ResizeObserver(() => { if (isMine()) refreshPaneState(); });
      ro.observe(node);
      const mo = new MutationObserver(() => { if (isMine()) refreshPaneState(); });
      mo.observe(node, { childList: true, subtree: true });
      return () => {
        ro.disconnect(); mo.disconnect();
        if (scrollEls.get(key) === node) scrollEls.delete(key);
      };
    };
  }

  function restore(i) {
    const key = segments[i]?.key;
    const el = key ? scrollEls.get(key) : null;
    if (!key || !el) return;
    const v = scrolls.get(key);
    if (typeof v === 'number' && Math.abs(el.scrollTop - v) > 1) el.scrollTop = v;
  }

  $effect(() => {
    void segments;
    queueMicrotask(() => {
      requestAnimationFrame(() => {
        for (let i = 0; i < segments.length; i++) restore(i);
        refreshPaneState();
      });
    });
  });

  let lastActive = -1;
  $effect(() => {
    const i = activeI;
    if (i === lastActive) return;
    lastActive = i;
    const key = segments[i]?.key;
    activeKey = key ?? '';
    activeScroll = key ? (scrolls.get(key) ?? 0) : 0;
    hdrAnim = true;
    clearTimeout(animT);
    animT = setTimeout(() => (hdrAnim = false), SLIDE_DUR + 40);
    requestAnimationFrame(() => { restore(i); refreshPaneState(); });
  });

  $effect(() => () => clearTimeout(animT));

  const hdrY = $derived(Math.min(activeScroll, hdrH));
  const titleGone = $derived(hdrH > 0 && activeScroll >= hdrH - 1);
  const showBar = $derived(titleGone && !barHidden && !frozen);
  const showSeparateBar = $derived(showBar && !(bottom && bottomMounted));

  export function scrollTop() {
    paneEl(activeI)?.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ---- panning ----

  let anim = null;
  function stopAnim() {
    if (anim) { cancelAnimationFrame(anim); anim = null; }
  }
  function animateTo(target) {
    stopAnim();
    const from = x, to = target, dur = SLIDE_DUR, t0 = performance.now();
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const step = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      x = from + (to - from) * ease(t);
      anim = t < 1 ? requestAnimationFrame(step) : null;
    };
    anim = requestAnimationFrame(step);
  }

  export function goTo(i, instant = false) {
    if (frozen) return;
    i = Math.max(0, Math.min(segments.length - 1, i));
    if (instant) { stopAnim(); x = i * segW; return; }
    animateTo(i * segW);
  }
  export function goToKey(key, instant = true) {
    const i = segments.findIndex((s) => s.key === key);
    if (i >= 0) goTo(i, instant);
  }

  let scrub = null;
  function applyScrub(e) {
    const r = progressEl.getBoundingClientRect();
    const p = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    x = p * (segments.length - 1) * segW;
  }
  function scrubDown(e) {
    if (frozen) return;
    scrub = { id: e.pointerId };
    stopAnim();
    try { progressEl.setPointerCapture(e.pointerId); } catch {}
    applyScrub(e);
  }
  function scrubMove(e) {
    if (scrub && e.pointerId === scrub.id) applyScrub(e);
  }
  function scrubUp(e) {
    if (scrub && e.pointerId === scrub.id) {
      scrub = null;
      settle();
    }
  }

  const THRESHOLD = 8;
  // the track follows the finger 1:1; committing the adjacent pane needs only
  // a short pull or a quick flick, so the swipe itself is the magnified part
  const FLICK_VEL = 0.3;      // px per ms
  const COMMIT_FRAC = 0.12;   // of the segment width
  let press = null;
  let pendX = null;
  let rafMove = 0;

  const clampPan = (v) => {
    const mx = (segments.length - 1) * segW;
    if (v < 0) return v * 0.25;
    if (v > mx) return mx + (v - mx) * 0.25;
    return v;
  };

  function pdown(e) {
    if (e.pointerType !== 'touch' || frozen) return;
    if (e.target.closest?.(NO_PAN)) return;
    stopAnim();
    press = {
      id: e.pointerId, cx: e.clientX, cy: e.clientY, base: x,
      moved: false, lx: e.clientX, lt: performance.now(), vel: 0
    };
  }
  function pmove(e) {
    if (!press || e.pointerId !== press.id) return;
    const dx = press.cx - e.clientX;
    const dy = press.cy - e.clientY;
    if (!press.moved) {
      if (Math.abs(dx) < THRESHOLD || Math.abs(dx) <= Math.abs(dy)) return;
      press.moved = true;
      try { trackEl.setPointerCapture(e.pointerId); } catch {}
    }
    const now = performance.now();
    const dt = Math.max(1, now - press.lt);
    press.vel = 0.7 * press.vel + 0.3 * ((press.lx - e.clientX) / dt);
    press.lx = e.clientX;
    press.lt = now;
    pendX = clampPan(press.base + dx);
    // one state write per frame regardless of how many pointer events arrive
    if (!rafMove) rafMove = requestAnimationFrame(() => {
      rafMove = 0;
      if (pendX !== null) { x = pendX; pendX = null; }
    });
  }
  function pup(e) {
    if (!press || e.pointerId !== press.id) return;
    const p = press;
    press = null;
    if (rafMove) { cancelAnimationFrame(rafMove); rafMove = 0; }
    if (pendX !== null) { x = pendX; pendX = null; }
    if (!p.moved) return;

    const startI = Math.round(p.base / (segW || 1));
    const rawDx = p.cx - e.clientX;

    // a flick goes the way the finger was moving; otherwise any real pull commits
    if (Math.abs(p.vel) > FLICK_VEL) {
      const dir = p.vel > 0 ? 1 : -1;
      goTo(startI + dir);
    } else if (Math.abs(rawDx) > segW * COMMIT_FRAC) {
      goTo(startI + Math.sign(rawDx));
    } else {
      settle();
    }
  }
  function settle() {
    animateTo(Math.round(x / (segW || 1)) * segW);
  }

  let wheelT;
  function panBy(d) {
    if (frozen) return;
    stopAnim();
    x = clampPan(x + d);
    clearTimeout(wheelT);
    wheelT = setTimeout(settle, EXPAND_DUR / 2);
  }
  function onwheel(e) {
    if (e.target?.closest?.(NO_PAN)) return;
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    panBy(e.deltaX);
  }

  function onKey(e) {
    if (frozen) return;
    if (e.target?.closest?.('input, textarea, select, [contenteditable], .html-widget, iframe')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(activeI + 1); }
    if (e.key === 'ArrowLeft')  { e.preventDefault(); goTo(activeI - 1); }
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section
  class="pano"
  role="application"
  aria-label="panorama"
  tabindex="0"
  onkeydown={onKey}
  style:--pano-hdr-h={`${hdrH}px`}
  style:--pano-cover-h={`${Math.max(0, hdrH - hdrY)}px`}
>
  <header
    class="pano-header{hdrAnim ? ' anim' : ''}"
    bind:this={hdrEl}
    style:transform={`translateY(${-hdrY}px)`}
  >
    {#if footer}
      <div class="pano-topfoot">{@render footer()}</div>
    {/if}
    <div class="hdr-content">
      {#if head}
        {@render head()}
      {:else}
        <span class="ui-title title-text">{title} {#if accentWord}<span class="ui-title-accent">{accentWord}</span>{/if}</span>
      {/if}

      <div class="pano-titles" bind:this={titlesEl}>
        <nav class="visited" style:transform={`translateX(${-shift}px)`}>
          {#each visitedRow as s, i (s.key)}
            <Button
              unstyled
              class={"ui-tab pano-tab" + (i === activeI ? " active" : "")}
              style={`--act: ${actOf(i)}`}
              label={s.title}
              onclick={() => goTo(i)}
            />
          {/each}
          <span class="flight-slot" bind:this={markerEl} aria-hidden="true"></span>
        </nav>

        {#if stack.length}
          <nav class="upcoming">
            {#if rest.length}
              <div class="rest" style:transform={`translateY(${restY}px)`}>
                {#each [...rest].reverse() as s, ri (s.key)}
                  <Button
                    unstyled
                    class="ui-tab pano-tab"
                    label={s.title}
                    onclick={() => goTo(segments.indexOf(s))}
                  />
                {/each}
              </div>
            {/if}
            {#if edgeSeg}
              <span class="edge-host" bind:this={edgeEl} style:transform={`translateX(${edgeT}px)`}>
                <Button
                  unstyled
                  class={"ui-tab pano-tab edge" + (activeI === floorI + 1 ? " active" : "")}
                  style={`--act: ${actOf(floorI + 1)}`}
                  label={edgeSeg.title}
                  onclick={() => goTo(floorI + 1)}
                />
              </span>
            {/if}
          </nav>
        {/if}
      </div>
    </div>

    <div
      class="pano-progress"
      tabindex="0"
      bind:this={progressEl}
      onpointerdown={scrubDown}
      onpointermove={scrubMove}
      onpointerup={scrubUp}
      onpointercancel={scrubUp}
      role="slider"
      aria-label="Panorama position"
      aria-valuemin="0"
      aria-valuemax={segments.length - 1}
      aria-valuenow={fpos}
    >
      <div class="pp-fill" style:width="{progress * 100}%"></div>
    </div>
  </header>

  <div class="pano-viewport" bind:this={viewportEl} onwheel={onwheel}>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class="pano-track"
      bind:this={trackEl}
      style:transform={`translate3d(${-x}px, 0, 0)`}
      onpointerdown={pdown}
      onpointermove={pmove}
      onpointerup={pup}
      onpointercancel={pup}
    >
      {#each segments as s, i (s.key)}
        <div class="pano-segment{s.sideOnly ? ' side-only' : ''}">
          {#if !s.sideOnly}
            <div class="seg-main">
              <div
                class="seg-scroll"
                {@attach scrollPort(s.key)}
                onscroll={(e) => recordScroll(i, e.currentTarget.scrollTop)}
              >
                <div class="seg-pad" style:height={`${hdrH}px`} aria-hidden="true"></div>
                {#if s.content && mounted(i)}{@render s.content()}{/if}
                <!-- lets the reader scroll the last content clear of the bottom layers -->
                <div
                  class="seg-footpad"
                  style:height={i === activeI ? `${showBar ? barH + (bottom && bottomMounted ? bottomH : 0) : (bottom && bottomMounted ? bottomH : 0)}px` : '0px'}
                  aria-hidden="true"
                ></div>
              </div>
              {#if s.overlay && mounted(i)}
                <div class="seg-overlay">{@render s.overlay()}</div>
              {/if}
            </div>
          {/if}
          {#if s.side && !s.sideOnly && mounted(i)}<aside class="sidepane">{@render s.side()}</aside>{/if}
          {#if s.sideOnly && mounted(i)}<aside class="sidepane">{@render s.side()}</aside>{/if}
        </div>
      {/each}
    </div>
  </div>

  <!-- the return-to-top appbar is used only on panes without a bottom appbar -->
  <div class="pano-appbar{showSeparateBar ? ' raised' : ''}" bind:this={barEl} style:--bottom-h={`${bottom && bottomMounted ? bottomH : 0}px`}>
    <div class="pano-appbar-row">
      {#if activeItem?.appbar}{@render activeItem.appbar()}{/if}
      <Button label="return to top" onclick={scrollTop} />
    </div>
  </div>

  {#if bottom && bottomMounted}
    <!-- the bottom appbar is one slab: it rises and falls as a whole and grows upward
         to hold the return-to-top row when the title area is scrolled away -->
    <div
      class="pano-bottom{showBar ? ' raised' : ''}{bottomLeaving ? ' leaving' : ''}"
      bind:this={bottomEl}
    >
      <div class="pano-bar-expand{showBar ? ' raised' : ''}">
        <div class="pano-bar-expand-inner">
          <div class="pano-bar-expand-row">
            <Button label="return to top" onclick={scrollTop} />
          </div>
        </div>
      </div>
      <div class="pano-bottom-slot">{@render bottom()}</div>
    </div>
  {/if}
</section>
