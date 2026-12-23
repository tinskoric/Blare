<script>
  // squared switch: accent track on, reserved track off
  import './ToggleSwitch.css';

  let { label = '', checked = $bindable(false), disabled = false } = $props();

  function toggle() {
    if (!disabled) checked = !checked;
  }
</script>

<label class="sw{disabled ? ' disabled' : ''}">
  {#if label}<span class="sw-label">{label}</span>{/if}
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    {disabled}
    onclick={toggle}
  >
    <span class="sw-knob"></span>
  </button>
</label>
