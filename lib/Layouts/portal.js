// portals content to body so dialogs, menus and fullscreen never clip in ancestors
export function attachPortal(node) {
  document.body.appendChild(node);
  return () => node.remove();
}
