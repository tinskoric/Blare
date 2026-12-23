<script>
  // the audio stage
  // gray waveform filling out in the accent gradient as the track plays
  // the host owns the media element
  import WaveSurfer from 'wavesurfer.js';
  import { cssVar, pairGrad, markViewerReady } from '#lib/Styles/blare.js';
  import './Audio.css';

  let { url = '', mediaEl = null } = $props();

  let waveEl = $state(null);

  $effect(() => {
    if (!url || !mediaEl || !waveEl) return;

    // position reads through the played fill, not a playhead bar
    const inst = WaveSurfer.create({
      container: waveEl,
      media: mediaEl,
      height: 'auto',
      waveColor: cssVar('--ui-muted'),
      progressColor: pairGrad(),
      cursorWidth: 0,
      hideScrollbar: true,
      dragToSeek: true
    });

    inst.on('ready', () => markViewerReady(url));

    // the gradient carries fixed pixel coordinates, so rebuild it on resize
    const ro = new ResizeObserver(() => inst.setOptions({ progressColor: pairGrad() }));
    ro.observe(waveEl);

    return () => { ro.disconnect(); inst.destroy(); };
  });
</script>

<div class="au">
  <div class="au-wave" bind:this={waveEl}></div>
</div>
