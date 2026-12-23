<script>
  // dropdown shaped search
  // closed it is one trigger row; open, the first row is the input and results sit below it
  import { useExpand, BORD } from './expandList.svelte.js';
  import './Search.css';

  let { value = $bindable(''), getSuggestions = () => [], placeholder = 'search' } = $props();

  let boxEl = $state(null);
  let colEl = $state(null);
  let inputRowEl = $state(null);
  let closeRowEl = $state(null);
  let trigEl = $state(null);
  let query = $state('');

  // getter objects let the expand machine track plain state refs
  const box = { get el() { return boxEl; } };
  const col = { get el() { return colEl; } };
  const inputRow = { get el() { return inputRowEl; } };

  const ex = useExpand({
    box, col,
    centerOnOpen: () => inputRow.el,
    centerOnClose: () => closeRowEl ?? inputRow.el
  });

  const picks = $derived.by(() => {
    if (!query.trim()) return [];
    const seen = new Set();
    const out = [];
    for (const s of getSuggestions(query) ?? []) {
      if (seen.has(s.label)) continue;
      seen.add(s.label);
      out.push(s);
    }
    return out;
  });

  function openBox() {
    closeRowEl = null;
    ex.open(trigEl?.getBoundingClientRect().height ?? 40);
  }

  function pick(s, rowEl) {
    closeRowEl = rowEl;
    value = s.label;
    ex.close();
  }

  function escapeClose() {
    if (ex.isOpen()) {
      query = value;
      closeRowEl = null;
      ex.close();
    }
  }
  function outside(e) {
    if (!ex.isOpen() || !e.target.isConnected || box.el?.contains(e.target)) return;
    escapeClose();
  }

  // attachment: focus the input the moment the box mounts
  function autofocus(el) { el.focus(); }

  // while open, track the result list height as typing changes it
  $effect(() => {
    void picks;
    if (ex.phase !== 'open' || !boxEl || !colEl) return;
    boxEl.style.height = `${colEl.getBoundingClientRect().height + 2 * BORD}px`;
  });
</script>

<svelte:window onclick={outside} />

<div class="sr{ex.phase === 'open' ? ' open' : ''}">
  {#if ex.phase === 'closed'}
    <button class="sr-trigger{value ? ' filled' : ''}" onclick={openBox} bind:this={trigEl}>
      {value || placeholder}
    </button>
  {:else}
    <div class="sr-box" role="listbox" tabindex="-1" aria-label={placeholder} bind:this={boxEl}>
      <div class="sr-col" bind:this={colEl}>
        <div class="sr-input-row" bind:this={inputRowEl}>
          <input
            class="sr-input"
            bind:value={query}
            {placeholder}
            spellcheck="false"
            {@attach autofocus}
            onkeydown={(e) => e.key === 'Escape' && escapeClose()}
          />
        </div>
        {#each picks as s (s.label)}
          <button
            class="sr-option{s.label === value ? ' selected' : ''}"
            role="option"
            aria-selected={s.label === value}
            onclick={(e) => pick(s, e.currentTarget)}
          >
            <span>{s.label}</span>
            {#if s.meta}<span class="sr-meta">{s.meta}</span>{/if}
          </button>
        {/each}
      </div>
    </div>
  {/if}
</div>
