<script>
  // the tile
  // folders wear the blare bg plus glyph pool files wear thumb art waveform or glyph faces
  // a manual thumb prop always wins for video/image faces and skips extraction
  // otherwise the sibling poster is tried first (cheap and cached), then
  // video pulls cover art -> frame capture; audio pulls embedded cover art
  // a file tile without a url falls back to /assets/<title> so media tiles need no wiring
  // signage shows a message over reserved ground with optional custom bg and icon
  // nothing fires on pointer down the tap or swipe verdict lands at release
  // touch never tilts or captures the pointer: the browser keeps the swipe and taps commit on release
  import { blareFilter, accentTint, getWaveface, audioArt, videoArt, videoThumb, videoPoster } from '#lib/Styles/blare.js';
  import { themeState } from '#lib/Styles/theme.svelte.js';
  import './Tile.css';

  let {
    title = '', size = 'medium', kind = 'file', format = 'other',
    preview = '', url = '', art = '', thumb = '', text = '', icon = '', bg = '',
    selected = false, blares = [], fileIcons = [], folderIcons = [], linkIcons = [],
    onclick, oncontextmenu
  } = $props();

  const TILT_DEG = 10;
  const LINGER = 80;
  const DRAG_PX = 10;

  let btnEl = $state(null);
  let pressing = $state(false);
  let variantRaw = $state(null);
  let bgFilter = $state('');
  let fxFilter = $state('');
  let linTimer;
  let pressPt = null;
  let bgUrl = $state('');
  let autoArt = $state('');
  let artChecked = $state(false);
  let pressed = false;

  $effect(() => { bgUrl = blares.length ? blares[Math.floor(Math.random() * blares.length)] : ''; });

  const isFolder = $derived(kind === 'folder');
  const isSign = $derived(kind === 'signage');
  const isFile = $derived(!isFolder && !isSign);

  // media files live in /assets so a filename as title is enough to locate the file
  const srcUrl = $derived(
    url || (isFile && /\.[a-z0-9]+$/i.test(title) ? `/assets/${encodeURIComponent(title)}` : '')
  );

  // any declared manual art suppresses automatic extraction
  const manualFace = $derived(!!(thumb || art || preview));

  // pull embedded art for audio and video when no manual art was given
  // video order: build-time sibling poster -> embedded cover -> captured frame
  $effect(() => {
    const u = srcUrl;
    if (!isFile || !u || manualFace) { autoArt = ''; artChecked = true; return; }
    if (format !== 'audio' && format !== 'video') { autoArt = ''; artChecked = true; return; }

    let dead = false;
    artChecked = false;

    if (format === 'audio') {
      audioArt(u).then((a) => {
        if (dead) return;
        autoArt = a || '';
        artChecked = true;
      });
    } else {
      (async () => {
        let src = await videoPoster(u);
        if (!src) src = await videoArt(u);
        if (!src) src = await videoThumb(u);
        if (dead) return;
        autoArt = src || '';
        artChecked = true;
      })();
    }

    return () => { dead = true; };
  });

  // audio art: declared art wins then preview then a manual thumb then embedded cover
  const audioFace = $derived(isFile && format === 'audio' ? (art || preview || thumb || autoArt) : '');
  const hasArt = $derived(!!audioFace);
  // image/video face: manual thumb wins then preview then automatic
  const visualFace = $derived(
    isFile && (format === 'image' || format === 'video') ? (thumb || preview || autoArt) : ''
  );
  const wantsThumb = $derived(!!audioFace || !!visualFace);
  const thumbSrc = $derived(audioFace || visualFace);
  const isWave = $derived(isFile && format === 'audio' && !hasArt && artChecked && !!srcUrl);
  const usesBlareBg = $derived((isFolder || (isFile && !wantsThumb)) && !!bgUrl);

  const iconPool = $derived(
    isFolder
      ? (format === 'external' ? linkIcons : folderIcons)
      : (isFile && !wantsThumb && !isWave) ? fileIcons : []
  );
  const useIcon = $derived(iconPool.length > 0);

  const signMask = $derived(isSign && icon ? `url("data:image/svg+xml;utf8,${encodeURIComponent(icon)}")` : 'none');
  const signBg = $derived(isSign ? bg : '');

  const defaultRaw = $derived(iconPool[0] ?? null);
  const iconRaw = $derived(pressing && variantRaw ? variantRaw : defaultRaw);
  const maskUri = $derived(iconRaw ? `url("data:image/svg+xml;utf8,${encodeURIComponent(iconRaw)}")` : 'none');

  const showExt = $derived(isFile && !wantsThumb && !isWave);
  const ext = $derived(showExt && title.includes('.') ? title.split('.').pop().toUpperCase() : '');
  const tileLabel = $derived(isFolder ? title : ext);

  // ---- the waveface the cached themed svg resolved per url and theme ----
  let waveface = $state('');

  $effect(() => {
    if (!isWave) { waveface = ''; return; }
    let dead = false;
    const theme = themeState.name;
    getWaveface(srcUrl, theme).then((uri) => { if (!dead) waveface = uri; });
    return () => { dead = true; };
  });

  // ---- press effects shared by mouse down touch hold and touch tap commit ----
  function pressOn() {
    if (useIcon) {
      pressing = true;
      variantRaw = iconPool[Math.floor(Math.random() * iconPool.length)];
      bgFilter = blareFilter('--ui-accent');
    } else if (wantsThumb) {
      fxFilter = blareFilter('--ui-accent', false);
    } else {
      fxFilter = accentTint('--ui-accent', false);
    }
  }

  function pressOff() {
    pressing = false;
    bgFilter = '';
    fxFilter = '';
  }

  function tileDown(e) {
    if (selected) return;
    pressPt = { x: e.clientX, y: e.clientY };
    // touch keeps the browser's gesture: no tilt, no capture, no press flash yet
    if (e.pointerType === 'touch') return;
    applyTilt(e);
    if (btnEl) { try { btnEl.setPointerCapture(e.pointerId); } catch {} }
    pressOn();
  }

  function tiltMove(e) {
    if (!pressed || selected) return;
    if (pressPt && Math.hypot(e.clientX - pressPt.x, e.clientY - pressPt.y) > DRAG_PX) {
      pressed = false;
      pressOff();
      tiltReset();
      return;
    }
    if (e.pointerType !== 'touch') applyTilt(e);
  }

  function tileUp(e) {
    const tapped = !!pressPt && Math.hypot(e.clientX - pressPt.x, e.clientY - pressPt.y) < DRAG_PX;
    if (e.pointerType === 'touch' && pressed && tapped) pressOn();
    tiltReset();
    pressPt = null;
    clearTimeout(linTimer);
    linTimer = setTimeout(pressOff, LINGER);
  }

  function tileCancel() {
    tiltReset();
    pressPt = null;
    pressOff();
  }

  $effect(() => () => { clearTimeout(linTimer); tiltReset(); });

  function applyTilt(e) {
    if (!btnEl) return;
    const r = btnEl.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width - 0.5;
    const ny = (e.clientY - r.top) / r.height - 0.5;
    btnEl.style.transform =
      `perspective(1000px) rotateY(${(nx * TILT_DEG).toFixed(2)}deg) rotateX(${(-ny * TILT_DEG).toFixed(2)}deg)`;
    const d = Math.min(1, Math.hypot(nx, ny) / 0.7);
    btnEl.style.setProperty('--gx', nx.toFixed(3));
    btnEl.style.setProperty('--gy', ny.toFixed(3));
    btnEl.style.setProperty('--gs', (1 + 0.14 * d).toFixed(3));
  }
  function tiltReset() {
    pressed = false;
    if (btnEl) {
      btnEl.style.transform = '';
      btnEl.style.setProperty('--gx', '0');
      btnEl.style.setProperty('--gy', '0');
      btnEl.style.setProperty('--gs', '1');
    }
  }
</script>

<button
  class="tile {size}{isSign ? ' signage' : ''}{selected ? ' selected' : ''}{pressing ? ' pressing' : ''}"
  bind:this={btnEl}
  style:--m={maskUri}
  style:--sm={signMask}
  style:--sb={signBg ? `url("${signBg}")` : 'none'}
  onpointerdown={(e) => { pressed = true; tileDown(e); }}
  onpointermove={tiltMove}
  onpointerup={tileUp}
  onpointercancel={tileCancel}
  ondragstart={(e) => e.preventDefault()}
  onclick={() => onclick?.(btnEl)}
  oncontextmenu={(e) => { e.preventDefault(); oncontextmenu?.(e); }}
>
  {#if useIcon}
    {#if usesBlareBg}
      <img class="tile-bg" src={bgUrl} alt="" aria-hidden="true" draggable="false" loading="lazy" decoding="async" style:filter={bgFilter} />
      <span class="tile-tint" aria-hidden="true"></span>
    {/if}
    <span class="tile-icon tile-fx ui-mask" style:--mask-src={maskUri} aria-hidden="true"></span>
  {:else if isWave}
    {#if usesBlareBg}
      <img class="tile-bg" src={bgUrl} alt="" aria-hidden="true" draggable="false" loading="lazy" decoding="async" style:filter={bgFilter} />
      <span class="tile-tint" aria-hidden="true"></span>
    {/if}
    {#if waveface}
      <img class="tile-waveface tile-fx" src={waveface} alt="" aria-hidden="true" draggable="false" decoding="async" style:filter={fxFilter} />
    {/if}
  {:else if isSign}
    {#if signBg}
      <img class="tile-bg" src={signBg} alt="" aria-hidden="true" draggable="false" decoding="async" />
      <span class="tile-scrim" aria-hidden="true"></span>
    {/if}
    <span class="tile-sign tile-fx" style:filter={fxFilter}>
      {#if signMask !== 'none'}<span class="tile-sign-icon ui-mask" style:--mask-src={signMask} aria-hidden="true"></span>{/if}
      <span class="tile-sign-msg">{text || title}</span>
    </span>
  {/if}

  {#if tileLabel}
    <span class="tile-ext">{tileLabel}</span>
  {/if}

  {#if wantsThumb}
    <img class="tile-preview tile-fx" src={thumbSrc} alt="" loading="lazy" decoding="async" draggable="false" style:filter={fxFilter} />
  {/if}

  {#if !isSign}
    <span class="tile-title">{title}</span>
  {/if}
</button>
