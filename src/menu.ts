import { winsNeeded } from './game';
import type { Settings } from './settings';

export function bindMenu(form: HTMLFormElement, settings: Settings, onChange: () => void, onStart: () => void) {
  const options = Array.from(form.querySelectorAll<HTMLInputElement>('input[type=radio]'));
  const target = form.querySelector('#setup-target')!;

  function updateTarget() {
    target.textContent = `First to ${winsNeeded(settings.bestOf)}`;
  }

  for (const option of options) {
    const key = option.name as 'difficulty' | 'hand' | 'bestOf';
    option.checked = option.value === String(settings[key]);
  }
  updateTarget();

  form.addEventListener('change', () => {
    const values = new FormData(form);
    const difficulty = values.get('difficulty');
    const hand = values.get('hand');
    const bestOf = Number(values.get('bestOf'));
    if (difficulty === 'easy' || difficulty === 'normal' || difficulty === 'hard') settings.difficulty = difficulty;
    if (hand === 'left' || hand === 'right') settings.hand = hand;
    if (bestOf === 3 || bestOf === 5 || bestOf === 7) settings.bestOf = bestOf;
    updateTarget();
    onChange();
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    onStart();
  });
}

export function bindArenaOrbit(menu: HTMLElement, area: HTMLElement, rotate: (radians: number) => void) {
  const cleanup = new AbortController();
  const { signal } = cleanup;
  const setup = menu.querySelector<HTMLFormElement>('.setup')!;
  let drag: { id: number; x: number; y: number; active: boolean } | null = null;

  function stop(event?: PointerEvent) {
    if (event && event.pointerId !== drag?.id) return;
    drag = null;
    delete menu.dataset.orbiting;
    setup.inert = false;
  }

  menu.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 ||
        (event.target instanceof Element && event.target.closest('form'))) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, active: false };
  }, { signal });

  window.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    if (menu.hidden) { stop(); return; }
    const dx = event.clientX - drag.x;
    if (!drag.active) {
      const dy = event.clientY - drag.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 5) return;
      if (Math.abs(dy) > Math.abs(dx)) { stop(); return; }
      drag.active = true;
      if (event.isTrusted && event.pointerType === 'mouse') menu.setPointerCapture(event.pointerId);
      menu.dataset.orbiting = '';
      setup.inert = true;
    }
    drag.x = event.clientX;
    rotate(-dx * Math.PI * 2 / Math.max(menu.clientWidth, 420));
  }, { signal });

  window.addEventListener('pointerup', stop, { signal });
  window.addEventListener('pointercancel', stop, { signal });
  menu.addEventListener('lostpointercapture', stop, { signal });
  window.addEventListener('blur', () => stop(), { signal });
  area.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    rotate((event.key === 'ArrowLeft' ? 1 : -1) * Math.PI / 12);
  }, { signal });

  return () => { stop(); cleanup.abort(); };
}
