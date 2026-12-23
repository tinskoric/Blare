// global control over which actions appear in each viewer app bar
// mutate directly or deep merge via configureViewerBars
// skip gates the previous/next transport verbs
export const viewerBar = $state({
  text:    { save: true, print: true, fullscreen: true, download: true, share: true, cut: true, delete: true },
  image:   { fullscreen: true, download: true, share: true, cut: true, delete: true },
  video:   { transport: true, skip: true, fullscreen: true, download: true, share: true, cut: true, delete: true, volume: true },
  audio:   { transport: true, skip: true, fullscreen: true, download: true, share: true, cut: true, delete: true, volume: true },
  pdf:     { print: true, fullscreen: true, download: true, share: true, cut: true, delete: true },
  // no fullscreen for static by spec
  static:  { download: true, share: true, cut: true, delete: true }
});

export function configureViewerBars(overrides = {}) {
  for (const [kind, opts] of Object.entries(overrides)) {
    if (viewerBar[kind]) Object.assign(viewerBar[kind], opts);
  }
}

// global viewer preferences read directly by the stages
export const viewerPrefs = $state({ lineNumbers: false });
