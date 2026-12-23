// the context menu factory: recipe order per context, builders bind verbs to live actions
// a builder returning null drops the verb from the menu

const RECIPES = {
  file: ['open', 'select', 'copy', 'cut', 'share', 'download', 'delete'],
  'md-table': [
    'row-above', 'row-below', 'column-left', 'column-right',
    'delete-row', 'delete-column', 'delete-table'
  ],
  'md-link': ['follow-link', 'copy-link'],
  md: [
    'copy', 'cut', 'paste', 'insert-table', 'insert-numbered-list',
    'insert-link', 'insert-image', 'select-all'
  ],
  raw: ['copy', 'cut', 'paste', 'select-all']
};

const clipWrite = (t) => navigator.clipboard?.writeText(t).catch(() => {});
const hasSel = (t) => !!t && t.selectionStart !== t.selectionEnd;

const BUILDERS = {
  // arg carries item, open, copy, cut, share, download, remove
  file: {
    open: ({ item, open }) => ({ label: 'open', action: () => open?.(item) }),
    select: ({ item }) => ({
      label: item?.selected ? 'deselect' : 'select',
      action: () => (item.selected = !item.selected)
    }),
    copy: ({ item, copy }) => ({ label: 'copy', action: () => copy?.([item]) }),
    cut: ({ item, cut }) => ({ label: 'cut', action: () => cut?.([item]) }),
    share: ({ item, share }) => ({ label: 'share', action: () => share?.(item) }),
    download: ({ item, download }) => ({ label: 'download', action: () => download?.(item) }),
    delete: ({ item, remove }) => ({ label: 'delete', danger: true, action: () => remove?.(item) })
  },

  // arg carries md, the editor imperative api
  'md-table': {
    'row-above': ({ md }) => ({ label: 'row above', action: () => md.tableCmd('rowBefore') }),
    'row-below': ({ md }) => ({ label: 'row below', action: () => md.tableCmd('rowAfter') }),
    'column-left': ({ md }) => ({ label: 'column left', action: () => md.tableCmd('colBefore') }),
    'column-right': ({ md }) => ({ label: 'column right', action: () => md.tableCmd('colAfter') }),
    'delete-row': ({ md }) => ({ label: 'delete row', danger: true, action: () => md.tableCmd('delRow') }),
    'delete-column': ({ md }) => ({ label: 'delete column', danger: true, action: () => md.tableCmd('delCol') }),
    'delete-table': ({ md }) => ({ label: 'delete table', danger: true, action: () => md.tableCmd('delTable') })
  },

  'md-link': {
    'follow-link': ({ href }) => ({ label: 'follow link', action: () => href && window.open(href, '_blank', 'noopener') }),
    'copy-link': ({ href }) => ({ label: 'copy link', action: () => clipWrite(href ?? '') })
  },

  md: {
    'insert-table': ({ md }) => ({ label: 'insert table', action: () => md.insertAt('\n| column a | column b |\n| --- | --- |\n| cell | cell |\n') }),
    'insert-numbered-list': ({ md }) => ({ label: 'insert numbered list', action: () => md.insertAt('\n1. first\n2. second\n') }),
    'insert-link': ({ md }) => ({ label: 'insert link', action: () => md.insertAt('[link text](https://example.com)') }),
    'insert-image': ({ md }) => ({ label: 'insert image', action: () => md.insertAt('![alt text](image-url)') })
  },

  // arg carries t, the textarea, and set, the value setter
  raw: {
    'copy': ({ t }) => (hasSel(t)
      ? { label: 'copy', action: () => clipWrite(t.value.slice(t.selectionStart, t.selectionEnd)) }
      : null),
    'cut': ({ t, set }) => (hasSel(t)
      ? { label: 'cut', action: () => {
          const s = t.selectionStart, en = t.selectionEnd;
          clipWrite(t.value.slice(s, en));
          set(t.value.slice(0, s) + t.value.slice(en));
          queueMicrotask(() => { t.focus(); t.setSelectionRange(s, s); });
        } }
      : null),
    'paste': ({ t, set }) => (navigator.clipboard?.readText && hasSel(t)
      ? { label: 'paste', action: async () => {
          const txt = await navigator.clipboard.readText().catch(() => '');
          if (!txt) return;
          const s = t.selectionStart, en = t.selectionEnd;
          set(t.value.slice(0, s) + txt + t.value.slice(en));
          const at = s + txt.length;
          queueMicrotask(() => { t.focus(); t.setSelectionRange(at, at); });
        } }
      : null),
    'select-all': ({ t }) => ({ label: 'select all', action: () => { t.select(); t.focus(); } })
  }
};

export function menuFor(name, arg) {
  const verbs = RECIPES[name] ?? [];
  const build = BUILDERS[name] ?? {};
  return verbs.map((v) => build[v]?.(arg)).filter(Boolean);
}
