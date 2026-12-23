// the page curtain: async surfaces hold it while their content loads
// each hold returns its own release so overlapping loads never double release
// the count is updated inside untrack: callers hold/release from effects, and a
// tracked read+write of the same state would invalidate the caller's effect forever
import { untrack } from 'svelte';

export const curtain = $state({ count: 0 });

export function holdCurtain() {
  untrack(() => { curtain.count += 1; });
  let released = false;
  return () => {
    if (released) return;
    released = true;
    untrack(() => { curtain.count = Math.max(0, curtain.count - 1); });
  };
}
