<script>
  // the kit's one markdown surface
  // crepe in pure wysiwyg, skinned metro, no toolbar
  // imperative api for the context menu: insertAt, setCursor, tableCmd
  import { Crepe } from '@milkdown/crepe';
  import { insert } from '@milkdown/kit/utils';
  import { editorViewCtx } from '@milkdown/kit/core';
  import { TextSelection } from 'prosemirror-state';
  import { addRowBefore, addRowAfter, addColumnBefore, addColumnAfter, deleteRow, deleteColumn, deleteTable } from 'prosemirror-tables';
  import { untrack } from 'svelte';
  import '@milkdown/crepe/theme/common/style.css';
  import './MD.css';

  let { value = $bindable(''), font = '', readonly = false } = $props();

  let rootEl = $state(null);
  let crepe = null;
  let ready = $state(false);

  $effect(() => {
    if (!rootEl) return;
    let dead = false;
    const c = new Crepe({
      root: rootEl,
      defaultValue: untrack(() => value),
      // our context menu is the only insert surface, so crepe's floating tabs and slash menu are off
      features: {
        [Crepe.Feature.Toolbar]: false,
        [Crepe.Feature.BlockEdit]: false,
        [Crepe.Feature.SlashMenu]: false
      }
    });
    crepe = c;
    c.on((listener) => {
      listener.markdownUpdated((_, markdown) => { value = markdown; });
    });
    c.create().then(() => {
      if (dead) return;
      ready = true;
      c.setReadonly(readonly);
    });
    return () => {
      dead = true;
      crepe = null;
      c.destroy();
    };
  });

  $effect(() => { if (ready) crepe?.setReadonly(readonly); });

  const TABLE_CMDS = {
    rowBefore: addRowBefore, rowAfter: addRowAfter,
    colBefore: addColumnBefore, colAfter: addColumnAfter,
    delRow: deleteRow, delCol: deleteColumn, delTable: deleteTable
  };

  export function insertAt(md) {
    if (!ready || readonly) return;
    try { crepe.editor.action(insert(md)); } catch (err) { console.warn('[kit] insert failed:', err); }
  }

  // plant the caret where the user right clicked so table commands act on that spot
  export function setCursor(clientX, clientY) {
    if (!ready || readonly) return;
    try {
      crepe.editor.action((ctx) => {
        const view = ctx.get(editorViewCtx);
        const pos = view.posAtCoords({ left: clientX, top: clientY });
        if (!pos) return;
        view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, pos.pos)));
        view.focus();
      });
    } catch (err) { console.warn('[kit] setCursor failed:', err); }
  }

  export function tableCmd(op) {
    if (!ready || readonly) return;
    try {
      crepe.editor.action((ctx) => {
        const view = ctx.get(editorViewCtx);
        TABLE_CMDS[op]?.(view.state, view.dispatch);
        view.focus();
      });
    } catch (err) { console.warn('[kit] table command failed:', err); }
  }
</script>

<div class="md{readonly ? ' readonly' : ''}" bind:this={rootEl} style:font-family={font ? font : undefined}></div>
