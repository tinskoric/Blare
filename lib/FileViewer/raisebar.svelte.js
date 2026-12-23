// the shared raise/lower grammar for hover chrome
// pointer enter raises, pointer leave lowers unless frozen
// touch toggles per tap, raiser elements always raising
// a dependent popover can freeze the chrome open
export function raisebar(raiserSel = null) {
  let frozen = false;
  let raised = $state(false);

  function onPointerEnter(e) { if (e.pointerType === 'mouse') raised = true; }
  function onPointerLeave(e) { if (e.pointerType === 'mouse' && !frozen) raised = false; }
  function onPointerDown(e) {
    if (e.pointerType !== 'mouse') {
      if (frozen) return;
      raised = e.target.closest?.(raiserSel) ? true : !raised;
    }
  }
  function freeze() { frozen = true; raised = true; }
  function unfreeze() { frozen = false; }

  return {
    get raised() { return raised; },
    onPointerEnter, onPointerLeave, onPointerDown,
    freeze, unfreeze,
    destroy() { raised = false; }
  };
}
