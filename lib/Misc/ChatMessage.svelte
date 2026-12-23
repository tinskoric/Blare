<script>
  // one chat message, fully left justified
  // missing pieces let the body slide over their space
  import './ChatMessage.css';

  let {
    avatar = '',
    username = '',
    // epoch ms, falsy hides it
    timestamp = null,
    onmenu,
    children
  } = $props();

  const hasAvatar = $derived(!!avatar);
  const hasUser = $derived(!!username);
  const hasTs = $derived(!!timestamp);

  const fmt = (ts) => new Date(ts).toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
  });
</script>

<div class="msg" role="listitem" oncontextmenu={(e) => { e.preventDefault(); onmenu?.(e); }}>
  {#if hasAvatar}
    <img class="avatar" src={avatar} alt="" draggable="false" />
  {/if}
  <div class="body">
    {#if hasUser || hasTs}
      <div class="head">
        {#if hasUser}<span class="user">{username}</span>{/if}
        {#if hasTs}<span class="ts">{fmt(timestamp)}</span>{/if}
      </div>
    {/if}
    <div class="content">
      {@render children?.()}
    </div>
  </div>
</div>
