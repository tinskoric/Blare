<script>
  // the kit's one dialog surface
  // kinds: confirmation, choice, entry, login
  // login is the full page variant over random art and ignores escape
  import { untrack } from 'svelte';
  import { attachPortal } from '#lib/Layouts/portal.js';
  import { SLIDE_DUR } from '#lib/Animations/timing.js';
  import { ensureTransitionStyles, resolveTransition, randomAnim, DIALOG_TRANSITIONS } from '#lib/Animations/transitions.js';
  import Button from '#lib/Inputs/Button.svelte';
  import { modal } from './modalState.svelte.js';
  import './Dialogs.css';

  ensureTransitionStyles();

  let {
    kind = 'entry',
    open = $bindable(false),
    title = '',
    message = '',
    variant = 'default',
    // auto or a named grammar
    transition = 'auto',
    onyes, onno, onacknowledge,
    children, actions,
    backgrounds = [],
    onlogin
  } = $props();

  const isLogin = $derived(kind === 'login');
  const roll = () => (transition === 'auto' ? randomAnim(DIALOG_TRANSITIONS) : resolveTransition(transition));

  // close plays the exit then unmounts
  // reopening mid close cancels the pending unmount
  let mounted = $state(false);
  let leaving = $state(false);
  let anim = $state('');
  let closeTimer;

  $effect(() => {
    if (open && !mounted) {
      anim = roll();
      mounted = true;
      leaving = false;
      untrack(() => modal.count++);
      return;
    }
    if (open && mounted && leaving) {
      clearTimeout(closeTimer);
      leaving = false;
      anim = roll();
      untrack(() => modal.count++);
    }
  });

  $effect(() => {
    if (!open && mounted && !leaving) {
      leaving = true;
      untrack(() => {
        modal.count--;
        closeTimer = setTimeout(() => { mounted = false; leaving = false; }, SLIDE_DUR + 40);
      });
    }
  });

  function yes() { open = false; onyes?.(); }
  function no() { open = false; onno?.(); }
  function ack() { open = false; onacknowledge?.(); }

  let username = $state('');
  let password = $state('');
  let bg = $state('');

  $effect(() => {
    if (mounted && isLogin && backgrounds.length) bg = backgrounds[Math.floor(Math.random() * backgrounds.length)];
  });

  function submit() {
    onlogin?.({ username, password });
    username = '';
    password = '';
    open = false;
  }
</script>

<!-- escape never dismisses the login page -->
<svelte:window onkeydown={(e) => e.key === 'Escape' && !isLogin && (open = false)} />

{#if mounted}
  {#if isLogin}
    <div class="login" {@attach attachPortal}>
      {#if bg}<img class="login-bg" src={bg} alt="" draggable="false" />{/if}
      <div class="login-holder">
        <div class="login-band dialog-band kit-anim kit-{leaving ? 'out' : 'in'}-{anim}"
          role="dialog" aria-modal="true" aria-label={title}>
          <div class="login-inner">
            <header class="dlg-title">{title}</header>
            {#if message}<p class="dlg-message">{message}</p>{/if}
            <label class="login-field">
              <span>username</span>
              <input class="ui-input" bind:value={username} autocomplete="username" />
            </label>
            <label class="login-field">
              <span>password</span>
              <input class="ui-input" type="password" bind:value={password}
                onkeydown={(e) => e.key === 'Enter' && submit()} autocomplete="current-password" />
            </label>
            <footer class="dlg-actions">
              <Button label="sign in" onclick={submit} />
            </footer>
          </div>
        </div>
      </div>
    </div>
  {:else}
    <div class="dlg-anchor" {@attach attachPortal}>
      <div class="dlg-holder">
        <div class="dlg dialog-band {variant} kit-anim kit-{leaving ? 'out' : 'in'}-{anim}"
          role="dialog" aria-modal="true" aria-label={title}>
          <div class="dlg-inner">
            <header class="dlg-title">{title}</header>
            {#if message}<p class="dlg-message">{message}</p>{/if}

            {#if kind === 'confirmation'}
              <footer class="dlg-actions">
                <Button label="yes" onclick={ack} />
              </footer>
            {:else if kind === 'choice'}
              <footer class="dlg-actions">
                <Button label="no" variant="secondary" onclick={no} />
                <Button label="yes" onclick={yes} />
              </footer>
            {:else}
              <div class="dlg-body">{@render children?.()}</div>
              <footer class="dlg-actions">{@render actions?.()}</footer>
            {/if}
          </div>
        </div>
      </div>
    </div>
  {/if}
{/if}
