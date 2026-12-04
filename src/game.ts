export const moves = ['rock', 'paper', 'scissors'] as const;
export type Move = typeof moves[number];
export type Difficulty = 'easy' | 'normal' | 'hard';
export type BestOf = 3 | 5 | 7;
export type Winner = 'player' | 'cpu';
export type Outcome = Winner | 'draw';

const counter: Record<Move, Move> = { rock: 'paper', paper: 'scissors', scissors: 'rock' };
const counterChance: Record<Difficulty, number> = { easy: .15, normal: .50, hard: .85 };

export interface Match {
  readonly bestOf: BestOf;
  readonly playerScore: number;
  readonly cpuScore: number;
  readonly history: readonly Move[];
  readonly winner: Winner | null;
}

export function createMatch(bestOf: BestOf): Match {
  return { bestOf, playerScore: 0, cpuScore: 0, history: [], winner: null };
}

export function winsNeeded(bestOf: BestOf) {
  return (bestOf + 1) / 2;
}

export function getOutcome(player: Move, cpu: Move): Outcome {
  if (player === cpu) return 'draw';
  return counter[cpu] === player ? 'player' : 'cpu';
}

export function finishRound(match: Match, player: Move, cpu: Move) {
  if (match.winner) return null;
  const outcome = getOutcome(player, cpu);
  const playerScore = match.playerScore + Number(outcome === 'player');
  const cpuScore = match.cpuScore + Number(outcome === 'cpu');
  const target = winsNeeded(match.bestOf);
  const winner = playerScore === target ? 'player' : cpuScore === target ? 'cpu' : null;
  const next: Match = { ...match, playerScore, cpuScore, history: [...match.history, player], winner };
  return { match: next, outcome, player, cpu, round: next.history.length };
}

function mostFrequent(history: readonly Move[]) {
  const counts: Record<Move, number> = { rock: 0, paper: 0, scissors: 0 };
  for (const move of history) counts[move]++;
  return history.reduce((best, move) => counts[move] >= counts[best] ? move : best);
}

export function chooseCpuMove(difficulty: Difficulty, history: readonly Move[], random: () => number): Move {
  if (!history.length || random() >= counterChance[difficulty]) {
    return moves[Math.floor(random() * moves.length)];
  }

  const recent = history.slice(-12);
  const last = recent[recent.length - 1];
  if (difficulty === 'easy') return counter[last];
  if (difficulty === 'hard') {
    const followups = recent.slice(1).filter((_, index) => recent[index] === last);
    if (followups.length) return counter[mostFrequent(followups)];
  }
  return counter[mostFrequent(recent)];
}
