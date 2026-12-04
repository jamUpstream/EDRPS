import type { BestOf, Difficulty } from './game';
import type { Handedness } from './hands';

export interface Settings {
  difficulty: Difficulty;
  hand: Handedness;
  bestOf: BestOf;
  muted: boolean;
}

const key = 'epic-duel.settings';
const defaults: Settings = { difficulty: 'normal', hand: 'left', bestOf: 3, muted: false };

export function loadSettings(): Settings {
  try {
    const data: Partial<Settings> | null = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (!data) return { ...defaults };
    return {
      difficulty: data.difficulty === 'easy' || data.difficulty === 'hard' ? data.difficulty : defaults.difficulty,
      hand: data.hand === 'right' ? data.hand : defaults.hand,
      bestOf: data.bestOf === 5 || data.bestOf === 7 ? data.bestOf : defaults.bestOf,
      muted: data.muted === true,
    };
  } catch {
    return { ...defaults };
  }
}

export function saveSettings(settings: Settings) {
  try {
    localStorage.setItem(key, JSON.stringify(settings));
  } catch {
    // Settings remain usable in the current session when storage is unavailable.
  }
}
