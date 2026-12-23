<script>
  // knobless accent gradient bar that swells from its center while held
  // the value bubble appears only during a drag and tracks the pointer
  // vertical bars carry the bubble to their left
  import './Slider.css';

  let {
    value = $bindable(0),
    min = 0,
    max = 100,
    // zero means continuous
    step = 0,
    // number or percent bubble formatting
    valType = 'number',
    // per step bubble text
    labels = null,
    orientation = 'horizontal',
    // drag lifecycle: hosts hide labels mid drag
    onactive,
    oncommit
  } = $props();

  let trackEl;
  let bubEl = $state(null);
  let active = $state(false);

  const span = $derived(max - min);

  function snap(v) {
    if (!step) return v;
    const s = Math.max(0, step);
    return min + Math.round((v - min) / s) * s;
  }

  const frac = $derived(span > 0 ? (value - min) / span : 0);

  // keyboard nudges move the fill but never summon the bubble
  function onKey(e) {
    const s = step || span / 20;
    if (e.key === 'ArrowUp') { e.preventDefault(); value = snap(Math.min(max, value + s)); }
    if (e.key === 'ArrowDown')  { e.preventDefault(); value = snap(Math.max(min, value - s)); }
    if (e.key === 'Home')  { e.preventDefault(); value = snap(min); }
    if (e.key === 'End')   { e.preventDefault(); value = snap(max); }
  }

  // the growth itself is the position feedback
  const bubbleFs = $derived(active ? 0.7 + 1.7 * frac : 0.7);

  function labelFor(v) {
    if (!labels || !step) return null;
    const i = Math.min(labels.length - 1, Math.max(0, Math.round((v - min) / step)));
    return labels[i] ?? null;
  }

  const bubbleText = $derived.by(() => {
    const l = labelFor(value);
    if (l !== null) return l;
    if (valType === 'percent') return `${Math.round(frac * 100)}%`;
    return Number.isInteger(step) || !step ? Math.round(value).toString() : (+value).toFixed(2);
  });

  // measured half extents keep the bubble inside the slider
  let halfW = $state(20);
  let halfH = $state(12);
  $effect(() => {
    void bubbleText; void bubbleFs; void active;
    if (!bubEl) return;
    halfW = bubEl.offsetWidth / 2 || 20;
    halfH = bubEl.offsetHeight / 2 || 12;
  });

  const bubbleLeft = $derived(`clamp(${halfW}px, ${(frac * 100).toFixed(3)}%, calc(100% - ${halfW}px))`);
  const bubbleTop = $derived(`clamp(${halfH}px, ${(100 - frac * 100).toFixed(3)}%, calc(100% - ${halfH}px))`);

  function apply(e) {
    const r = trackEl.getBoundingClientRect();
    const p = orientation === 'vertical'
      ? Math.max(0, Math.min(1, (r.bottom - e.clientY) / r.height))
      : Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    value = snap(min + p * span);
  }

  // the slider owns the gesture outright so ancestor pans never hear it
  function down(e) {
    e.stopPropagation();
    active = true;
    onactive?.(true);
    try { trackEl.setPointerCapture(e.pointerId); } catch {}
    apply(e);
  }

  function up() {
    if (!active) return;
    active = false;
    onactive?.(false);
    oncommit?.(value);
  }
</script>

<div class="sd{orientation === 'vertical' ? ' vertical' : ''}">
  <div class="sd-vmain">
    <div
      class="sd-track{active ? ' active' : ''}"
      style:--fill="{(frac * 100).toFixed(3)}%"
      role="slider"
      tabindex="0"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      bind:this={trackEl}
      onpointerdown={down}
      onpointermove={(e) => active && apply(e)}
      onpointerup={up}
      onpointercancel={up}
      onkeydown={onKey}
    ></div>
  </div>

  <span
    class="sd-bubble{active ? ' active' : ''}{orientation === 'vertical' ? ' vertical' : ''}"
    bind:this={bubEl}
    style:font-size="{bubbleFs}rem"
    style:left={orientation === 'horizontal' ? bubbleLeft : undefined}
    style:top={orientation === 'vertical' ? bubbleTop : undefined}
  >{bubbleText}</span>
</div>
