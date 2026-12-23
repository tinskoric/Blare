<script>
  // crumb row when the trail is short, round back button when crumbs are off or the trail is deep
  // the page title is never truncated: the panorama title driver scales it to fit
  import './Breadcrumbs.css';
  import Button from '#lib/Inputs/Button.svelte';

  let { crumbs = [], showBreadcrumbs = true, onnavigate } = $props();

  const ancestors = $derived(crumbs.slice(0, -1));
  const current = $derived(crumbs[crumbs.length - 1]);

  const useRow = $derived(showBreadcrumbs && ancestors.length > 0 && ancestors.length < 4);
  const useBack = $derived(ancestors.length > 0 && !useRow);

  // nearest ancestor full brightness, each step back loses 0.2 down to a 0.2 floor
  const shade = (i) => Math.max(0.2, 1 - 0.2 * (ancestors.length - i));

  // crumbs stay short nav tokens, the page title is printed whole
  const trunc = (s) => (s?.length > 12 ? s.slice(0, 9) + '...' : (s ?? ''));
</script>

<div class="crumbs">
  {#if useRow}
    <nav class="crumb-row">
      {#each ancestors as a, i (i)}
        <Button unstyled class="crumb" label={trunc(a.label)} onclick={() => onnavigate?.(a)} />
      {/each}
    </nav>
  {/if}

  <div class="title-row">
    {#if useBack}
      <Button round label="←" ariaLabel="Back" onclick={() => onnavigate?.(ancestors.at(-1))} />
    {/if}
    <h1 class="ui-title page-title">{current?.label ?? ''}</h1>
  </div>
</div>
