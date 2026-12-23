<script>
  // an embedded video/audio wearing the viewer stage grammar
  // the top bar holds the file name and the app bar only play/pause and open
  // desktop raises bars on hover/touch; mobile has no hover so a tap raises and they linger
  // clicks are stopped at the stage root so the doc-level delegated handlers never see them
  // autoplays on mount; a cold open plays muted and unmutes on the first interaction
  import Button from '#lib/Inputs/Button.svelte';
  import { raisebar } from './raisebar.svelte.js';
  import { viewerBar } from './viewerOptions.svelte.js';
  import { autoplayMedia } from './autoplay.js';
  import { SLIDE_DUR } from '#lib/Animations/timing.js';
  import './InlineMedia.css';

  const CHROME_HOLD = SLIDE_DUR * 8;

  let { url = '', kind = 'video', name = '', onopen } = $props();

  const isVideo = $derived(kind === 'video');
  const show = $derived(viewerBar[isVideo ? 'video' : 'audio'] ?? {});
  const facing = $derived(name || kind);

  let stageEl = $state(null);
  let el = $state(null);
  let playing = $state(false);
  let cur = $state(0);
  let dur = $state(0);
  let scrub = null;

  // autoplay when the media has data; muted retry when sound is refused
  $effect(() => {
    const v = el;
    void url;
    if (!v) return;
    return autoplayMedia(v);
  });

  let mobile = $state(false);
  $effect(() => {
    const mq = matchMedia('(max-width: 40rem)');
    const on = () => (mobile = mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  });

  // mobile disclosure: the bars show on tap and lower after the hold window
  let mobileShown = $state(false);
  let holdTimer;
  function touchWake() {
    mobileShown = true;
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => (mobileShown = false), CHROME_HOLD);
  }
  $effect(() => () => clearTimeout(holdTimer));

  const file = $derived({
    name: name || 'media',
    title: name || 'media',
    kind: 'file',
    format: kind,
    url
  });

  const rb = raisebar('.il-bar');
  const raised = $derived(mobile ? mobileShown : rb.raised);

  const promote = () => onopen?.({ ...file });

  function toggle() {
    if (!el) return;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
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

  const actions = $derived.by(() => {
    const out = [];
    if (show.transport) out.push({ label: playing ? 'pause' : 'play', onclick: toggle });
    out.push({ label: 'open', onclick: promote });
    return out;
  });

  function onDown(e) {
    if (e.pointerType !== 'mouse') { rb.onPointerDown(e); touchWake(); }
  }

  // everything inside the stage is the stage's business
  const stageClick = (e) => e.stopPropagation();
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<div
  class="il-stage{isVideo ? '' : ' audio'}"
  role="group"
  aria-label={facing}
  bind:this={stageEl}
  onclick={stageClick}
  onpointerdown={onDown}
  onpointerenter={(e) => rb.onPointerEnter(e)}
  onpointerleave={(e) => rb.onPointerLeave(e)}
>
  {#if isVideo}
    <!-- playback is started by autoplayMedia() so the element carries no autoplay attribute -->
    <video
      class="il-media"
      src={url}
      playsinline
      preload="auto"
      bind:this={el}
      onplay={() => (playing = true)}
      onpause={() => (playing = false)}
      ontimeupdate={() => (cur = el?.currentTime || 0)}
      onloadedmetadata={() => (dur = el?.duration || 0)}
      onclick={toggle}
    >
      <track kind="captions" />
    </video>
  {:else}
    <div class="il-audio-face">
      <span class="il-audio-name">{facing}</span>
      <audio
        src={url}
        bind:this={el}
        onplay={() => (playing = true)}
        onpause={() => (playing = false)}
        ontimeupdate={() => (cur = el?.currentTime || 0)}
        onloadedmetadata={() => (dur = el?.duration || 0)}
      ></audio>
    </div>
  {/if}

  <header class="il-head{raised ? ' raised' : ''}">
    <span class="il-name">{facing}</span>
  </header>

  <div class="il-bar{raised ? ' raised' : ''}">
    {#if isVideo}
      <div
        class="il-scrub"
        role="slider"
        tabindex="0"
        aria-label="position"
        aria-valuemin="0"
        aria-valuemax={dur}
        aria-valuenow={cur}
        onpointerdown={scrubDown}
        onpointermove={scrubMove}
        onpointerup={scrubUp}
        onpointercancel={scrubUp}
        onkeydown={scrubKey}
      >
        <div class="il-fill" style:width="{((dur > 0 ? (cur / dur) * 100 : 0)).toFixed(3)}%"></div>
      </div>
    {/if}
    <div class="il-bar-row" role="toolbar">
      {#each actions as a, i (i)}
        <Button variant="ghost" label={a.label} onclick={(e) => a.onclick?.(e)} />
      {/each}
    </div>
  </div>
</div>
