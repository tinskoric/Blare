<script>
  // the universal viewer: text, image, video, audio, pdf and static faces
  // header and app bar raise together and freeze while the volume popover lives
  // narrower screens are always fullscreen so the fullscreen verb hides there
  // the heavy stages (milkdown, wavesurfer, pdfjs, prism) lazy load on first use
  // a black loading curtain with the progress ring covers the stage until the
  // active media signals it is ready
  // video and audio autoplay on open; sound needs a gesture so a cold open plays
  // muted and unmutes on the first interaction at the slider's volume
  import { attachPortal } from '#lib/Layouts/portal.js';
  import { modal } from '#lib/Dialogs/modalState.svelte.js';
  import Button from '#lib/Inputs/Button.svelte';
  import Slider from '#lib/Inputs/Slider.svelte';
  import Dialogs from '#lib/Dialogs/Dialogs.svelte';
  import ProgressRing from '#lib/Misc/ProgressRing.svelte';
  import { viewerReady } from '#lib/Styles/blare.js';
  import { raisebar } from './raisebar.svelte.js';
  import { viewerBar } from './viewerOptions.svelte.js';
  import { requestDownload } from './downloadGuard.svelte.js';
  import { autoplayMedia } from './autoplay.js';
  import { untrack } from 'svelte';
  import { fade } from 'svelte/transition';
  import './FileViewer.css';

  let {
    file = {},
    siblings = [],
    extraActions = [],
    blares = [],
    fileIcons = [],
    folderIcons = [],
    onclose,
    // a link to this viewer state the share verb uses instead of the raw asset url
    shareUrl = '',
    onSave,
    ondeleted, oncut, onskip
  } = $props();

  const STAGES = ['text', 'image', 'video', 'audio', 'pdf'];
  const K = $derived(
    file.kind === 'file' && ['image', 'video', 'audio', 'text'].includes(file.format)
      ? file.format
      : file.kind
  );
  const isStatic = $derived(!STAGES.includes(K));
  const name = $derived(file.name || file.title || '');
  const url = $derived(file.url || '');
  const shareTarget = $derived(shareUrl || url);
  const isMedia = $derived(K === 'video' || K === 'audio');
  const isMdFile = $derived(
    K === 'text' && ['md', 'qmd'].includes((name.split('.').pop() ?? '').toLowerCase())
  );

  // ---- lazy stages ----
  let TextComp = $state(null);
  let AudioComp = $state(null);
  let DocsComp = $state(null);

  const loadText = () => import('./Stages/Text.svelte').then((m) => (TextComp = m.default));
  const loadAudio = () => import('./Stages/Audio.svelte').then((m) => (AudioComp = m.default));
  const loadDocs = () => import('./Stages/Docs.svelte').then((m) => (DocsComp = m.default));

  $effect(() => {
    if (K === 'text' && !TextComp) loadText();
    else if (K === 'audio' && !AudioComp) loadAudio();
    else if (K === 'pdf' && !DocsComp) loadDocs();
  });

  // warm the remaining stages once the page is idle so the first open is instant
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(() => {
      if (!TextComp) loadText();
      if (!AudioComp) loadAudio();
      if (!DocsComp) loadDocs();
    }, { timeout: 5000 });
  }

  // ---- the stage loading curtain ----
  let stageLoading = $state(true);
  let loadTimer;

  const markReady = () => { stageLoading = false; };

  // reset whenever the shown file changes
  $effect(() => {
    void url; void K; void name;
    stageLoading = true;
  });

  // hard safety net: never leave the ring up forever
  $effect(() => {
    clearTimeout(loadTimer);
    if (!stageLoading) return;
    loadTimer = setTimeout(() => (stageLoading = false), 8000);
    return () => clearTimeout(loadTimer);
  });

  // text and static stages are ready as soon as their surface is available
  $effect(() => {
    if (K === 'text' && TextComp) stageLoading = false;
    if (isStatic) stageLoading = false;
  });

  // audio and pdf resolve through the viewerReady signal plus their lazy chunks
  $effect(() => {
    if (K !== 'audio' && K !== 'pdf') return;
    const comp = K === 'audio' ? AudioComp : DocsComp;
    if (!comp) return;
    let dead = false;
    const u = url;
    viewerReady(u).then(() => { if (!dead) stageLoading = false; });
    return () => { dead = true; };
  });

  let full = $state(false);

  // the mobile shell already seats the viewer fullscreen so no desktop fullscreen verb
  let mobile = $state(false);
  $effect(() => {
    const mq = matchMedia('(max-width: 40rem)');
    const on = () => (mobile = mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  });
  $effect(() => { if (mobile && full) full = false; });

  // the shared raise grammar aimed at the header and bar
  const rb = raisebar('.abar, .fv-head');

  // text editing plus dirty tracking
  const srcText = $derived(file.text ?? '');
  let text = $state('');
  $effect(() => { text = srcText; });
  const dirty = $derived(text !== srcText);
  const save = () => { if (dirty) onSave?.(text); };

  let delOpen = $state(false);
  let shareOpen = $state(false);
  const copyLink = () => { navigator.clipboard?.writeText(shareTarget).catch(() => {}); };

  // markdown prints rendered, raw text prints as is
  // cross origin pdfs refuse print from a remote iframe so stage a blob copy
  async function printFile() {
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0;';
    if (K === 'pdf' && url) {
      fetch(url)
        .then((r) => r.blob())
        .then((b) => {
          f.src = URL.createObjectURL(b);
          f.onload = () => { f.contentWindow?.focus(); f.contentWindow?.print(); };
          document.body.appendChild(f);
        })
        .catch(() => {});
      return;
    }
    if (K !== 'text') return;
    if (isMdFile) {
      const { marked } = await import('marked');
      f.srcdoc = `<!doctype html><html><head><title>${name}</title><style>
        body { font-family: 'Hanken Grotesk', system-ui, sans-serif; font-weight: 300;
               margin: 2rem; max-width: 8.5in; line-height: 1.6; color: #111; }
        h1, h2, h3, h4 { font-weight: 400; }
        code { font-family: ui-monospace, monospace; background: #f1f1f1; padding: 0.1em 0.35em; }
        pre { background: #f1f1f1; padding: 1rem; overflow-x: auto; }
        pre code { background: none; padding: 0; }
        blockquote { border-left: 3px solid #ccc; margin: 0.6em 0; padding-left: 1rem; color: #555; }
        img { max-width: 100%; }
        table { border-collapse: collapse; }
        th, td { border: 1px solid #bbb; padding: 0.4rem 0.7rem; }
      </style></head><body>${marked.parse(text)}</body></html>`;
    } else {
      const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
      f.srcdoc = `<!doctype html><html><head><title>${name}</title></head><body style="white-space:pre-wrap;font-family:sans-serif;margin:2rem;">${esc}</body></html>`;
    }
    f.onload = () => { f.contentWindow?.focus(); f.contentWindow?.print(); };
    document.body.appendChild(f);
  }

  // static face for unviewable files and folders
  const isFolderFace = $derived(file.kind === 'folder' || file.format === 'internal');
  const staticGlyph = $derived((isFolderFace ? folderIcons[0] : fileIcons[0]) ?? null);
  const staticMask = $derived(
    staticGlyph ? `url("data:image/svg+xml;utf8,${encodeURIComponent(staticGlyph)}")` : 'none'
  );
  const staticExt = $derived(name.includes('.') ? name.split('.').pop().toUpperCase() : '');
  const staticBg = $derived(blares.length ? blares[Math.floor(Math.random() * blares.length)] : '');

  // image pan and zoom
  let stageEl = $state(null);
  let scale = $state(1);
  let tx = $state(0);
  let ty = $state(0);
  let drag = null;

  function zoomAt(cx, cy, factor) {
    const r = stageEl.getBoundingClientRect();
    const px = cx - (r.left + r.width / 2);
    const py = cy - (r.top + r.height / 2);
    const ns = Math.max(0.25, Math.min(8, scale * factor));
    const k = ns / scale;
    tx = px - (px - tx) * k;
    ty = py - (py - ty) * k;
    scale = ns;
  }
  function imgWheel(e) {
    e.preventDefault();
    zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.15 : 1 / 1.15);
  }
  function imgDown(e) {
    drag = { id: e.pointerId, cx: e.clientX, cy: e.clientY, tx, ty };
    try { stageEl.setPointerCapture(e.pointerId); } catch {}
  }
  function imgMove(e) {
    if (drag && e.pointerId === drag.id) {
      tx = drag.tx + (e.clientX - drag.cx);
      ty = drag.ty + (e.clientY - drag.cy);
    }
  }
  const imgUp = () => (drag = null);
  function imgReset() { scale = 1; tx = 0; ty = 0; }

  // media playback
  let el = $state(null);
  let playing = $state(false);
  let cur = $state(0);
  let dur = $state(0);
  let vol = $state(100);
  let volOpen = $state(false);
  let volDrag = $state(false);
  let volPos = $state({ bottom: '0px', right: '0px' });
  let volBtn = null;
  let scrub = null;

  const rem = (r) => parseFloat(getComputedStyle(document.documentElement).fontSize) * r;
  $effect(() => { if (el) el.volume = vol / 100; });

  // media autoplays as soon as its element has data; cold opens play muted and
  // unmute on the first interaction so the slider's volume applies (autoplay.js)
  $effect(() => {
    const v = el;
    void url;
    if (!v || !isMedia) return;
    return autoplayMedia(v);
  });

  // toggle reads the element live state so a desync can never wedge the controls
  function toggle() {
    if (!el) return;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
  }

  // previous restarts the current file when it is underway, otherwise hops to the prior sibling
  function skipPrev() {
    if (el && (el.currentTime || 0) > 3) { el.currentTime = 0; return; }
    if (prevItem) onskip?.(prevItem);
  }
  const skipNext = () => { if (nextItem) onskip?.(nextItem); };

  function volToggle(e) {
    if (!volOpen) {
      volBtn = e.currentTarget;
      const r = volBtn.getBoundingClientRect();
      volPos = {
        bottom: `${window.innerHeight - r.top + rem(0.5)}px`,
        right: `${window.innerWidth - r.right}px`
      };
    }
    volOpen = !volOpen;
  }

  // the only dismissal is a click outside the volume box and button
  function volOutside(e) {
    if (!volOpen) return;
    const t = e.target;
    if (volBtn?.contains(t) || t.closest?.('.vol')) return;
    volOpen = false;
  }

  function pctToTime(target, e) {
    const r = target.getBoundingClientRect();
    const p = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    return p * dur;
  }
  function scrubDown(e) {
    scrub = { id: e.pointerId };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    if (dur && el) { cur = pctToTime(e.currentTarget, e); el.currentTime = cur; }
  }
  function scrubMove(e) {
    if (scrub && e.pointerId === scrub.id && dur && el) {
      cur = pctToTime(e.currentTarget, e);
      el.currentTime = cur;
    }
  }
  const scrubUp = () => (scrub = null);
  function scrubKey(e) {
    if (!el || !dur) return;
    const s = Math.max(1, dur / 60);
    if (e.key === 'ArrowRight') { e.preventDefault(); el.currentTime = Math.min(dur, (el.currentTime || 0) + s); }
    if (e.key === 'ArrowLeft')  { e.preventDefault(); el.currentTime = Math.max(0, (el.currentTime || 0) - s); }
  }

  // fullscreen freeze: the count mutation is untracked or the effect invalidates itself forever
  $effect(() => {
    if (full) {
      untrack(() => modal.count++);
      return () => { untrack(() => modal.count--); };
    }
  });

  // the volume popover freezes the chrome open
  $effect(() => {
    if (volOpen) rb.freeze();
    else rb.unfreeze();
  });

  function onDown(e) { if (e.pointerType !== 'mouse') rb.onPointerDown(e); }
  const onEnter = (e) => rb.onPointerEnter(e);
  const onLeave = (e) => rb.onPointerLeave(e);

  // back leaves fullscreen first then closes; mobile is never windowed so back always closes there
  function back() {
    if (full && !mobile) { full = false; return; }
    onclose?.();
  }
  function onKey(e) {
    if (e.key === 'Escape' && full && !modal.count) full = false;
  }

  // app bar global per kind options, with no close action
  const show = $derived(viewerBar[isStatic ? 'static' : K] ?? {});
  const idx = $derived(siblings.findIndex((p) => p.url === url));
  const prevItem = $derived(idx > 0 ? siblings[idx - 1] : null);
  const nextItem = $derived(idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null);

  const actions = $derived.by(() => {
    const out = [];
    if (K === 'text' && show.save && dirty) out.push({ label: 'save', onclick: save });
    if ((K === 'pdf' || K === 'text') && show.print) out.push({ label: 'print', onclick: printFile });
    if (isMedia && show.transport) {
      if (show.skip !== false) out.push({ label: 'previous', onclick: skipPrev, muted: !prevItem });
      out.push({ label: playing ? 'pause' : 'play', onclick: toggle });
      if (show.skip !== false) out.push({ label: 'next', onclick: skipNext, muted: !nextItem });
    }
    out.push(...extraActions);
    // the fullscreen verb only appears while windowed and never on mobile
    if (show.fullscreen && !full && !mobile) out.push({ label: 'fullscreen', onclick: () => (full = true) });
    if (show.download) out.push({ label: 'download', onclick: () => requestDownload(url, name) });
    if (show.share) out.push({ label: 'share', onclick: () => (shareOpen = true) });
    if (show.cut) out.push({ label: 'cut', onclick: () => oncut?.() });
    if (show.delete) out.push({ label: 'delete', danger: true, onclick: () => (delOpen = true) });
    if (isMedia && show.volume) out.push({ label: 'volume', onclick: volToggle });
    return out;
  });
</script>

<svelte:window onkeydown={onKey} onclick={volOutside} />

{#snippet stage()}
  {#if K === 'text'}
    {#if TextComp}<TextComp bind:value={text} {name} />{/if}
  {:else if K === 'image'}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div class="stage stage-img" role="application"
      bind:this={stageEl} onwheel={imgWheel}
      onpointerdown={imgDown} onpointermove={imgMove} onpointerup={imgUp}
      onpointercancel={imgUp} ondblclick={imgReset}>
      <img class="img-canvas" src={url} alt={name} draggable="false"
        onload={markReady} onerror={markReady}
        style:transform={`translate(${tx}px, ${ty}px) scale(${scale})`} />
    </div>
  {:else if K === 'video'}
    <!-- playback is started by autoplayMedia() so the element carries no autoplay attribute -->
    <video class="stage stage-video" src={url} bind:this={el} playsinline preload="auto"
      onplay={() => (playing = true)} onpause={() => (playing = false)}
      ontimeupdate={() => (cur = el?.currentTime || 0)}
      onloadedmetadata={() => (dur = el?.duration || 0)}
      onloadeddata={markReady} oncanplay={markReady} onerror={markReady}
      onclick={toggle}>
      <track kind="captions" />
    </video>
  {:else if K === 'audio'}
    <!-- full height audio stage, the waveform scales to it -->
    <div class="stage stage-audio">
      {#if AudioComp}<AudioComp {url} mediaEl={el} />{/if}
      <video class="media-ghost" src={url} bind:this={el}
        onplay={() => (playing = true)} onpause={() => (playing = false)}
        ontimeupdate={() => (cur = el?.currentTime || 0)}
        onloadedmetadata={() => (dur = el?.duration || 0)}
        onerror={markReady}>
        <track kind="captions" />
      </video>
    </div>
  {:else if K === 'pdf'}
    {#if DocsComp}<DocsComp {url} />{/if}
  {:else}
    <div class="stage stage-static">
      {#if staticBg}
        <img class="static-bg" src={staticBg} alt="" aria-hidden="true" draggable="false" />
      {/if}
      <span class="static-glyph ui-mask" style:--mask-src={staticMask} aria-hidden="true"></span>
      {#if staticExt}<span class="static-ext">{staticExt}</span>{/if}
    </div>
  {/if}
{/snippet}

{#snippet bar()}
  {#if K === 'video'}
    <!-- the scrub strip hugs the appbar top edge, negatives cancel the bar padding -->
    <div class="scrub" role="slider" tabindex="0" aria-label="video position"
      aria-valuemin="0" aria-valuemax={dur} aria-valuenow={cur}
      onpointerdown={scrubDown} onpointermove={scrubMove}
      onpointerup={scrubUp} onpointercancel={scrubUp} onkeydown={scrubKey}>
      <div class="scrub-fill" style:width="{((dur > 0 ? (cur / dur) * 100 : 0)).toFixed(3)}%"></div>
    </div>
  {/if}
  <div class="abar-row" role="toolbar">
    {#each actions as a, i (i)}
      <Button
        variant="ghost"
        muted={a.muted}
        danger={a.danger}
        label={a.label}
        onclick={(e) => a.onclick?.(e)}
      />
    {/each}
  </div>
{/snippet}

{#snippet viewer()}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="fv" role="application"
    onpointerdown={onDown} onpointerenter={onEnter} onpointerleave={onLeave}>
    <div class="fv-body">
      {@render stage()}

      {#if stageLoading}
        <div class="stage-loader" aria-hidden="true" transition:fade={{ duration: 200 }}>
          <ProgressRing />
        </div>
      {/if}

      <!-- header rises with the app bar off the reserved color -->
      <header class="fv-head{rb.raised ? ' raised' : ''}">
        <Button round label="←" ariaLabel="Back" {blares} onclick={back} />
        <span class="fv-name">{name}</span>
      </header>

      <div class="abar{rb.raised ? ' raised' : ''}">
        {@render bar()}
      </div>
    </div>
  </div>
{/snippet}

<!-- volume popover portaled to body, widened while dragging to shelter the bubble -->
{#if volOpen && isMedia}
  <div class="vol{volDrag ? ' dragging' : ''}" {@attach attachPortal} style:bottom={volPos.bottom} style:right={volPos.right}>
    <Slider bind:value={vol} min={0} max={100} step={1} orientation="vertical" onactive={(v) => (volDrag = v)} />
  </div>
{/if}

<!-- share dialog: nothing happens until copy or close -->
<Dialogs kind="entry" bind:open={shareOpen} title="share">
  <label class="dlg-field">
    <span class="ui-label">link</span>
    <input class="ui-input" readonly value={shareTarget} />
  </label>
  {#snippet actions()}
    <Button label="copy link" variant="secondary" onclick={copyLink} />
    <Button label="close" onclick={() => (shareOpen = false)} />
  {/snippet}
</Dialogs>

<!-- delete confirmation: nothing happens until yes -->
<Dialogs
  kind="choice"
  bind:open={delOpen}
  title="delete file?"
  message={`"${name}" will be removed. This cannot be undone.`}
  onyes={() => ondeleted?.()}
/>

{#if full}
  <div class="full" {@attach attachPortal}>{@render viewer()}</div>
{:else}
  {@render viewer()}
{/if}
