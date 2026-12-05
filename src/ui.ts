import { moves, winsNeeded, type Match, type Move, type Outcome } from './game';
import cpuPaper from './art/cpu-paper.png';
import cpuRock from './art/cpu-rock.png';
import cpuScissors from './art/cpu-scissors.png';
import duelCpu from './art/duel-cpu.png';
import duelPlayer from './art/duel-player.png';
import playerPaper from './art/player-paper.png';
import playerRock from './art/player-rock.png';
import playerScissors from './art/player-scissors.png';
import resultCpu from './art/result-cpu.png';
import resultDraw from './art/result-draw.png';
import resultPlayer from './art/result-player.png';
import soundOff from './art/sound-off.png';
import soundOn from './art/sound-on.png';
import { events } from './events';
import { formNames } from './forms';
import type { RoundFrame } from './round';

const moveLabels: Record<Move, string> = { rock: 'Rock', paper: 'Paper', scissors: 'Scissors' };
const roundLabels: Record<Outcome, string> = { player: 'Round won', cpu: 'CPU wins the round', draw: 'Draw' };
const resultTitles: Record<Outcome, string> = { player: resultPlayer, cpu: resultCpu, draw: resultDraw };
const finisherLabels: Record<Move, string> = { rock: 'Rock punch', paper: 'Paper chop', scissors: 'Scissors cut' };
const attackTitles = {
  player: { rock: playerRock, paper: playerPaper, scissors: playerScissors },
  cpu: { rock: cpuRock, paper: cpuPaper, scissors: cpuScissors },
};
const attackTilts = { player: [-8, 0, 7], cpu: [7, -8, 0] } as const;

export function find<T extends HTMLElement = HTMLElement>(id: string) {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing game UI element ${id}`);
  return element as T;
}

export function createUI() {
  const menu = find('main-menu');
  const matchPane = find('match');
  const hud = find('hud');
  const phaseLabel = find('phase-label');
  const speed = find('speed-badge');
  const callout = find('showcase-callout');
  const calloutSide = find('showcase-side');
  const calloutWeather = find('showcase-weather');
  const calloutName = find<HTMLImageElement>('showcase-attack');
  const banner = find('round-result');
  const resultTitle = find<HTMLImageElement>('result-title');
  const end = find('match-end');
  const endTitle = find<HTMLImageElement>('end-title-art');
  const moveBar = find('moves');
  const moveButtons = Array.from(moveBar.querySelectorAll<HTMLButtonElement>('button[data-move]'));
  const announce = find('announcer');
  const playerScore = find('player-score');
  const cpuScore = find('cpu-score');
  const roundNumber = find('round-number');
  const matchLength = find('match-length');
  const roundDigits = find('round-digits');
  const lengthDigits = find('length-digits');
  const soundArt = find<HTMLImageElement>('sound-art');
  const soundLabel = find('sound-label');
  let titleVariation = 0;
  let speedSpot = -1;

  function measureHud() {
    if (matchPane.hidden) return;
    const height = hud.getBoundingClientRect().bottom - matchPane.getBoundingClientRect().top;
    matchPane.style.setProperty('--hud-bottom', `${Math.ceil(height) + 8}px`);
  }

  const observer = new ResizeObserver(measureHud);
  observer.observe(hud);
  window.addEventListener('resize', measureHud);

  function setPips(element: HTMLElement, label: string, score: number, target: number) {
    element.replaceChildren(...Array.from({ length: target }, (_, index) => {
      const pip = document.createElement('span');
      pip.className = index < score ? 'pip earned' : 'pip';
      pip.setAttribute('aria-hidden', 'true');
      return pip;
    }));
    element.setAttribute('role', 'img');
    element.setAttribute('aria-label', `${label}: ${score} of ${target} wins`);
  }

  function showDigits(element: HTMLElement, number: string) {
    element.replaceChildren(...Array.from(number, digit => {
      const tile = document.createElement('i');
      tile.style.setProperty('--digit', digit);
      return tile;
    }));
  }

  function showScore(match: Match, round: number) {
    const target = winsNeeded(match.bestOf);
    setPips(playerScore, 'You', match.playerScore, target);
    setPips(cpuScore, 'CPU', match.cpuScore, target);
    const roundText = String(round).padStart(2, '0');
    roundNumber.textContent = `Round ${roundText}`;
    matchLength.textContent = `Best of ${match.bestOf}`;
    showDigits(roundDigits, roundText);
    showDigits(lengthDigits, String(match.bestOf));
  }

  function unlockMoves() {
    moveButtons.forEach(button => {
      button.removeAttribute('aria-disabled');
      button.removeAttribute('data-selected');
    });
  }

  function lockMoves() {
    moveButtons.forEach(button => button.setAttribute('aria-disabled', 'true'));
  }

  function clearCinematic() {
    phaseLabel.hidden = true;
    callout.hidden = true;
    banner.hidden = true;
  }

  return {
    setFastForward(held: boolean) {
      if (held && speed.hidden) {
        speedSpot = speedSpot < 0 ? Math.floor(Math.random() * 4) : (speedSpot + 1 + Math.floor(Math.random() * 3)) % 4;
        speed.dataset.spot = String(speedSpot);
      }
      speed.hidden = !held;
    },
    bindMoves(pick: (move: Move) => void) {
      moveButtons.forEach(button => {
        const move = moves.find(value => value === button.dataset.move);
        if (move) button.addEventListener('click', () => pick(move));
      });
    },
    setMoveShortcuts(available: boolean) {
      moveButtons.forEach(button => {
        const hint = button.querySelector('kbd')!;
        hint.hidden = !available;
        if (available) button.setAttribute('aria-keyshortcuts', hint.textContent ?? '');
        else button.removeAttribute('aria-keyshortcuts');
      });
    },
    setMuted(muted: boolean) {
      soundArt.src = muted ? soundOff : soundOn;
      soundLabel.textContent = muted ? 'Sound off' : 'Sound on';
    },
    showMenu() {
      clearCinematic();
      end.hidden = true;
      banner.hidden = true;
      matchPane.hidden = true;
      menu.hidden = false;
      announce.textContent = '';
      find('start').focus({ preventScroll: true });
    },
    startMatch(match: Match, preparation?: string) {
      clearCinematic();
      menu.hidden = true;
      end.hidden = true;
      banner.hidden = true;
      moveBar.hidden = false;
      matchPane.hidden = false;
      showScore(match, 1);
      measureHud();
      unlockMoves();
      if (preparation) {
        lockMoves();
        phaseLabel.textContent = preparation;
        phaseLabel.hidden = false;
        announce.textContent = `${preparation}.`;
      } else {
        moveButtons[0].focus({ preventScroll: true });
        announce.textContent = 'Round 1. Choose a move.';
      }
    },
    beginRound(move: Move, round: number) {
      titleVariation = (round - 1) % attackTilts.player.length;
      lockMoves();
      const selected = moveButtons.find(button => button.dataset.move === move);
      selected?.setAttribute('data-selected', '');
      selected?.focus({ preventScroll: true });
      phaseLabel.hidden = false;
      phaseLabel.textContent = 'Duel begins';
      announce.textContent = 'Duel begins.';
    },
    showPhase(frame: RoundFrame) {
      if (frame.phase === 'intro') return;
      if (frame.phase === 'player' || frame.phase === 'cpu') {
        const side = frame.phase;
        const event = events[frame.events[side === 'player' ? 0 : 1]];
        const move = frame[side];
        callout.dataset.side = side;
        callout.style.setProperty('--stamp-tilt', `${attackTilts[side][titleVariation]}deg`);
        calloutSide.textContent = side === 'player' ? 'You' : 'CPU';
        calloutName.src = attackTitles[side][move];
        calloutName.alt = formNames[move];
        calloutWeather.textContent = event.name;
        callout.removeAttribute('data-leaving');
        callout.hidden = false;
      } else {
        callout.hidden = true;
      }
      const winnerMove = frame.fight?.outcome === 'player' ? frame.player : frame.cpu;
      const labels = {
        player: 'Player showcase', cpu: 'CPU showcase', joint: 'Joint charge',
        launch: 'Launch', brawl: frame.fight?.style ?? 'Mid-air brawl', windup: 'Finisher charge',
        finisher: frame.fight?.outcome === 'draw' ? 'Double impact' : finisherLabels[winnerMove],
        showoff: frame.final ? 'Final victory' : frame.fight?.outcome === 'draw' ? 'After the clash' : 'Victory pose',
        respawn: 'Respawn',
      };
      phaseLabel.textContent = labels[frame.phase];
      const left = events[frame.events[0]];
      const right = events[frame.events[1]];
      announce.textContent = frame.phase === 'player' ? `Your showcase. ${left.name}, ${formNames[frame.player]}.`
        : frame.phase === 'cpu' ? `CPU showcase. ${right.name}, ${formNames[frame.cpu]}.` : `${labels[frame.phase]}.`;
    },
    updateRound(frame: RoundFrame) {
      if (frame.phase === 'showoff' && frame.time >= 1.35) banner.hidden = true;
      if (frame.phase === 'respawn') banner.hidden = true;
      if ((frame.phase === 'player' || frame.phase === 'cpu') && !callout.hidden) {
        if (frame.time >= 1.63) callout.hidden = true;
        else if (frame.time >= 1.39 && !callout.hasAttribute('data-leaving')) callout.setAttribute('data-leaving', '');
      }
      if (frame.phase !== 'brawl' || !frame.fight) return;
      const clashes = frame.fight.clashes;
      const hit = clashes.filter(clash => frame.time >= clash.at).length;
      const label = `${frame.fight.style} · ${hit}/${clashes.length}`;
      if (phaseLabel.textContent !== label) phaseLabel.textContent = label;
    },
    clearCinematic,
    showResult(match: Match, round: number, outcome: Outcome, player: Move, cpu: Move) {
      lockMoves();
      const title = roundLabels[outcome];
      const picks = `You: ${moveLabels[player]} · CPU: ${moveLabels[cpu]}`;
      resultTitle.src = resultTitles[outcome];
      resultTitle.alt = title;
      find('result-moves').textContent = picks;
      banner.dataset.outcome = outcome;
      showScore(match, round);
      banner.hidden = false;
      announce.textContent = `${title}. ${picks}. Score ${match.playerScore} to ${match.cpuScore}.`;
    },
    readyForRound(match: Match) {
      banner.hidden = true;
      showScore(match, match.history.length + 1);
      unlockMoves();
    },
    showMatchEnd(match: Match, coins: number) {
      phaseLabel.hidden = true;
      const won = match.winner === 'player';
      const title = won ? 'You win the duel' : 'CPU wins the duel';
      endTitle.src = won ? duelPlayer : duelCpu;
      endTitle.alt = title;
      find('end-score').textContent = `You ${match.playerScore} · ${match.cpuScore} CPU`;
      find('duel-reward').textContent = `+${coins} coins`;
      end.dataset.winner = match.winner ?? '';
      banner.hidden = true;
      moveBar.hidden = true;
      end.hidden = false;
      find('play-again').focus({ preventScroll: true });
      announce.textContent = `${title}. Final score ${match.playerScore} to ${match.cpuScore}. Earned ${coins} coins.`;
    },
    dispose() {
      observer.disconnect();
      window.removeEventListener('resize', measureHud);
    },
  };
}
