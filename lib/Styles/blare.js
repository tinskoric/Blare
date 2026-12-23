// the press flash color grammar, the kit token readers and the waveface factory
// normal chain grades photos, mono inverts bw art and steers it to the accent hue
const rand = (a, b) => a + Math.random() * (b - a);

let opt = {
  hues: [-24, -12, 0, 12],
  sat: [1.4, 2.6], sepia: [0.3, 0.7],
  contrast: [1.1, 1.6], bright: [0.9, 1.3]
};

export function configureBlares(o = {}) { opt = { ...opt, ...o }; }

export const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function tokenRGB(name) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(cssVar(name));
  if (!m) return [153, 153, 153];
  let hex = m[1];
  if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
  const n = parseInt(hex, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export const rgbStr = (rgb) => `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;

// hue of a token, null when achromatic or low saturation
function tokenHue(name) {
  const [r, g, b] = tokenRGB(name).map((c) => c / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (max === min || max === 0 || (max - min) / max < 0.15) return null;
  const d = max - min;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return Math.round((h * 60 + 360) % 360);
}

// steer sepia pigment to a target hue with jitter
const steer = (hue, j) => (hue === null ? pick(opt.hues) : (hue - 40 + rand(-j, j) + 360) % 360);

const chain = (hue, mono) => mono
  ? `invert(${rand(0.85, 1).toFixed(2)}) sepia(${rand(0.9, 1).toFixed(2)}) saturate(${rand(2.5, 6).toFixed(2)}) ` +
    `hue-rotate(${steer(hue, 14).toFixed(1)}deg) contrast(${rand(1.1, 1.5).toFixed(2)}) brightness(${rand(0.9, 1.2).toFixed(2)})`
  : `hue-rotate(${steer(hue, 14).toFixed(1)}deg) saturate(${rand(...opt.sat)}) sepia(${rand(...opt.sepia)}) ` +
    `contrast(${rand(...opt.contrast)}) brightness(${rand(...opt.bright)})`;

export const blareFilter = (varName = '--ui-accent', mono = true) => chain(tokenHue(varName), mono);

// deterministic accent tint, no randomness; white content like waveforms passes invert false
export function accentTint(varName = '--ui-accent', invert = true) {
  const hue = tokenHue(varName);
  const rot = hue === null ? 0 : (hue - 40 + 360) % 360;
  return `${invert ? 'invert(1) ' : ''}sepia(1) saturate(5) hue-rotate(${rot.toFixed(1)}deg)`;
}

// the gradient pair as a canvas gradient shared by the viewer stages
export function pairGrad() {
  const ctx = document.createElement('canvas').getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 1000, 0);
  g.addColorStop(0, rgbStr(tokenRGB('--ui-accent')));
  g.addColorStop(1, rgbStr(tokenRGB('--ui-alt-accent')));
  return g;
}

// viewer readiness: the audio and pdf stages mark a url once their content is drawn
const ready = new Map();

export function viewerReady(url) {
  if (ready.get(url) === true) return Promise.resolve();
  return new Promise((res) => {
    const waiters = ready.get(url) ?? [];
    waiters.push(res);
    ready.set(url, waiters);
  });
}

export function markViewerReady(url) {
  const waiters = ready.get(url);
  if (Array.isArray(waiters)) for (const res of waiters) res();
  ready.set(url, true);
}

// tile art cache
const artCache = new Map();

export function warmImage(url) {
  if (!url) return null;
  if (artCache.has(url)) return artCache.get(url);
  const img = new Image();
  img.decoding = 'async';
  const p = new Promise((resolve) => {
    img.onload = () => {
      (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => resolve(img));
    };
    img.onerror = () => resolve(null);
  });
  img.src = url;
  artCache.set(url, p);
  return p;
}

export const warmImages = (urls = []) => { for (const u of urls) warmImage(u); };

// the tile waveface: cached themed svg resolved per url and theme
const waveCache = new Map();
const WF_RES = 512;
const WF_H = 100;
const WF_W = 1000;

async function wfDecode(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('fetch failed ' + res.status);
  const buf = await res.arrayBuffer();
  const oc = new OfflineAudioContext(1, 44100, 44100);
  const audio = await oc.decodeAudioData(buf);
  const ch = audio.getChannelData(0);
  const block = Math.floor(ch.length / WF_RES) || 1;

  const loArr = [];
  const hiArr = [];
  for (let i = 0; i < WF_RES; i++) {
    let lo = 1, hi = -1;
    for (let j = i * block; j < (i + 1) * block && j < ch.length; j++) {
      const v = ch[j];
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    if (hi < lo) { lo = 0; hi = 0; }
    loArr.push(lo);
    hiArr.push(hi);
  }

  let m = 0.01;
  for (let i = 0; i < WF_RES; i++) {
    if (Math.abs(hiArr[i]) > m) m = Math.abs(hiArr[i]);
    if (Math.abs(loArr[i]) > m) m = Math.abs(loArr[i]);
  }
  const half = WF_H / 2;
  const hTop = hiArr.map((v) => Math.max(1.5, Math.round((Math.abs(v) / m) * half)));
  const hBot = loArr.map((v) => Math.max(1.5, Math.round((Math.abs(v) / m) * half)));
  return { hTop, hBot };
}

function wfEnvelope(hTop, hBot) {
  const mid = WF_H / 2;
  const n = hTop.length;
  const dx = WF_W / n;
  const pts = ['M 0 ' + mid];
  for (let i = 0; i < n; i++) pts.push('L ' + (i * dx).toFixed(2) + ' ' + (mid - hTop[i]).toFixed(2));
  pts.push('L ' + WF_W + ' ' + mid);
  for (let i = n - 1; i >= 0; i--) pts.push('L ' + (i * dx).toFixed(2) + ' ' + (mid + hBot[i]).toFixed(2));
  return pts.join(' ') + ' Z';
}

function wfBuild(env, gray, gA, gB) {
  const d = wfEnvelope(env.hTop, env.hBot);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WF_W} ${WF_H}" preserveAspectRatio="none">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="${WF_W}" y2="0">` +
    `<stop offset="0" stop-color="${gA}"/><stop offset="1" stop-color="${gB}"/>` +
    `</linearGradient></defs>` +
    `<path d="${d}" fill="${gray}"/>` +
    `<path d="${d}" fill="url(#g)"/>` +
    `</svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

// url plus theme name to a promise resolving to the waveface data uri, empty on failure
export function getWaveface(url, themeName) {
  const key = url + '::' + (themeName ?? '');
  if (waveCache.has(key)) return waveCache.get(key);
  const attempt = async () => {
    try {
      return wfBuild(await wfDecode(url), rgbStr(tokenRGB('--ui-muted')),
        rgbStr(tokenRGB('--ui-accent')), rgbStr(tokenRGB('--ui-alt-accent')));
    } catch (err) {
      console.warn('[kit] waveface failed for', url, '-', err);
      return '';
    }
  };
  const p = (async () => {
    let uri = await attempt();
    if (!uri) {
      await new Promise((r) => setTimeout(r, 1200));
      uri = await attempt();
    }
    return uri;
  })();
  waveCache.set(key, p);
  return p;
}

// embedded audio art and video thumbnails for tiles
const audioArtCache = new Map();
const videoArtCache = new Map();
const videoThumbCache = new Map();

const u32be = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const synchsafe = (b, o) =>
  ((b[o] & 0x7f) << 21) | ((b[o + 1] & 0x7f) << 14) | ((b[o + 2] & 0x7f) << 7) | (b[o + 3] & 0x7f);

// pull the first APIC picture out of an mp3's ID3v2 tag
export function audioArt(url) {
  if (!url) return Promise.resolve('');
  if (audioArtCache.has(url)) return audioArtCache.get(url);

  const p = (async () => {
    try {
      const res = await fetch(url, { headers: { Range: 'bytes=0-1048575' } });
      if (!res.ok && res.status !== 206) return '';
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.length < 10) return '';
      if (!(bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33)) return '';

      const ver = bytes[3];
      const flags = bytes[5];
      const tagSize = synchsafe(bytes, 6) + (flags & 0x10 ? 10 : 0);
      const end = Math.min(bytes.length, 10 + tagSize);
      let off = 10;

      while (off + 10 <= end) {
        const id = String.fromCharCode(bytes[off], bytes[off + 1], bytes[off + 2], bytes[off + 3]);
        if (id[0] === '\0') break;

        const size = ver === 4 ? synchsafe(bytes, off + 4) : u32be(bytes, off + 4);
        if (size <= 0) break;

        if (id === 'APIC') {
          let q = off + 10;
          const enc = bytes[q++];

          let mime = '';
          while (q < end && bytes[q] !== 0) mime += String.fromCharCode(bytes[q++]);
          q++;
          q++; // picture type

          if (enc === 1 || enc === 2) {
            while (q + 1 < end && !(bytes[q] === 0 && bytes[q + 1] === 0)) q += 2;
            q += 2;
          } else {
            while (q < end && bytes[q] !== 0) q++;
            q++;
          }

          const data = bytes.slice(q, off + 10 + size);
          return URL.createObjectURL(new Blob([data], { type: mime || 'image/jpeg' }));
        }

        off += 10 + size;
      }
    } catch {}
    return '';
  })();

  audioArtCache.set(url, p);
  return p;
}

// scan a byte window for an mp4 covr atom and return its image payload
function covrFromBytes(buf) {
  const bytes = new Uint8Array(buf);
  for (let i = 4; i + 8 <= bytes.length; i++) {
    if (!(bytes[i] === 0x63 && bytes[i + 1] === 0x6f && bytes[i + 2] === 0x76 && bytes[i + 3] === 0x72)) continue;

    const d = i + 4; // child data box begins after the covr type
    if (d + 16 > bytes.length) break;
    if (!(bytes[d + 4] === 0x64 && bytes[d + 5] === 0x61 && bytes[d + 6] === 0x74 && bytes[d + 7] === 0x61)) continue;

    const childSize = u32be(bytes, d);
    const type = u32be(bytes, d + 8);
    const start = d + 16; // size(4) 'data'(4) type(4) locale(4)
    const end = childSize >= 16 ? Math.min(bytes.length, d + childSize) : bytes.length;
    if (end <= start) continue;

    const mime = type === 14 ? 'image/png' : 'image/jpeg';
    return URL.createObjectURL(new Blob([bytes.slice(start, end)], { type: mime }));
  }
  return '';
}

// pull the embedded cover art out of an mp4's metadata
// the moov atom sits at either the head or the tail so both ends are ranged
export function videoArt(url) {
  if (!url) return Promise.resolve('');
  if (videoArtCache.has(url)) return videoArtCache.get(url);

  const p = (async () => {
    try {
      const CHUNK = 2 * 1024 * 1024;

      const head = await fetch(url, { headers: { Range: `bytes=0-${CHUNK - 1}` } });
      if (head.ok || head.status === 206) {
        const hit = covrFromBytes(await head.arrayBuffer());
        if (hit) return hit;
      }

      const total = Number(head.headers.get('content-range')?.split('/')?.[1] ?? 0);
      if (total > CHUNK) {
        const start = Math.max(0, total - CHUNK);
        const tail = await fetch(url, { headers: { Range: `bytes=${start}-${total - 1}` } });
        if (tail.ok || tail.status === 206) {
          const hit = covrFromBytes(await tail.arrayBuffer());
          if (hit) return hit;
        }
      }
    } catch {}
    return '';
  })();

  videoArtCache.set(url, p);
  return p;
}

// draw a representative frame of a video into a data url
// preload auto so frame data arrives before the seek, and seek a little in to dodge black frames
export function videoThumb(url) {
  if (!url) return Promise.resolve('');
  if (videoThumbCache.has(url)) return videoThumbCache.get(url);

  const p = new Promise((resolve) => {
    const v = document.createElement('video');
    v.preload = 'auto';
    v.muted = true;
    v.playsInline = true;
    v.src = url;

    let settled = false;
    const done = (val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { v.removeAttribute('src'); v.load?.(); } catch {}
      resolve(val);
    };
    const timer = setTimeout(() => done(''), 8000);

    const capture = () => {
      try {
        if (v.readyState < 2 || !v.videoWidth) { done(''); return; }
        const scale = Math.min(1, 640 / v.videoWidth);
        const c = document.createElement('canvas');
        c.width = Math.round(v.videoWidth * scale);
        c.height = Math.round(v.videoHeight * scale);
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        done(c.toDataURL('image/jpeg', 0.82));
      } catch { done(''); }
    };

    v.onloadeddata = () => {
      const t = Math.min(0.5, (v.duration || 1) * 0.1);
      if (t > 0.01) { try { v.currentTime = t; } catch { capture(); } }
      else capture();
    };
    v.onseeked = capture;
    v.onerror = () => done('');
  });

  videoThumbCache.set(url, p);
  return p;
}

// a sibling poster image sitting next to the video: same basename png jpg jpeg webp
export function videoPoster(url) {
  if (!url) return Promise.resolve('');
  const m = /^(.*)\.[a-z0-9]+(?:[?#].*)?$/i.exec(url);
  if (!m) return Promise.resolve('');
  const candidates = [`${m[1]}.png`, `${m[1]}.jpg`, `${m[1]}.jpeg`, `${m[1]}.webp`];

  return new Promise((resolve) => {
    let i = 0;
    const next = () => {
      if (i >= candidates.length) { resolve(''); return; }
      const cand = candidates[i++];
      const img = new Image();
      img.onload = () => resolve(cand);
      img.onerror = next;
      img.src = cand;
    };
    next();
  });
}
