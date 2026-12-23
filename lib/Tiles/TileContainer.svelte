<script>
  // the tile flow: a fluid dense cell grid, square by literal arithmetic
  // one ResizeObserver reads the wrap width, divides it into cells after subtracting the real rendered gap,
  // and sets both the column tracks and the row height as literal pixel strings
  // grains: 16 wide, 8 mid, 4 on mobile
  import './TileContainer.css';

  let { children } = $props();

  const G16 = 1088;
  const G8 = 504;
  const EDGE = 2; // breathing room so the selection ring never clips against the pane

  let el = $state(null);
  let gridEl = $state(null);
  let cw = $state(0);
  let cellPx = $state(0);

  $effect(() => {
    if (!el || !gridEl) return;
    const upd = () => {
      cw = el.clientWidth - EDGE * 2;
      // the real rendered gap from the cascade, never an assumed rem conversion
      const gap = parseFloat(getComputedStyle(gridEl).columnGap) || 0;
      const cells = cw >= G16 ? 16 : cw >= G8 ? 8 : 4;
      cellPx = Math.max(24, (cw - (cells - 1) * gap) / cells);
    };
    upd();
    const ro = new ResizeObserver(upd);
    ro.observe(el);
    return () => ro.disconnect();
  });

  const cells = $derived(cw >= G16 ? 16 : cw >= G8 ? 8 : 4);
  const colsCss = $derived(`repeat(${cells}, ${cellPx.toFixed(2)}px)`);
  const rowsCss = $derived(cellPx ? cellPx.toFixed(2) + 'px' : '88px');

  // dev guard: every folder or file tile in this flow must be square within 1px
  $effect(() => {
    if (!gridEl) return;
    void cells; void cellPx;
    const raf = requestAnimationFrame(() => {
      for (const child of gridEl.children) {
        const cls = child.className ?? '';
        if (!/(\s|^)(small|medium|large)(\s|$)/.test(cls) || cls.includes('signage')) continue;
        if (Math.abs(child.offsetWidth - child.offsetHeight) > 1) {
          console.warn('[kit] tile not square:', cls.trim(), `${child.offsetWidth}x${child.offsetHeight}`);
        }
      }
    });
    return () => cancelAnimationFrame(raf);
  });
</script>

<div class="tc-wrap" bind:this={el}>
  <div
    class="tile-container"
    bind:this={gridEl}
    style:grid-template-columns={colsCss}
    style:grid-auto-rows={rowsCss}
  >
    {@render children?.()}
  </div>
</div>
