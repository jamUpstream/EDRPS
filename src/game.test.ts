import { describe, expect, it } from 'vitest';
import { chooseCpuMove, createMatch, finishRound, getOutcome, moves, winsNeeded } from './game';
import type { BestOf, Match, Move, Outcome } from './game';

describe('round rules', () => {
  const outcomes: Outcome[][] = [
    ['draw', 'cpu', 'player'],
    ['player', 'draw', 'cpu'],
    ['cpu', 'player', 'draw'],
  ];

  it.each(moves)('resolves every pairing for %s', (player) => {
    expect(moves.map(cpu => getOutcome(player, cpu))).toEqual(outcomes[moves.indexOf(player)]);
  });

  it('records draws without awarding pips and keeps prior match state immutable', () => {
    const initial = createMatch(3);
    const draw = finishRound(initial, 'paper', 'paper')!;
    expect(draw).toMatchObject({ outcome: 'draw', round: 1, match: { playerScore: 0, cpuScore: 0, history: ['paper'] } });
    expect(initial.history).toEqual([]);
    expect(finishRound(draw.match, 'rock', 'scissors')).toMatchObject({ round: 2, match: { playerScore: 1 } });
  });
});

describe('match progression', () => {
  it.each([3, 5, 7] as const)('ends a best-of-%s at the required score', (bestOf: BestOf) => {
    let match: Match = createMatch(bestOf);
    for (let round = 1; round <= winsNeeded(bestOf); round++) {
      expect(match.winner).toBeNull();
      match = finishRound(match, 'rock', 'scissors')!.match;
      expect(match.playerScore).toBe(round);
    }
    expect(match.winner).toBe('player');
    expect(finishRound(match, 'scissors', 'paper')).toBeNull();
  });

  it('can finish with a CPU win', () => {
    const first = finishRound(createMatch(3), 'rock', 'paper')!;
    expect(finishRound(first.match, 'scissors', 'rock')?.match).toMatchObject({ cpuScore: 2, winner: 'cpu' });
  });
});

describe('CPU picks', () => {
  it.each(moves)('can pick %s with no player history', (move) => {
    expect(chooseCpuMove('hard', [], () => (moves.indexOf(move) + .5) / 3)).toBe(move);
  });

  it('goes random more readily on Easy and counters repeated moves on Normal', () => {
    const history: Move[] = ['rock', 'rock', 'scissors', 'rock'];
    expect(chooseCpuMove('easy', history, () => .31)).toBe('rock');
    expect(chooseCpuMove('normal', history, () => .31)).toBe('paper');
  });

  it('counters the expected follow-up on Hard', () => {
    const cycle: Move[] = ['rock', 'paper', 'rock', 'paper', 'rock'];
    expect(chooseCpuMove('hard', cycle, () => .1)).toBe('scissors');
  });

  it('still mixes in random picks on Hard', () => {
    const random = [0.91, 0.4][Symbol.iterator]();
    expect(chooseCpuMove('hard', ['paper', 'paper'], () => random.next().value!)).toBe('paper');
  });
});
