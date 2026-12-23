// download confirmation guard
// when enabled every download asks first through a dialog
// the preference persists in localStorage and defaults to confirming
import { downloadFile } from './download.js';

export const downloadState = $state({ confirm: true });
export const downloadPrompt = $state({ open: false, url: '', name: '' });

const KEY = 'tinspage-download-confirm';

export function restoreDownloadGuard() {
  try { if (localStorage.getItem(KEY) === 'off') downloadState.confirm = false; } catch {}
}

export function watchDownloadGuard() {
  $effect(() => {
    const v = downloadState.confirm;
    try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch {}
  });
}

export function requestDownload(url, name) {
  if (!url) return;
  if (!downloadState.confirm) { downloadFile(url, name); return; }
  downloadPrompt.url = url;
  downloadPrompt.name = name;
  downloadPrompt.open = true;
}

export function confirmDownload() {
  const { url, name } = downloadPrompt;
  downloadPrompt.open = false;
  downloadPrompt.url = '';
  downloadPrompt.name = '';
  downloadFile(url, name);
}

export function cancelDownload() {
  downloadPrompt.open = false;
  downloadPrompt.url = '';
  downloadPrompt.name = '';
}
