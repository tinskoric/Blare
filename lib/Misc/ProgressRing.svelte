<script>
  // the orbit progress ring
  // five dots ride rotated wrappers through one delayed orbit animation
  import './ProgressRing.css';

  let { size = '2.5rem', label = 'loading' } = $props();
</script>

<div class="progress-ring" role="status" aria-label={label} style:--ring-size={size}>
  {#each Array(5) as _, i (i)}
    <div class="progress-ring__wrap">
      <div class="progress-ring__circle"></div>
    </div>
  {/each}
</div>
