<script>
  // fixed popover menu at the pointer
  // the root is display: contents so the menu stays viewport anchored
  // hosts inside the panorama must portal it
  import Button from '#lib/Inputs/Button.svelte';
  import './ContextMenu.css';

  let items = $state([]);
  let vis = $state(false);
  let px = $state(0);
  let py = $state(0);
  let slideDown = $state(true);
  let menuEl = $state(null);

  const rem = (r) => parseFloat(getComputedStyle(document.documentElement).fontSize) * r;

  export function openAt(x, y, menu) {
    items = menu ?? [];
    slideDown = y < window.innerHeight * 0.6;
    px = x;
    py = y;
    vis = true;
    queueMicrotask(() => {
      if (!menuEl) return;
      const r = menuEl.getBoundingClientRect();
      const pad = rem(0.5);
      px = Math.min(px, window.innerWidth - r.width - pad);
      py = Math.max(slideDown ? py : pad, Math.min(py, window.innerHeight - r.height - pad));
    });
  }

  const close = () => (vis = false);
  function outside(e) {
    if (vis && !menuEl?.contains(e.target)) close();
  }
  function fire(item) {
    if (item.disabled) return;
    close();
    item.action?.();
  }
</script>

<svelte:window onclick={outside} onkeydown={(e) => e.key === 'Escape' && vis && close()} onblur={close} />

<div class="cm-root">
  {#if vis}
    <div
      class="cm"
      style:left="{px}px"
      style:top="{py}px"
      tabindex="-1"
      role="menu"
      bind:this={menuEl}
      oncontextmenu={(e) => e.preventDefault()}
    >
      {#each items as item, i (i)}
        <Button
          unstyled
          class="cm-item{item.danger ? ' danger' : ''}"
          disabled={item.disabled}
          role="menuitem"
          label={item.label}
          onclick={() => fire(item)}
        />
      {/each}
    </div>
  {/if}
</div>
