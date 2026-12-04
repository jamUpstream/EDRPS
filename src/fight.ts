import type { Move, Outcome, Winner } from './game';

export const fightStyles = ['Clash Rally', 'Orbit Duel', 'Sky Dive', 'Pendulum', 'Spiral Rush', 'Hit and Run'] as const;
export type FightStyle = typeof fightStyles[number];
export type FightPhase = 'launch' | 'brawl' | 'windup' | 'finisher' | 'showoff' | 'respawn';
type Vec = readonly [x: number, y: number, z: number];

interface Clash { at: number; center: Vec; angle: number; }
export interface FightPlan {
  style: FightStyle;
  outcome: Outcome;
  clashes: readonly Clash[];
  duration: number;
  longThrow: boolean;
  twist: number;
}

interface Fighter { position: Vec; yaw: number; pitch: number; lean: number; tumble: number; dash: number; }
export interface Burst { center: Vec; age: number; kind: 'clash' | 'launch' | 'finish'; move?: Move; color: Winner | 'draw'; }
export interface FightFrame {
  player: Fighter;
  cpu: Fighter;
  bursts: Burst[];
  focus: Vec;
  swing: number;
  punch: number;
  charge: readonly [number, number];
}

export const fightTiming = { launch: .67, windup: 1.07, finisher: 1.40, showoff: 1.62, finalShowoff: 3.45, respawn: .93 } as const;
const arenaLimit = 4.61;
const tau = Math.PI * 2;
const azimuth = Math.PI / 14;
const unit = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => { const t = unit(n); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: Vec, b: Vec, t: number): Vec => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

function bounded([x, y, z]: Vec): Vec {
  const scale = Math.min(1, arenaLimit / Math.max(.01, Math.hypot(x, z)));
  return [x * scale, Math.max(1.10, y), z * scale];
}

function stylePath(style: FightStyle, i: number, p: number, wind: number): { center: Vec; angle: number } {
  const swap = i % 2 ? -1 : 1;
  switch (style) {
    case 'Clash Rally': return { center: [swap * (.73 + .30 * Math.sin(i)), 2.55 + Math.sin(i * 1.87) * .51, Math.sin(i * 1.42) * .66], angle: swap * .38 };
    case 'Orbit Duel': return { center: [Math.sin(i * .82) * 1.42, 2.70 + Math.sin(i * .77) * .56, Math.cos(i * .82) * 1.20], angle: i * .48 };
    case 'Sky Dive': return { center: [swap * (.76 + p * .56), i % 3 === 0 ? 4.06 : i % 3 === 1 ? 2.92 : 1.87, swap * .72 + p * .46], angle: swap * .52 + .18 + p * .29 };
    case 'Pendulum': return { center: [Math.sin(i * 1.51) * 1.74, 2.38 + Math.abs(Math.sin(i * 1.51)) * .87, Math.cos(i * .83) * .84], angle: Math.sin(i * 1.51) * .84 };
    case 'Spiral Rush': return { center: [Math.cos(i * 1.27) * (1.58 - p * .65), 2.04 + p * 1.66, Math.sin(i * 1.27) * 1.12], angle: i * .71 - wind };
    case 'Hit and Run': return { center: [swap * (.43 + (i % 3) * .57), 2.05 + (i % 4) * .34, Math.sin(i * 2.13) * 1.02], angle: swap * .76 };
  }
}

export function planFight(style: FightStyle, outcome: Outcome, random: () => number): FightPlan {
  const count = 9 + Math.floor(random() * 4);
  const twist = random();
  const longThrow = random() < .38;
  let at = .40;
  const clashes = Array.from({ length: count }, (_, i) => {
    const p = i / (count - 1);
    const lane = stylePath(style, i, p, twist);
    const drift = (outcome === 'draw' ? 0 : outcome === 'player' ? 1 : -1) * p * 1.09;
    const hit = { at, center: bounded([lane.center[0] + drift, lane.center[1], lane.center[2]]), angle: lane.angle + (twist - .5) * .48 };
    at += .36 + random() * .115 + (i % 4 === 2 ? .036 : 0);
    return hit;
  });
  return { style, outcome, clashes, duration: clashes.at(-1)!.at + .26, longThrow, twist };
}

export function pickFightStyle(recent: readonly FightStyle[], random: () => number) {
  const pool = fightStyles.filter(style => !recent.slice(-2).includes(style));
  return pool[Math.floor(random() * pool.length)];
}

function fighter(position: Vec, side: -1 | 1, dash = 0, lean = side * .22, pitch = .10, tumble = 0): Fighter {
  return { position, yaw: azimuth - side * .74, lean, pitch, tumble, dash };
}

function beside(clash: Clash, side: -1 | 1, gap: number, height = 0): Vec {
  return bounded([clash.center[0] + side * gap * Math.cos(clash.angle), clash.center[1] + height, clash.center[2] + side * gap * Math.sin(clash.angle)]);
}

function launchPose(side: -1 | 1, time: number): Fighter {
  const p = unit((time - .07) / (fightTiming.launch - .07));
  const home: Vec = [Math.cos(azimuth) * side * 2.48 + Math.sin(azimuth) * .42, 1.95, -Math.sin(azimuth) * side * 2.48 + Math.cos(azimuth) * .42];
  const up: Vec = [side * 1.81, 2.82 + (side === -1 ? .13 : -.12), side * .34 + .12];
  const position = mix(home, up, 1 - (1 - p) ** 2);
  return fighter(bounded([position[0], position[1] + Math.sin(p * Math.PI) * .81, position[2]]), side, unit(p * 3) * (1 - p) * .60, side * (.22 + .27 * Math.sin(p * Math.PI)));
}

export function sampleBrawl(plan: FightPlan, time: number, side: -1 | 1): Fighter {
  const next = plan.clashes.findIndex(hit => hit.at > time);
  const isFirst = next === 0;
  if (isFirst) {
    const hit = plan.clashes[0];
    const p = unit(time / hit.at);
    const hand = fighter(mix(launchPose(side, fightTiming.launch).position, beside(hit, side, .38), p ** 2.9), side, p ** 1.1, side * (.22 + p * .33), -.16 * p);
    hand.yaw -= hit.angle * .62 * p;
    return hand;
  }
  const previous = plan.clashes[next < 0 ? plan.clashes.length - 1 : next - 1];
  const nextHit = plan.clashes[next];
  const age = time - previous.at;
  const interval = nextHit ? nextHit.at - previous.at : .26;
  const p = unit((age - .038) / (interval - .038));
  const loser = plan.outcome === (side === -1 ? 'cpu' : 'player');
  const recoil = beside(previous, side, loser ? 1.6 : 1.26, (side === -1 ? .28 : -.19) + (loser ? .11 : 0));
  const strike = beside(previous, side, .38);
  const target = nextHit ? beside(nextHit, side, .38) : recoil;
  const dash = nextHit ? unit((p - .42) / .58) : 0;
  const position = p < .29 ? mix(strike, recoil, 1 - (1 - p / .29) ** 3) : mix(recoil, target, dash ** 2.65);
  const facing = previous.angle + (nextHit ? (nextHit.angle - previous.angle) * smooth(dash) : 0);
  const hand = fighter(bounded(position), side, dash ** 1.1, side * (.32 + dash * .45), -.13 - dash * .13);
  hand.yaw -= facing * .62;
  return hand;
}

function finishingPose(plan: FightPlan, side: -1 | 1, move: Move, phase: 'windup' | 'finisher', time: number): Fighter {
  const before = sampleBrawl(plan, plan.duration, side).position;
  const winner = plan.outcome === (side === -1 ? 'player' : 'cpu');
  const throws = plan.outcome === 'draw' || !winner;
  const start: Vec = [side * (winner ? 2.12 : 1.78), winner ? 2.59 : 2.37, side * -.23];
  const swing = move === 'rock' ? .40 : move === 'paper' ? 1.08 : .65;
  if (phase === 'windup') {
    const p = smooth(time / .60);
    return fighter(mix(before, start, p), side, 0, side * (.27 - (winner ? swing * p * .62 : .05)), -.11 + (winner ? p * .27 : 0));
  }

  const hitAt = .27;
  const p = unit(time / hitAt);
  const meet: Vec = [side * .30, 2.43, side * -.10];
  if (time <= hitAt + .075) {
    const drive = p ** 2.6;
    const position = mix(start, meet, drive);
    const arc = winner ? Math.sin(p * Math.PI) : 0;
    const strike: Vec = [position[0], position[1] + (move === 'paper' ? arc * .79 : arc * .14), position[2] + (move === 'scissors' ? arc * side * .70 : 0)];
    const pitch = (move === 'paper' && winner ? -.84 : -.31) * p;
    const hand = fighter(strike, side, p * (time <= hitAt ? 1 : 0), side * (.25 + (winner ? swing * (p - .33) : .15)), pitch);
    if (winner && move === 'scissors') hand.yaw -= side * arc * .52;
    return hand;
  }
  const age = time - hitAt - .075;
  if (throws) {
    const speed = (plan.longThrow ? 10.4 : 5.6) + plan.twist;
    const position: Vec = [meet[0] + side * age * speed, Math.max(.48, meet[1] + 4.4 * age - 6.7 * age * age), meet[2] + side * age * (1.45 + plan.twist * 1.4)];
    const tumble = fighter(position, side, 0, side * (.40 + age * 7), -.32 + age * 8.4, unit(age * 4));
    tumble.yaw += side * age * 6.2;
    return tumble;
  }
  return fighter(mix(meet, [side * 1.08, 2.06, .15], smooth(age / .73)), side, 0, side * (.32 + swing * (1 - unit(age * 1.2))), -.31 + unit(age) * .41);
}

function showoffPose(plan: FightPlan, side: -1 | 1, move: Move, time: number): Fighter {
  if (plan.outcome !== (side === -1 ? 'player' : 'cpu')) {
    return finishingPose(plan, side, move, 'finisher', fightTiming.finisher + Math.min(time, .58));
  }
  const end = finishingPose(plan, side, move, 'finisher', fightTiming.finisher);
  const pose = smooth(time / .57);
  const height = 2.86 + Math.sin(time * 4.1) * .09;
  const hand = fighter(mix(end.position, [side * .31, height, 1.04], pose), side, 0, lerp(end.lean, Math.sin(time * 3.0) * .11, pose), lerp(end.pitch, -.045, pose));
  hand.yaw = lerp(end.yaw, azimuth + Math.sin(time * 2.0) * .16, pose);
  return hand;
}

function respawnPose(plan: FightPlan, side: -1 | 1, move: Move, time: number, final: boolean): Fighter {
  const end = showoffPose(plan, side, move, final ? fightTiming.finalShowoff : fightTiming.showoff);
  const p = smooth(time / fightTiming.respawn);
  const home: Vec = [Math.cos(azimuth) * side * 2.48 + Math.sin(azimuth) * .42, 1.55, -Math.sin(azimuth) * side * 2.48 + Math.cos(azimuth) * .42];
  const position = mix(end.position, home, p);
  const hand = fighter([position[0], Math.max(.94, position[1]) + Math.sin(p * Math.PI) * .91, position[2]], side, 0, lerp(end.lean, side * .22, p), lerp(end.pitch, .1, p));
  const turn = azimuth - side * .69;
  hand.yaw = turn + Math.atan2(Math.sin(end.yaw - turn), Math.cos(end.yaw - turn)) * (1 - p);
  return hand;
}

export function sampleFight(plan: FightPlan, phase: FightPhase, time: number, playerMove: Move, cpuMove: Move, final = false): FightFrame {
  const hit = phase === 'brawl' ? plan.clashes.filter(clash => clash.at <= time).length : 0;
  const last = plan.clashes[hit - 1];
  const focus: Vec = last ? last.center : [0, phase === 'launch' ? 2.06 : 2.46, 0];
  const bursts: Burst[] = [];
  const finishingMove = plan.outcome === 'player' ? playerMove : plan.outcome === 'cpu' ? cpuMove : undefined;
  function add(age: number, center: Vec, kind: Burst['kind'], move?: Move) {
    if (age >= 0 && age < (kind === 'clash' ? .46 : .95)) bursts.push({ age, center, kind, move, color: kind === 'finish' ? plan.outcome : 'draw' });
  }
  if (phase === 'launch') add(time - .075, [0, .52, 0], 'launch');
  if (phase === 'brawl') for (const clash of plan.clashes.slice(Math.max(0, hit - 2), hit)) add(time - clash.at, clash.center, 'clash');
  if (phase === 'brawl' && time < .37) add(time + fightTiming.launch - .075, [0, .52, 0], 'launch');
  if (phase === 'windup') add(time + plan.duration - plan.clashes.at(-1)!.at, plan.clashes.at(-1)!.center, 'clash');
  if (phase === 'finisher') add(time - .27, [0, 2.42, .07], 'finish', finishingMove);

  function sample(side: -1 | 1, move: Move) {
    if (phase === 'launch') return launchPose(side, time);
    if (phase === 'brawl') return sampleBrawl(plan, time, side);
    if (phase === 'showoff') return showoffPose(plan, side, move, time);
    if (phase === 'respawn') return respawnPose(plan, side, move, time, final);
    return finishingPose(plan, side, move, phase, time);
  }
  const pulse = bursts.reduce((highest, burst) => Math.max(highest, Math.max(0, 1 - burst.age * 6.4) ** 2), 0);
  const windup = smooth(time / .83);
  let charge: [number, number] = [0, 0];
  if (phase === 'launch') charge = [1 - unit(time * 5), 1 - unit(time * 5)];
  if (phase === 'windup') charge = [plan.outcome !== 'cpu' ? windup : 0, plan.outcome !== 'player' ? windup : 0];
  if (phase === 'finisher') charge = [plan.outcome !== 'cpu' ? 1 - unit(time / .37) : 0, plan.outcome !== 'player' ? 1 - unit(time / .37) : 0];
  return { player: sample(-1, playerMove), cpu: sample(1, cpuMove), bursts, focus, swing: phase === 'brawl' ? Math.sin(time * 2.95 + plan.twist * tau) * .39 : .05, punch: pulse, charge };
}
