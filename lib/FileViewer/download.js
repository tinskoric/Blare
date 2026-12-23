// theme level file download
// fetching first makes the download attribute stick across origins
// falls back to a new tab when the fetch is refused
export async function downloadFile(url, name) {
  if (!url) return;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('fetch failed ' + res.status);
    const blob = await res.blob();
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = u;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
  } catch {
    window.open(url, '_blank', 'noopener');
  }
}
