<script>
  // the kit's one and only button
  // every click target anywhere routes through here
  import './Button.css';

  let {
    label = '',
    // default, secondary, outline, ghost, danger
    variant = 'default',
    // legacy alias for variant danger
    danger = false,
    round = false,
    // a plain button with zero kit classes
    unstyled = false,
    // present but inert
    muted = false,
    disabled = false,
    ariaLabel = '',
    class: classy = '',
    style: styleAttr = '',
    onclick,
    children,
    ...rest
  } = $props();

  // classes assemble as a plain string: dynamic class directives on internals broke the compiler
  const cls = $derived.by(() => {
    if (unstyled) return classy;
    const parts = [];
    if (round) parts.push('btn-round');
    else parts.push('ui-btn', danger ? 'danger' : variant);
    if (muted) parts.push('is-muted');
    if (classy) parts.push(classy);
    return parts.join(' ');
  });
</script>

<button
  type="button"
  class={cls}
  {disabled}
  style={styleAttr}
  onclick={(e) => onclick?.(e)}
  aria-label={round || ariaLabel ? (ariaLabel || label) : undefined}
  {...rest}
>
  {#if children}{@render children()}{:else}{label}{/if}
</button>
