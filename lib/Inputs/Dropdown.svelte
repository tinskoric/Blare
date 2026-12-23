<script>
  // wp8 style in-flow dropdown
  // opens from the trigger with the selection centered, collapses onto the new pick
  // dropup grows upward for bottom bars
  import { useExpand } from './expandList.svelte.js';
  import './Dropdown.css';

  let {
    value = $bindable(''),
    options = [],
    label = '',
    placeholder = 'select',
    disabled = false,
    dropup = false
  } = $props();

  let boxEl = $state(null);
  let colEl = $state(null);
  let trigEl = $state(null);
  let hovVal = $state(null);
  let holdVal = $state(null);

  const box = { get el() { return boxEl; } };
  const col = { get el() { return colEl; } };

  const selectedRow = () => colEl?.querySelector('.dd-option.selected') ?? null;
  const ex = useExpand({ box, col, centerOnOpen: selectedRow, centerOnClose: selectedRow });

  const selectedLabel = $derived(options.find((o) => o.value === value)?.label ?? placeholder);

  function openList() {
    if (disabled) return;
    hovVal = null;
    ex.open(trigEl?.getBoundingClientRect().height ?? 40);
  }

  function choose(v) {
    if (!ex.isOpen()) return;
    value = v;
    hovVal = null;
    ex.close();
  }
  function close() {
    if (ex.isOpen()) { hovVal = null; ex.close(); }
  }
  function outside(e) {
    if (!ex.isOpen() || !e.target.isConnected || e.target.closest?.('.dd')) return;
    ex.close();
  }

  // mouse hover is explicit and deterministic
  function onOver(e) {
    if (e.pointerType === 'touch') return;
    const opt = e.target.closest?.('.dd-option');
    hovVal = opt ? opt.dataset.value : null;
  }
  const onLeave = () => (hovVal = null);

  // touch hold moves with the finger and picks on release
  const optFromPoint = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.dd-option') ?? null;
  function tDown(e) {
    if (e.pointerType !== 'touch') return;
    const opt = optFromPoint(e);
    holdVal = opt ? opt.dataset.value : null;
  }
  function tMove(e) {
    if (holdVal === null) return;
    const opt = optFromPoint(e);
    holdVal = opt ? opt.dataset.value : null;
  }
  function tUp(e) {
    if (holdVal === null) return;
    const opt = optFromPoint(e);
    holdVal = null;
    if (opt) choose(opt.dataset.value);
  }
</script>

<svelte:window onclick={outside} onkeydown={(e) => e.key === 'Escape' && close()} />

<div class="dd{disabled ? ' disabled' : ''}">
  {#if label}<span class="dd-label ui-label">{label}</span>{/if}

  <div class="dd-sizer" aria-hidden="true">
    {#each options as o (o.value)}<div>{o.label}</div>{/each}
  </div>

  {#if ex.phase === 'closed'}
    <button class="dd-trigger" {disabled} onclick={openList} bind:this={trigEl}>
      {selectedLabel}
    </button>
  {:else}
    <div
      class="dd-box{dropup ? ' dropup' : ''}"
      role="listbox"
      tabindex="-1"
      aria-label={label || placeholder}
      bind:this={boxEl}
      onpointerover={onOver}
      onpointerleave={onLeave}
      onpointerdown={tDown}
      onpointermove={tMove}
      onpointerup={tUp}
      onpointercancel={() => (holdVal = null)}
    >
      <ul class="dd-list" bind:this={colEl}>
        {#each options as o (o.value)}
          <li>
            <button
              class="dd-option{o.value === value ? ' selected' : ''}{ex.phase === 'open' && hovVal === o.value ? ' hov' : ''}{holdVal === o.value ? ' held' : ''}"
              data-value={o.value}
              role="option"
              aria-selected={o.value === value}
              onclick={() => choose(o.value)}
            >{o.label}</button>
          </li>
        {/each}
      </ul>
    </div>
    {#if dropup}
      <div class="dd-slot" style:height="{ex.trigH}px" aria-hidden="true"></div>
    {/if}
  {/if}
</div>
