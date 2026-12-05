export function enableAppMode() {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    const path = new URL('sw.js', document.baseURI);
    void navigator.serviceWorker.register(path).catch(error => console.warn('Epic Duel offline mode could not start.', error));
  }

  const cleanup = new AbortController();
  const options = { passive: false, capture: true, signal: cleanup.signal };
  const intercept = (event: Event) => event.preventDefault();
  const blockPinch = (event: TouchEvent) => { if (event.touches.length > 1) event.preventDefault(); };
  window.addEventListener('touchstart', blockPinch, options);
  window.addEventListener('touchmove', blockPinch, options);
  window.addEventListener('gesturestart', intercept, options);
  window.addEventListener('gesturechange', intercept, options);
  window.addEventListener('wheel', event => {
    if (event.ctrlKey || event.metaKey) event.preventDefault();
  }, options);
  window.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && ['+', '=', '-', '0'].includes(event.key)) event.preventDefault();
  }, options);
  return () => cleanup.abort();
}
