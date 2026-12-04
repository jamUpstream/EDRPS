export function bindRoundSpeed(isActive: () => boolean, indicate: (held: boolean) => void) {
  const cleanup = new AbortController();
  const { signal } = cleanup;
  const controls = 'button, input, select, textarea, a, [role=button], [contenteditable=true]';
  let pointer: number | null = null;
  let space = false;

  function current() { return pointer !== null || space; }
  function sync() { indicate(current()); }
  function reset() {
    pointer = null;
    space = false;
    sync();
  }

  function control(target: EventTarget | null) {
    return target instanceof Element ? target.closest(controls) : null;
  }

  window.addEventListener('pointerdown', event => {
    if (!isActive() || pointer !== null || !event.isPrimary || event.button !== 0 || control(event.target)) return;
    pointer = event.pointerId;
    if (event.isTrusted && event.target instanceof Element) event.target.setPointerCapture(event.pointerId);
    sync();
  }, { signal });

  function releasePointer(event: PointerEvent) {
    if (pointer !== event.pointerId) return;
    pointer = null;
    sync();
  }

  window.addEventListener('pointerup', releasePointer, { signal });
  window.addEventListener('pointercancel', releasePointer, { signal });
  window.addEventListener('lostpointercapture', releasePointer, { signal });
  window.addEventListener('contextmenu', event => {
    if (isActive() && !control(event.target)) event.preventDefault();
  }, { signal });

  window.addEventListener('keydown', event => {
    if (event.code !== 'Space' || !isActive() || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
    const target = control(event.target);
    if (target && !target.matches('button[data-move][aria-disabled=true]')) return;
    event.preventDefault();
    if (!space) { space = true; sync(); }
  }, { signal });
  window.addEventListener('keyup', event => {
    if (event.code !== 'Space' || !space) return;
    space = false;
    event.preventDefault();
    sync();
  }, { signal });
  window.addEventListener('blur', reset, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); }, { signal });

  return { rate: (): 1 | 2 => current() ? 2 : 1, reset, dispose() { cleanup.abort(); reset(); } };
}
