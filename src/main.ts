import './style.css';
import { createAudio } from './audio';
import { chooseCpuMove, createMatch, finishRound, type Match, type Move } from './game';
import { chooseEvents, type EventPair } from './events';
import { pickFightStyle, planFight, type FightStyle } from './fight';
import { bindRoundSpeed } from './hold-speed';
import { bindArenaOrbit, bindMenu } from './menu';
import { createRoundDirector, roundLook } from './round';
import { createScene } from './scene';
import { loadSettings, saveSettings } from './settings';
import { createUI, find } from './ui';

const canvas = find<HTMLCanvasElement>('arena');
const settings = loadSettings();
const audio = createAudio(settings.muted);
const director = createRoundDirector();
const ui = createUI();
const speed = bindRoundSpeed(() => director.active, ui.setFastForward);
const scene = createScene(canvas, cue => audio.arena(cue, speed.rate()));
if (!scene) {
  canvas.hidden = true;
  document.querySelector<HTMLElement>('.fallback')!.hidden = false;
}

const orbitArea = find('arena-orbit');
const disposeOrbit = scene && bindArenaOrbit(find('main-menu'), orbitArea, scene.rotatePreview);
orbitArea.hidden = !scene;
let match: Match | null = null;
let previousEvents: EventPair | null = null;
let recentStyles: FightStyle[] = [];

function clearShowcase() {
  scene?.setRoundFrame(null);
  ui.clearCinematic();
}

function cancelRound() {
  director.cancel();
  audio.stop();
  speed.reset();
  clearShowcase();
}

function openMenu() {
  const finished = match?.winner != null;
  cancelRound();
  match = null;
  ui.showMenu();
  if (finished) {
    audio.unlock();
    scene?.rebuildArena();
  }
  else scene?.resetArena();
}

function prepareMatch() {
  cancelRound();
  audio.unlock();
  scene?.setCpuHand(Math.random() < .5 ? 'left' : 'right');
  match = createMatch(settings.bestOf);
  return match;
}

function startMatch() {
  const next = prepareMatch();
  const ready = () => ui.startMatch(next);
  if (scene?.alignArenaForDuel(ready)) ui.startMatch(next, 'Aligning arena');
  else ready();
}

function playAgain() {
  if (!scene) { startMatch(); return; }
  const next = prepareMatch();
  ui.startMatch(next, 'Rebuilding arena');
  scene.rebuildArena(() => ui.startMatch(next));
}

function pick(player: Move) {
  if (!match || match.winner || director.active || scene?.preparingRound) return;
  audio.unlock();
  const pending = match;
  const cpu = chooseCpuMove(settings.difficulty, pending.history, Math.random);
  const result = finishRound(pending, player, cpu);
  if (!result) return;
  const selectedEvents = chooseEvents(previousEvents, Math.random);
  const style = pickFightStyle(recentStyles, Math.random);
  const fight = planFight(style, result.outcome, Math.random);
  const picks = { player, cpu, events: selectedEvents, fight, final: result.match.winner !== null };
  ui.beginRound(player, result.round);
  director.start(picks, {
    rate: speed.rate,
    onPhase(frame, cue) {
      audio.phase(frame, cue, speed.rate());
      ui.showPhase(frame);
      if (frame.phase === 'showoff') {
        match = result.match;
        previousEvents = selectedEvents;
        recentStyles = [...recentStyles.slice(-1), style];
        ui.showResult(result.match, result.round, result.outcome, player, cpu);
      }
      if (frame.phase === 'respawn' && result.match.winner) ui.showMatchEnd(result.match);
    },
    onFrame(frame) {
      audio.step(frame, speed.rate());
      scene?.setRoundFrame(frame, roundLook(frame), result.round);
      ui.updateRound(frame);
    },
    onComplete() {
      speed.reset();
      clearShowcase();
      if (!result.match.winner) ui.readyForRound(result.match);
    },
  });
}

function updateSettings() {
  scene?.setPlayerHand(settings.hand);
  ui.setMuted(settings.muted);
  saveSettings(settings);
}

bindMenu(find<HTMLFormElement>('setup'), settings, updateSettings, startMatch);
ui.bindMoves(pick);
find('menu').addEventListener('click', openMenu);
find('end-menu').addEventListener('click', openMenu);
find('play-again').addEventListener('click', playAgain);
find('sound').addEventListener('click', () => {
  settings.muted = !settings.muted;
  audio.setMuted(settings.muted);
  ui.setMuted(settings.muted);
  saveSettings(settings);
});
scene?.setPlayerHand(settings.hand);
ui.setMuted(settings.muted);

const keys: Partial<Record<string, Move>> = { r: 'rock', p: 'paper', s: 'scissors' };
const desktopShortcuts = window.matchMedia('(hover: hover) and (pointer: fine) and (not (any-pointer: coarse))');
function syncMoveShortcuts() {
  ui.setMoveShortcuts(desktopShortcuts.matches);
}
function onKey(event: KeyboardEvent) {
  if (!desktopShortcuts.matches || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
  const move = keys[event.key.toLowerCase()];
  if (move) pick(move);
}
desktopShortcuts.addEventListener('change', syncMoveShortcuts);
syncMoveShortcuts();
window.addEventListener('keydown', onKey);

function dispose() {
  cancelRound();
  audio.dispose();
  disposeOrbit?.();
  speed.dispose();
  ui.dispose();
  scene?.dispose();
  desktopShortcuts.removeEventListener('change', syncMoveShortcuts);
  window.removeEventListener('keydown', onKey);
  window.removeEventListener('pagehide', onPageHide);
}

function onPageHide(event: PageTransitionEvent) {
  if (!event.persisted) dispose();
}

window.addEventListener('pagehide', onPageHide);
import.meta.hot?.dispose(dispose);
