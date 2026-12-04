import { expect, it } from 'vitest';
import { createArena, shatterLimit, type ArenaCue } from './arena';
import { planFight } from './fight';
import { frameAt, type RoundPicks } from './round';

it('keeps earlier scars and gaps, clears the final floor, and restores it for a new match', () => {
  const cues: ArenaCue[] = [];
  const arena = createArena(cue => cues.push(cue));
  const tiles = arena.root.children.filter(tile => tile.children.length > 0);
  const picks: RoundPicks = {
    player: 'rock', cpu: 'scissors', events: ['eclipse', 'tornado'],
    fight: planFight('Clash Rally', 'player', () => .5),
  };
  function play(round: number, final = false) {
    for (let time = 0; ; time += 1 / 30) {
      const frame = frameAt({ ...picks, final }, time);
      if (!frame) return;
      arena.step(frame, round, false);
    }
  }
  play(1);
  const gaps = tiles.filter(tile => !tile.visible);
  const scars = tiles.filter(tile => tile.visible && tile.children[0].visible);
  expect(gaps.length).toBeGreaterThan(0);
  expect(gaps.length).toBeLessThanOrEqual(shatterLimit(1));
  expect(scars.length).toBeGreaterThan(0);
  const firstBreaks = cues.flatMap(cue => cue.kind === 'break' ? [cue.count] : []);
  expect(firstBreaks.reduce((sum, count) => sum + count, 0)).toBe(gaps.length);

  arena.step(frameAt(picks, 0)!, 2, false);
  expect(gaps.every(tile => !tile.visible)).toBe(true);
  expect(scars.every(tile => tile.children[0].visible)).toBe(true);
  play(2);
  const secondGaps = tiles.filter(tile => !tile.visible).length;
  expect(secondGaps - gaps.length).toBeGreaterThan(0);
  expect(secondGaps - gaps.length).toBeLessThanOrEqual(shatterLimit(2));

  play(3, true);
  expect(tiles.every(tile => !tile.visible)).toBe(true);
  const breaks = cues.filter(cue => cue.kind === 'break');
  expect(breaks.some(cue => cue.collapse)).toBe(true);
  expect(breaks.reduce((sum, cue) => sum + cue.count, 0)).toBe(tiles.length);
  cues.length = 0;
  arena.rebuild(0);
  expect(tiles.every(tile => !tile.visible)).toBe(true);
  expect(cues).toEqual([]);
  arena.rebuild(.32);
  expect(tiles.some(tile => tile.visible && tile.position.y < 0)).toBe(true);
  expect(tiles.some(tile => !tile.visible)).toBe(true);
  arena.rebuild(.68);
  arena.rebuild(.81);
  arena.rebuild(1);
  arena.rebuild(1);
  expect(cues).toEqual([{ kind: 'rise' }, { kind: 'seat', band: 0 }, { kind: 'seat', band: 1 }, { kind: 'seat', band: 2 }]);
  arena.reset();
  expect(tiles.every(tile => tile.visible && tile.position.y === 0 && !tile.children[0].visible)).toBe(true);
});
