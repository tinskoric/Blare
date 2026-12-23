<script>
  // tabs colored by accent, no underline bars; the active key is bindable
  // switching slides panes from and to the browser edges but never drags
  // the secondary ground lives on each pane so the color follows the content
  // tabs read like headings and content steps up one size rung
  import { tick } from 'svelte';
  import Button from '#lib/Inputs/Button.svelte';
  import { reducedMotion } from '#lib/Animations/timing.js';
  import { slidePanes } from '#lib/Animations/transitions.js';
  import './Pivot.css';

  let { tabs = [], active = $bindable(tabs[0]?.key), panes = {} } = $props();

  let current = $state(active);
  let prev = $state(null);
  let stackEl = $state(null);
  let leaveEl = $state(null);
  let enterEl = $state(null);
  let gen = 0;
  let run = null;

  async function go(key) {
    if (key === current) return;
    const from = tabs.findIndex((t) => t.key === current);
    const to = tabs.findIndex((t) => t.key === key);
    const d = to >= from ? 1 : -1;
    const outgoing = current;

    current = key;
    active = key;

    const my = ++gen;
    if (run) { run.cancel(); run = null; }

    if (reducedMotion()) { prev = null; return; }

    prev = outgoing;
    await tick();
    if (my !== gen) return;

    const chip = slidePanes(leaveEl, enterEl, d, stackEl);
    run = chip;
    await chip.finished;
    if (my !== gen) return;
    run = null;
    prev = null;
  }

  $effect(() => {
    if (active !== current) go(active);
  });
</script>

<div class="pivot">
  <div class="pivot-head" role="tablist">
    {#each tabs as t (t.key)}
      <Button unstyled class="ui-tab pivot-tab{current === t.key ? ' active' : ''}"
        role="tab" aria-selected={current === t.key}
        label={t.label} onclick={() => go(t.key)} />
    {/each}
  </div>
  <div class="pivot-body">
    <div class="pivot-stack" bind:this={stackEl}>
      {#if prev && panes[prev]}
        {#key prev}
          <div class="pivot-pane leaving" aria-hidden="true" bind:this={leaveEl}>
            {@render panes[prev]()}
          </div>
        {/key}
      {/if}
      {#if panes[current]}
        {#key current}
          <div class="pivot-pane" bind:this={enterEl}>
            {@render panes[current]()}
          </div>
        {/key}
      {/if}
    </div>
  </div>
</div>
