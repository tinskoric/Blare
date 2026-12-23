<script>
  // the text stage
  // md and qmd edit live in milkdown; code files edit raw with prism highlighting
  // beneath a transparent textarea; everything else stays plain raw
  import MD from './MD.svelte';
  import ContextMenu from '#lib/Misc/ContextMenu.svelte';
  import { attachPortal } from '#lib/Layouts/portal.js';
  import { viewerPrefs } from '../viewerOptions.svelte.js';
  import { menuFor } from '#lib/Misc/contextMenus.js';
  import Prism from 'prismjs';
  import './Text.css';

  let { value = $bindable(''), name = '', font = '' } = $props();

  let rawEl = $state(null);
  let preEl = $state(null);
  let ctx;
  let mdRef = $state(null);

  const ext = $derived((name.split('.').pop() ?? '').toLowerCase());
  const isMd = $derived(['md', 'qmd'].includes(ext));

  // every prism grammar lazy loads per extension through the #langs alias
  const GRAMMAR = import.meta.glob('#langs/prism-*.js');
  const FILE_LANGS = {
    js: 'javascript', mjs: 'javascript', cjs: 'javascript', jsx: 'jsx',
    ts: 'typescript', tsx: 'tsx',
    json: 'json', css: 'css', scss: 'scss',
    html: 'markup', htm: 'markup', xml: 'markup', svg: 'markup',
    py: 'python', rb: 'ruby', jl: 'julia',
    sh: 'bash', bash: 'bash', zsh: 'bash',
    yml: 'yaml', yaml: 'yaml',
    r: 'r', go: 'go', lua: 'lua', sql: 'sql'
  };
  // grammar prerequisites walked before the target loads
  const DEPS = {
    jsx: ['markup'], tsx: ['jsx', 'typescript'],
    javascript: ['markup'], typescript: ['jsx']
  };

  let lang = $state('');
  let hl = $state('');

  $effect(() => {
    const target = FILE_LANGS[ext] ?? (/^[a-z0-9]+$/.test(ext) ? ext : '');
    if (!target) { lang = ''; hl = ''; return; }

    // already loaded: paint immediately
    if (Prism.languages[target]) { lang = target; hl = Prism.highlight(value, Prism.languages[target], target); return; }

    // load the prerequisite chain then the grammar chunk
    const chain = [...new Set([...(DEPS[target] ?? []), target])];
    Promise.all(chain.map(async (dep) => {
      if (Prism.languages[dep]) return;
      // auto languages register themselves on the prism instance
      await GRAMMAR[`#langs/prism-${dep}.js`]?.();
    })).then(() => {
      if (Prism.languages[target]) {
        lang = target;
        hl = Prism.highlight(value, Prism.languages[target], target);
      } else {
        lang = ''; hl = '';
      }
    }).catch(() => { lang = ''; hl = ''; });
  });

  const isCode = $derived(lang !== '');
  const numsOn = $derived(isCode && viewerPrefs.lineNumbers);
  const lineCount = $derived(numsOn ? value.split('\n').length : 0);

  // raw pages grow with their content instead of scrolling internally
  $effect(() => {
    void value;
    if (!rawEl) return;
    rawEl.style.height = 'auto';
    rawEl.style.height = `${rawEl.scrollHeight}px`;
  });

  // the highlight mirror stays welded to the textarea scroll
  function syncScroll() {
    if (preEl && rawEl) {
      preEl.scrollTop = rawEl.scrollTop;
      preEl.scrollLeft = rawEl.scrollLeft;
    }
  }

  // the md menu is contextual: what was clicked decides what is offered
  function mdMenu(e) {
    e.preventDefault();
    if (!mdRef) return;
    const t = e.target;
    if (t.closest?.('table')) {
      mdRef.setCursor(e.clientX, e.clientY);
      ctx.openAt(e.clientX, e.clientY, menuFor('md-table', { md: mdRef }));
      return;
    }
    if (t.closest?.('a')) {
      ctx.openAt(e.clientX, e.clientY, menuFor('md-link', { href: t.closest('a')?.href }));
      return;
    }
    ctx.openAt(e.clientX, e.clientY, menuFor('md', { md: mdRef }));
  }

  // the raw menu runs clipboard ops on the selection
  function rawMenu(e) {
    e.preventDefault();
    ctx.openAt(e.clientX, e.clientY, menuFor('raw', { t: rawEl, set: (v) => (value = v) }));
  }
</script>

<!-- portaled: the panorama track transforms fixed coordinates, so the menu escapes to body -->
<div {@attach attachPortal}><ContextMenu bind:this={ctx} /></div>

<div class="stage tx-stage">
  <div class="sheet tx-page" style:font-family={font ? font : undefined}>
    {#if isMd}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="tx-md-host" oncontextmenu={mdMenu}>
        <MD bind:this={mdRef} bind:value {font} />
      </div>
    {:else if isCode}
      <!-- the highlight mirror beneath a transparent textarea: identical padding and
           typography keeps the caret honest -->
      <div class="tx-code-wrap{numsOn ? ' gutter' : ''}">
        {#if numsOn}
          <pre class="tx-gut" aria-hidden="true">{Array.from({ length: lineCount }, (_, i) => i + 1).join('\n')}</pre>
        {/if}
        <pre class="tx-hl" bind:this={preEl} aria-hidden="true"><code class="language-{lang}">{@html hl}</code></pre>
        <textarea
          class="ui-input tx-raw tx-code{numsOn ? ' gutter' : ''}"
          bind:value
          bind:this={rawEl}
          spellcheck="false"
          aria-label={name}
          oncontextmenu={rawMenu}
          onscroll={syncScroll}
        ></textarea>
      </div>
    {:else}
      <textarea
        class="ui-input tx-raw"
        bind:value
        bind:this={rawEl}
        spellcheck="false"
        aria-label={name}
        oncontextmenu={rawMenu}
      ></textarea>
    {/if}
  </div>
</div>
