<script>
  // multi line input
  // enter submits and shift enter newlines in raw mode; markdown swaps in the wysiwyg surface
  import MD from '#lib/FileViewer/Stages/MD.svelte';

  let {
    rows = 4,
    placeholder = '',
    value = $bindable(''),
    markdown = false,
    font = '',
    onEnter = () => {}
  } = $props();
</script>

{#if markdown}
  <MD bind:value {font} />
{:else}
  <textarea
    class="ui-input"
    {rows}
    {placeholder}
    bind:value
    onkeydown={(e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        onEnter?.();
      }
    }}
  ></textarea>
{/if}
