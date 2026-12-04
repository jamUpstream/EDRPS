import { describe, expect, it } from 'vitest';
import { fightStyles, fightTiming, pickFightStyle, planFight, sampleBrawl, sampleFight, type FightStyle } from './fight';
import { frameAt, phases, type RoundPicks } from './round';

describe('mid-air fight planner', () => {
  it.each(fightStyles)('%s plans 9–12 distinct, bounded hits with finite hand poses', (style) => {
    for (const outcome of ['player', 'cpu', 'draw'] as const) {
      const plan = planFight(style, outcome, () => .58);
      expect(plan.clashes.length).toBeGreaterThanOrEqual(9);
      expect(plan.clashes.length).toBeLessThanOrEqual(12);
      expect(new Set(plan.clashes.map(hit => hit.center.join(','))).size).toBe(plan.clashes.length);
      expect(plan.clashes.every((hit, i) => i === 0 || hit.at > plan.clashes[i - 1].at)).toBe(true);
      for (let step = 0; step <= 180; step++) {
        for (const side of [-1, 1] as const) {
          const pose = sampleBrawl(plan, plan.duration * step / 180, side);
          const [x, y, z] = pose.position;
          expect([x, y, z, pose.yaw, pose.pitch, pose.lean].every(Number.isFinite)).toBe(true);
          expect(Math.hypot(x, z)).toBeLessThanOrEqual(4.62);
          expect(y).toBeGreaterThanOrEqual(1.10);
        }
      }
    }
  });

  it('avoids either of the previous two styles', () => {
    const recent: FightStyle[] = [];
    for (let round = 0; round < 18; round++) {
      const style = pickFightStyle(recent, () => (round % 6) / 6);
      expect(recent.slice(-2)).not.toContain(style);
      recent.push(style);
    }
  });

  it('holds both hand positions at the hit before recoil, then creates a dash', () => {
    const plan = planFight('Clash Rally', 'cpu', () => .99);
    const impact = plan.clashes[0].at;
    const next = plan.clashes[1].at;
    const atHit = sampleBrawl(plan, impact, -1);
    expect(sampleBrawl(plan, impact + .025, -1).position).toEqual(atHit.position);
    expect(sampleBrawl(plan, impact + .14, -1).position).not.toEqual(atHit.position);
    expect(sampleBrawl(plan, next - .06, -1).dash).toBeGreaterThan(.5);
  });

  it('flings the losing hand and uses the winner’s move for the impact', () => {
    const plan = planFight('Sky Dive', 'cpu', () => .1);
    const contact = sampleFight(plan, 'finisher', .3, 'paper', 'scissors');
    expect(contact.bursts).toEqual([expect.objectContaining({ kind: 'finish', move: 'scissors', color: 'cpu' })]);
    const aftermath = sampleFight(plan, 'finisher', 1.25, 'paper', 'scissors');
    expect(aftermath.player.tumble).toBeGreaterThan(.8);
    expect(aftermath.player.position[0]).toBeLessThan(-8);
    expect(aftermath.cpu.tumble).toBe(0);
  });

  it('flings both hands on a draw', () => {
    const plan = planFight('Pendulum', 'draw', () => .2);
    const aftermath = sampleFight(plan, 'finisher', 1.21, 'rock', 'rock');
    expect(aftermath.player.position[0]).toBeLessThan(-8);
    expect(aftermath.cpu.position[0]).toBeGreaterThan(8);
    expect(aftermath.player.tumble).toBe(aftermath.cpu.tumble);
  });

  it('runs launch, brawl, finisher, victory pose and respawn in order, with a longer final celebration', () => {
    const fight = planFight('Hit and Run', 'player', () => .5);
    const picks: RoundPicks = { player: 'rock', cpu: 'scissors', events: ['eclipse', 'tornado'], fight };
    const showcase = phases.reduce((total, phase) => total + phase.duration, 0);
    const brawl = showcase + fightTiming.launch;
    const windup = brawl + fight.duration;
    const finisher = windup + fightTiming.windup;
    expect(frameAt(picks, showcase + .01)?.phase).toBe('launch');
    expect(frameAt(picks, brawl + .01)?.phase).toBe('brawl');
    expect(frameAt(picks, windup + .01)?.phase).toBe('windup');
    expect(frameAt(picks, finisher + .01)?.phase).toBe('finisher');
    const showoff = finisher + fightTiming.finisher;
    const respawn = showoff + fightTiming.showoff;
    expect(frameAt(picks, showoff + .01)?.phase).toBe('showoff');
    expect(frameAt(picks, respawn + .01)?.phase).toBe('respawn');
    expect(frameAt(picks, respawn + fightTiming.respawn + .01)).toBeNull();
    const final = { ...picks, final: true };
    expect(frameAt(final, respawn + .01)?.phase).toBe('showoff');
    expect(frameAt(final, showoff + fightTiming.finalShowoff + .01)?.phase).toBe('respawn');
  });

  it('turns the winner toward the camera and returns both hands to their starting lanes', () => {
    const fight = planFight('Clash Rally', 'cpu', () => .5);
    const victory = sampleFight(fight, 'showoff', 1.4, 'paper', 'scissors');
    expect(Math.abs(victory.cpu.position[0])).toBeLessThan(1);
    expect(Math.abs(victory.cpu.yaw - Math.PI / 14)).toBeLessThan(.17);
    expect(victory.player.tumble).toBeGreaterThan(.8);
    const home = sampleFight(fight, 'respawn', fightTiming.respawn, 'paper', 'scissors', true);
    expect(home.player.position[0]).toBeLessThan(-2);
    expect(home.cpu.position[0]).toBeGreaterThan(2);
    for (const hand of [home.player, home.cpu]) {
      expect(hand.position[1]).toBeCloseTo(1.55);
      expect(hand.tumble).toBe(0);
    }
  });
});
