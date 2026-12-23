<script>
  // the full page loading curtain: black ground with the ring centered
  // fades out when the last holder releases, then unmounts
  import ProgressRing from './ProgressRing.svelte';
  import { curtain } from './curtain.svelte.js';
  import { SLIDE_DUR } from '#lib/Animations/timing.js';
  import './LoadingCurtain.css';

  const visible = $derived(curtain.count > 0);
  let mounted = $state(curtain.count > 0);
  let leaving = $state(false);
  let timer;

  $effect(() => {
    if (visible) {
      clearTimeout(timer);
      leaving = false;
      mounted = true;
    } else if (mounted) {
      leaving = true;
      timer = setTimeout(() => {
        mounted = false;
        leaving = false;
      }, SLIDE_DUR + 40);
    }
  });
  $effect(() => () => clearTimeout(timer));
</script>

{#if mounted}
  <div class="curtain{leaving ? ' leaving' : ''}" role="status" aria-live="polite" aria-label="loading">
    <ProgressRing />
  </div>
{/if}
