<script>
  // the pdf stage
  // pages centered and scrollable over the stage ground with a live text layer
  // a re-render on resize keeps the reader's place instead of snapping to the top
  import { markViewerReady } from '#lib/Styles/blare.js';
  import { EXPAND_DUR } from '#lib/Animations/timing.js';
  import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
  import './Docs.css';

  let { url = '' } = $props();

  let stageEl = $state(null);
  let pagesEl = $state(null);
  let doc = $state(null);
  let gen = 0;

  let pdfjsLib = null;
  async function lib() {
    if (!pdfjsLib) {
      pdfjsLib = await import('pdfjs-dist');
      pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;
    }
    return pdfjsLib;
  }

  $effect(() => {
    if (!url) return;
    let dead = false;
    let task = null;
    (async () => {
      const pdfjs = await lib();
      if (dead) return;
      task = pdfjs.getDocument({ url });
      try {
        const d = await task.promise;
        if (!dead) doc = d;
      } catch {}
    })();
    return () => {
      dead = true;
      task?.destroy?.();
      doc = null;
    };
  });

  $effect(() => {
    if (!doc || !stageEl || !pagesEl) return;
    const myGen = ++gen;
    let dead = false;
    let width = stageEl.clientWidth;

    const render = async () => {
      const pdfjs = await lib();
      // capture the reader position before the pages swap
      const prevTop = stageEl.scrollTop;
      const prevHeight = pagesEl.scrollHeight || 1;
      const prevFrac = prevTop / prevHeight;

      pagesEl.replaceChildren();
      const p1 = await doc.getPage(1);
      const vw = p1.getViewport({ scale: 1 }).width;
      const s = Math.max(0.4, Math.min(3, (width - 48) / vw));

      for (let n = 1; n <= doc.numPages; n++) {
        if (dead || myGen !== gen) return;
        const page = await doc.getPage(n);
        const vp = page.getViewport({ scale: s });

        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);

        const text = document.createElement('div');
        text.className = 'pdf-text';

        const pageEl = document.createElement('div');
        pageEl.className = 'pdf-page sheet';
        pageEl.style.setProperty('--scale-factor', s);
        pageEl.style.setProperty('--total-scale-factor', s);
        pageEl.append(canvas, text);
        pagesEl.append(pageEl);

        await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
        if (n === 1) markViewerReady(url);
        if (dead || myGen !== gen) return;
        const tc = await page.getTextContent();
        const tl = new pdfjs.TextLayer({ textContentSource: tc, container: text, viewport: vp });
        await tl.render();
      }

      // restore the reader position proportionally after the re-render settles
      if (dead || myGen !== gen) return;
      requestAnimationFrame(() => {
        if (dead || myGen !== gen) return;
        const nextH = pagesEl.scrollHeight || 1;
        stageEl.scrollTop = prevTop > 0 ? prevFrac * nextH : 0;
      });
    };

    render();

    let t;
    const ro = new ResizeObserver(() => {
      const w = stageEl.clientWidth;
      if (w === width) return;
      width = w;
      clearTimeout(t);
      t = setTimeout(() => { if (!dead && myGen === gen) render(); }, EXPAND_DUR);
    });
    ro.observe(stageEl);

    return () => { dead = true; gen++; clearTimeout(t); ro.disconnect(); };
  });
</script>

<div class="stage pdf-stage" bind:this={stageEl}>
  <div class="pdf-pages" bind:this={pagesEl} aria-label="pdf document"></div>
</div>
