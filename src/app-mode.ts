export function enableAppMode() {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    const path = new URL('sw.js', document.baseURI);
    void navigator.serviceWorker.register(path).catch(error => console.warn('Epic Duel offline mode could not start.', error));
  }

  const cleanup = new AbortController();
  const options = { passive: false, capture: true, signal: cleanup.signal };
  const enterFullscreenOnStart = bindFullscreen(cleanup.signal);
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
  return { enterFullscreenOnStart, dispose: () => cleanup.abort() };
}

function bindFullscreen(signal: AbortSignal) {
  const root = document.documentElement;
  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-fullscreen]');
  const supported = document.fullscreenEnabled && typeof root.requestFullscreen === 'function';
  let triedFullscreen = false;

  function syncButtons() {
    const active = Boolean(document.fullscreenElement);
    const label = active ? 'Exit fullscreen' : 'Enter fullscreen';
    for (const button of buttons) {
      button.hidden = !supported;
      button.title = label;
      button.setAttribute('aria-label', label);
      button.toggleAttribute('data-expanded', active);
    }
  }

  async function toggleFullscreen() {
    triedFullscreen = true;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await root.requestFullscreen();
    } catch {
      // The browser can deny fullscreen for this context or interaction.
      syncButtons();
    }
  }

  if (supported) {
    for (const button of buttons) button.addEventListener('click', () => void toggleFullscreen(), { signal });
    document.addEventListener('fullscreenchange', syncButtons, { signal });
  }
  syncButtons();

  return () => {
    if (supported && !triedFullscreen && !document.fullscreenElement) void toggleFullscreen();
  };
}
