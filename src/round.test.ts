import { afterEach, describe, expect, it, vi } from 'vitest';
import { chooseEvents, events } from './events';
import { createRoundDirector, frameAt, phases, roundDuration, roundLook, type RoundPicks } from './round';

const picks = { player: 'rock', cpu: 'scissors', events: ['meteor', 'blizzard'] } as const satisfies RoundPicks;

afterEach(() => vi.unstubAllGlobals());

describe('cinematic round', () => {
  it('chooses two new, different weather events even at the ends of the RNG range', () => {
    for (const random of [() => 0, () => .9999]) {
      const selection = chooseEvents(picks.events, random);
      expect(new Set(selection).size).toBe(2);
      for (const event of selection) {
        expect(events[event]).toBeDefined();
        expect(picks.events).not.toContain(event);
      }
    }
  });

  it('keeps both showcases at least four seconds and gives the joint charge three seconds', () => {
    expect(phases.map(phase => phase.name)).toEqual(['intro', 'player', 'cpu', 'joint']);
    expect(phases[1].duration).toBeGreaterThanOrEqual(4);
    expect(phases[2].duration).toBeGreaterThanOrEqual(4);
    expect(phases[3].duration).toBe(3);
    expect(frameAt(picks, phases[0].duration)?.phase).toBe('player');
    expect(frameAt(picks, phases[0].duration + phases[1].duration)?.phase).toBe('cpu');
    expect(frameAt(picks, roundDuration - .1)?.phase).toBe('joint');
    expect(frameAt(picks, roundDuration)).toBeNull();
  });

  it('reveals weather on the correct side and brings both forms to full charge', () => {
    const preview = roundLook(frameAt(picks, 2)!);
    expect(preview.weather.map(weather => weather.id)).toEqual(['meteor', null]);
    expect(preview.charge[1]).toBe(0);
    const charged = roundLook(frameAt(picks, roundDuration - .01)!);
    expect(charged.weather.map(weather => weather.id)).toEqual(picks.events);
    expect(charged.charge).toEqual([1, 1]);
    expect(charged.darkness).toBeGreaterThan(0);
  });

  it('shakes the camera on the CPU title entrance and settles before the showcase continues', () => {
    const cpuStarts = phases[0].duration + phases[1].duration;
    expect(roundLook(frameAt(picks, .75)!).shake).toBe(0);
    expect(roundLook(frameAt(picks, cpuStarts + .03)!).shake).toBeGreaterThan(.2);
    expect(roundLook(frameAt(picks, cpuStarts + .4)!).shake).toBe(0);
  });

  it('invalidates a stale animation callback after cancellation', () => {
    let scheduled: FrameRequestCallback | undefined;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { scheduled = callback; return 1; });
    const cancel = vi.fn();
    vi.stubGlobal('cancelAnimationFrame', cancel);
    const onFrame = vi.fn();
    const onPhase = vi.fn();
    const onComplete = vi.fn();
    const director = createRoundDirector();
    director.start(picks, { onFrame, onPhase, onComplete });
    expect(director.active).toBe(true);
    scheduled?.(0);
    expect(onPhase).toHaveBeenCalledWith(expect.objectContaining({ phase: 'intro' }), 'intro');
    director.cancel();
    expect(cancel).toHaveBeenCalledWith(1);
    scheduled?.(100);
    expect(director.active).toBe(false);
    expect(onFrame).toHaveBeenCalledTimes(1);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('advances the same clock at 1x, then 2x while held, then 1x after release', () => {
    let scheduled: FrameRequestCallback | undefined;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { scheduled = callback; return 1; });
    let rate: 1 | 2 = 1;
    const onFrame = vi.fn();
    createRoundDirector().start(picks, { rate: () => rate, onFrame, onPhase: vi.fn(), onComplete: vi.fn() });
    scheduled?.(0);
    scheduled?.(100);
    rate = 2;
    scheduled?.(200);
    rate = 1;
    scheduled?.(300);
    const elapsed = onFrame.mock.calls.map(([frame]) => frame.elapsed);
    expect(elapsed.map(time => Math.round(time * 1000))).toEqual([0, 100, 300, 400]);
  });

  it('pauses active rounds and resumes without advancing through the pause', () => {
    let scheduled: FrameRequestCallback | undefined;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { scheduled = callback; return 1; });
    let rate: 0 | 1 = 1;
    const onFrame = vi.fn();
    const director = createRoundDirector();
    director.start(picks, { rate: () => rate, onFrame, onPhase: vi.fn(), onComplete: vi.fn() });
    scheduled?.(0);
    scheduled?.(100);
    rate = 0;
    scheduled?.(200);
    scheduled?.(10000);
    expect(director.active).toBe(true);
    expect(onFrame).toHaveBeenCalledTimes(2);
    rate = 1;
    scheduled?.(10100);
    scheduled?.(10200);
    const elapsed = onFrame.mock.calls.map(([frame]) => Math.round(frame.elapsed * 1000));
    expect(elapsed).toEqual([0, 100, 100, 200]);
  });
});
