import { events, type EventId, type EventPair } from './events';
import { fightTiming, type FightPhase, type FightPlan } from './fight';
import type { Move } from './game';

export const phases = [
  { name: 'intro', duration: .60 },
  { name: 'player', duration: 4.25 },
  { name: 'cpu', duration: 4.25 },
  { name: 'joint', duration: 3.0 },
] as const;

export type Phase = typeof phases[number]['name'] | FightPhase;
export type RoundCue = 'intro' | 'joint-riser' | 'launch-boom' | 'fight-start' | 'finisher-riser' | 'finisher' | 'victory' | 'respawn' | typeof events[keyof typeof events]['audio'];

export interface RoundPicks {
  readonly player: Move;
  readonly cpu: Move;
  readonly events: EventPair;
  readonly fight?: FightPlan;
  readonly final?: boolean;
}

export interface RoundFrame extends RoundPicks {
  phase: Phase;
  elapsed: number;
  time: number;
  progress: number;
}

let offset = 0;
const timeline = phases.map(phase => {
  const start = offset;
  offset += phase.duration;
  return { ...phase, start, end: offset };
});
export const roundDuration = offset;

export function frameAt(picks: RoundPicks, elapsed: number): RoundFrame | null {
  if (elapsed >= roundDuration) {
    if (!picks.fight) return null;
    let remaining = elapsed - roundDuration;
    const intervals = [
      ['launch', fightTiming.launch], ['brawl', picks.fight.duration],
      ['windup', fightTiming.windup], ['finisher', fightTiming.finisher],
      ['showoff', picks.final ? fightTiming.finalShowoff : fightTiming.showoff], ['respawn', fightTiming.respawn],
    ] as const;
    for (const [phase, duration] of intervals) {
      if (remaining < duration) return { ...picks, phase, elapsed, time: remaining, progress: remaining / duration };
      remaining -= duration;
    }
    return null;
  }
  const phase = timeline.find(item => elapsed < item.end) ?? timeline[3];
  const time = Math.max(0, elapsed - phase.start);
  return { ...picks, phase: phase.name, elapsed, time, progress: time / phase.duration };
}

function smooth(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

interface WeatherFrame {
  id: EventId | null;
  time: number;
  strength: number;
}

export interface RoundLook {
  weather: readonly [WeatherFrame, WeatherFrame];
  charge: readonly [number, number];
  focus: number;
  distance: number;
  darkness: number;
  shake: number;
}

export function roundLook(frame: RoundFrame): RoundLook {
  const fade = smooth(frame.time / .55);
  const fill = smooth((frame.time - .40) / 3.35);
  const left: WeatherFrame = { id: frame.phase === 'intro' ? null : frame.events[0], time: Math.max(0, frame.elapsed - timeline[1].start), strength: 0 };
  const right: WeatherFrame = { id: frame.elapsed >= timeline[2].start ? frame.events[1] : null, time: Math.max(0, frame.elapsed - timeline[2].start), strength: 0 };
  const weather = [left, right] as const;
  switch (frame.phase) {
    case 'intro':
      return { weather, charge: [0, 0], focus: -.36 * fade, distance: 1 + .13 * fade, darkness: 0, shake: 0 };
    case 'player':
      left.strength = fade;
      return { weather, charge: [.05 + .74 * fill, 0], focus: -.36 - .28 * fade, distance: 1.13 + .045 * fade, darkness: 0, shake: 0 };
    case 'cpu':
      left.strength = 1 - fade * .76;
      right.strength = fade;
      return { weather, charge: [.79 - .32 * fade, .05 + .74 * fill], focus: -.64 + 1.28 * fade, distance: 1.175, darkness: 0, shake: .24 * (1 - smooth(frame.time / .32)) };
    case 'joint': {
      const blend = smooth(frame.time / 1.36);
      const finalCharge = smooth(frame.progress * 1.17);
      left.strength = .24 + .20 * blend;
      right.strength = 1 - .56 * blend;
      return {
        weather, charge: [.47 + .53 * finalCharge, .79 + .21 * finalCharge],
        focus: .64 * (1 - blend), distance: 1.175 - .20 * blend,
        darkness: .71 * blend, shake: smooth((frame.progress - .12) / .88) * .094,
      };
    }
    case 'launch':
    case 'brawl':
    case 'windup':
    case 'finisher': {
      const drift = .44 - .30 * smooth((frame.elapsed - roundDuration) / 1.08);
      left.strength = right.strength = drift;
      return { weather, charge: [0, 0], focus: 0, distance: 1.08, darkness: frame.phase === 'windup' ? .45 * fade : .16, shake: 0 };
    }
    case 'showoff':
    case 'respawn': {
      const end = smooth(frame.time / .66);
      left.strength = right.strength = frame.phase === 'showoff' ? .14 * (1 - end) : 0;
      return { weather, charge: [0, 0], focus: 0, distance: frame.phase === 'showoff' ? 1.08 - .10 * end : .98 + .02 * end, darkness: frame.phase === 'showoff' ? .16 * (1 - end) : 0, shake: 0 };
    }
  }
}

function phaseCue(frame: RoundFrame): RoundCue {
  switch (frame.phase) {
    case 'intro': return 'intro';
    case 'player': return events[frame.events[0]].audio;
    case 'cpu': return events[frame.events[1]].audio;
    case 'joint': return 'joint-riser';
    case 'launch': return 'launch-boom';
    case 'brawl': return 'fight-start';
    case 'windup': return 'finisher-riser';
    case 'finisher': return 'finisher';
    case 'showoff': return 'victory';
    case 'respawn': return 'respawn';
  }
}

interface RoundCallbacks {
  onFrame(frame: RoundFrame): void;
  onPhase(frame: RoundFrame, cue: RoundCue): void;
  onComplete(): void;
  rate?(): 0 | 1 | 2;
}

export function createRoundDirector() {
  let request: number | null = null;
  let run = 0;

  function cancel() {
    run++;
    if (request !== null) cancelAnimationFrame(request);
    request = null;
  }

  return {
    get active() { return request !== null; },
    cancel,
    start(picks: RoundPicks, callbacks: RoundCallbacks) {
      cancel();
      const token = run;
      let elapsed = 0;
      let last: number | null = null;
      let phase: Phase | null = null;

      function draw(timestamp: number) {
        if (token !== run) return;
        const rate = callbacks.rate?.() ?? 1;
        if (rate === 0) {
          last = null;
          request = requestAnimationFrame(draw);
          return;
        }
        if (last !== null) elapsed += Math.min(Math.max(0, timestamp - last) / 1000, .10) * rate;
        last = timestamp;
        const frame = frameAt(picks, elapsed);
        if (!frame) {
          request = null;
          callbacks.onComplete();
          return;
        }
        if (phase !== frame.phase) {
          phase = frame.phase;
          callbacks.onPhase(frame, phaseCue(frame));
        }
        if (run !== token) return;
        callbacks.onFrame(frame);
        if (run === token) request = requestAnimationFrame(draw);
      }

      request = requestAnimationFrame(draw);
    },
  };
}
