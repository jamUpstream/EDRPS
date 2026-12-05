import {
  BasicShadowMap, BufferAttribute, BufferGeometry, DirectionalLight, HemisphereLight, InstancedMesh, MathUtils, Mesh,
  LineSegments, OrthographicCamera, Points, PointsMaterial, Scene, Sprite, WebGLRenderer,
} from 'three';
import { createArena, type ArenaCue } from './arena';
import { createCelebration } from './celebration';
import { fightTiming, sampleFight } from './fight';
import { createForms } from './forms';
import type { Move } from './game';
import { createFighterRig, type Handedness } from './hands';
import { createPixelStage } from './pixel-stage';
import { createFightEffects } from './powers';
import { createRenderBudget } from './render-budget';
import type { HandSkin } from './progress';
import type { RoundFrame, RoundLook } from './round';
import { createWeather } from './weather';

function makeStars() {
  const positions = new Float32Array(210 * 3);
  for (let i = 0; i < positions.length / 3; i++) {
    positions[i * 3] = Math.sin(i * 1.317) * Math.cos(i * 4.122) * 40;
    positions[i * 3 + 1] = 5 + Math.sin(i * 3.71) * 20;
    positions[i * 3 + 2] = -9 - (1 + Math.cos(i * 2.542)) * 10;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  return new Points(geometry, new PointsMaterial({ color: 0xa5a8db, size: .055, transparent: true, opacity: .42, depthWrite: false }));
}

export function createScene(canvas: HTMLCanvasElement, onArenaCue?: (cue: ArenaCue) => void) {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: false });
  if (!context) return null;

  const renderer = new WebGLRenderer({ canvas, context, alpha: false, antialias: false });
  renderer.setClearColor(0x111420, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = BasicShadowMap;
  const pixelStage = createPixelStage(renderer);
  const scene = new Scene();
  const camera = new OrthographicCamera(-7.9, 7.9, 5, -5, .1, 65);
  const player = createFighterRig('left', 0x4f9ef5);
  const cpu = createFighterRig('right', 0xf38143);
  const playerForm = createForms(0x4f9ef5, -1);
  const cpuForm = createForms(0xf38143, 1);
  const leftWeather = createWeather(-1);
  const rightWeather = createWeather(1);
  const impactEffects = createFightEffects();
  const floor = createArena(onArenaCue);
  const celebration = createCelebration();
  const budget = createRenderBudget();

  const key = new DirectionalLight(0xffedcd, 2.72);
  key.position.set(-4.8, 8, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(512, 512);
  key.shadow.camera.left = -8;
  key.shadow.camera.right = 8;
  key.shadow.camera.top = 7;
  key.shadow.camera.bottom = -7;
  key.shadow.camera.far = 26;
  key.shadow.bias = -.0004;
  key.shadow.normalBias = .028;
  const rim = new DirectionalLight(0x8b9bea, 1.35);
  rim.position.set(-6, 4, -5);
  const ambient = new HemisphereLight(0xd2cae9, 0x594052, 1.55);
  for (const model of [player, cpu]) model.traverse(object => { if (object instanceof Mesh) object.castShadow = true; });
  scene.add(key, rim, ambient, makeStars(), floor.root, player, cpu);
  scene.add(leftWeather.root, rightWeather.root, playerForm.root, cpuForm.root, impactEffects.root, celebration.root);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const elevation = Math.PI / 6;
  const azimuth = Math.PI / 14;
  let previewYaw = 0;
  const sinAzimuth = Math.sin(azimuth);
  const cosAzimuth = Math.cos(azimuth);
  const distance = 18;
  let targetY = .48;
  let portrait = 0;
  let cinematic: { frame: RoundFrame; look: RoundLook } | null = null;
  let lastReducedStep = -1;
  let lastStep = -1;
  let lastRenderTime: number | null = null;
  let canvasWidth = 0;
  let canvasHeight = 0;
  let appliedLimit = budget.limited;
  let rebuild: { started: number; onComplete?: () => void } | null = null;
  let cameraReturn: { from: number; started: number; duration: number; onComplete: () => void } | null = null;

  function finishRebuild() {
    const completed = rebuild;
    rebuild = null;
    if (reducedMotion.matches) onArenaCue?.({ kind: 'seat', band: 2 });
    else floor.rebuild(1);
    floor.reset();
    completed?.onComplete?.();
  }

  function finishCameraReturn() {
    const completed = cameraReturn;
    cameraReturn = null;
    previewYaw = 0;
    completed?.onComplete();
  }

  function resetArena() {
    previewYaw = 0;
    cameraReturn = null;
    rebuild = null;
    floor.reset();
    if (reducedMotion.matches) render(0);
  }

  function stageHand(model: typeof cpu, side: -1 | 1, move: Move, time: number, phase: number, lift: number) {
    // A line across the camera's horizontal axis gives the fighters equal depth.
    const lane = side * 2.48;
    const forward = .42;
    model.position.set(
      lane * cosAzimuth + forward * sinAzimuth,
      1.55 + Math.sin(time * 1.9 + phase) * .072 + lift,
      -lane * sinAzimuth + forward * cosAzimuth,
    );
    // Keep the fingers readable in profile when the hand reveals its move.
    const turnIn = move === 'rock' ? .69 : .46;
    model.rotation.set(.10, azimuth - side * turnIn + Math.sin(time * 1.35 + phase) * .025, side * .22);
    model.setPose(move);
  }

  function render(time: number) {
    const reduced = reducedMotion.matches;
    const frame = cinematic?.frame;
    const look = cinematic?.look;
    const elapsed = frame?.elapsed ?? 0;
    const left = look?.weather[0];
    const right = look?.weather[1];
    const phase = frame?.phase;
    const combat = frame?.fight && (phase === 'launch' || phase === 'brawl' || phase === 'windup' ||
      phase === 'finisher' || phase === 'showoff' || phase === 'respawn')
      ? sampleFight(frame.fight, phase, frame.time, frame.player, frame.cpu, frame.final) : null;
    const impact = combat?.punch ?? 0;
    const darkness = (look?.darkness ?? 0) * (reduced ? .55 : 1);
    const shake = reduced ? 0 : (look?.shake ?? 0) + impact * .21;
    const focus = reduced ? 0 : (combat ? combat.focus[0] * .27 : look?.focus ?? 0) * MathUtils.lerp(1, .37, portrait);
    const scale = look ? 1 + (look.distance - 1) * (reduced ? .32 : MathUtils.lerp(1, .48, portrait)) : 1;
    camera.zoom = (1 + impact * (reduced ? .028 : .157)) / scale;
    const aimLift = frame?.phase === 'respawn' ? 1 - frame.progress : 1;
    const aimY = targetY + (combat ? (.55 + Math.max(0, combat.focus[1] - 2.3) * .22) * aimLift : 0);
    const swing = !reduced && combat ? combat.swing * MathUtils.lerp(1, .63, portrait) : 0;
    const groundDistance = Math.cos(elevation) * distance;
    const viewAngle = azimuth + previewYaw + swing;
    camera.position.set(focus + Math.sin(viewAngle) * groundDistance, aimY + Math.sin(elevation) * distance, Math.cos(viewAngle) * groundDistance);
    camera.lookAt(focus, aimY, 0);
    camera.position.x += Math.sin(elapsed * 72) * shake;
    camera.position.y += Math.cos(elapsed * 67) * shake;
    camera.updateProjectionMatrix();

    const lift = .12 + (look?.darkness ?? 0) * .28;
    if (combat && frame) {
      const fighters = [[player, combat.player, frame.player], [cpu, combat.cpu, frame.cpu]] as const;
      for (const [model, pose, move] of fighters) {
        model.position.set(...pose.position);
        model.rotation.set(pose.pitch, pose.yaw, pose.lean);
        model.setPose(phase === 'respawn' ? 'rock' : move);
        model.setRagdoll(pose.tumble, phase === 'showoff' ? fightTiming.finisher : frame.time);
      }
    } else {
      stageHand(player, -1, left?.id && frame ? frame.player : 'rock', time, 0, (look?.charge[0] ?? 0) * lift);
      stageHand(cpu, 1, right?.id && frame ? frame.cpu : 'rock', time, 1.7, (look?.charge[1] ?? 0) * lift);
    }
    const charge = combat?.charge ?? look?.charge;
    const playerCharge = charge?.[0] ?? 0, cpuCharge = charge?.[1] ?? 0;
    const actionTime = combat ? frame?.time : undefined;
    playerForm.update(frame?.player ?? 'rock', playerCharge, actionTime ?? left?.time ?? 0, player.position, reduced, budget.limited);
    cpuForm.update(frame?.cpu ?? 'rock', cpuCharge, actionTime ?? right?.time ?? 0, cpu.position, reduced, budget.limited);
    if (frame?.phase === 'windup' || frame?.phase === 'finisher') {
      playerForm.root.scale.multiplyScalar(1 + playerCharge * .32);
      cpuForm.root.scale.multiplyScalar(1 + cpuCharge * .32);
    }
    leftWeather.update(left?.id ?? null, left?.time ?? 0, left?.strength ?? 0, reduced, budget.limited);
    rightWeather.update(right?.id ?? null, right?.time ?? 0, right?.strength ?? 0, reduced, budget.limited);
    key.intensity = 2.72 * (1 - darkness * .64);
    ambient.intensity = 1.55 * (1 - darkness * .53);
    impactEffects.update(combat, camera, reduced, budget.limited);
    const winner = frame?.fight?.outcome;
    const winningTime = phase === 'showoff' && frame?.final && winner !== 'draw' ? frame.time : null;
    celebration.update(winningTime, winner === 'cpu' ? 'cpu' : 'player', reduced || budget.limited);
    pixelStage.draw(scene, camera, look, reduced, impact);
  }

  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const aspect = width / height;
    portrait = 1 - MathUtils.smoothstep(aspect, .46, 1.18);
    const arenaWidth = MathUtils.lerp(10.8, 11.8, MathUtils.smoothstep(aspect, .64, 1));
    const verticalSpace = Math.max(9.75, arenaWidth / aspect);
    camera.top = verticalSpace / 2;
    camera.bottom = -camera.top;
    camera.right = camera.top * aspect;
    camera.left = -camera.right;
    targetY = MathUtils.lerp(.48, -.20, portrait);
    const handScale = MathUtils.lerp(.94, 1.01, portrait);
    for (const hand of [player, cpu]) hand.scale.set(Math.sign(hand.scale.x) * handScale, handScale, handScale);
    canvasWidth = width;
    canvasHeight = height;
    pixelStage.resize(width, height, budget.limited);
    render(reducedMotion.matches ? 0 : Math.max(0, lastStep) / 30);
  }

  function renderTimed(time: number, sceneTime: number) {
    if (appliedLimit !== budget.limited) {
      appliedLimit = budget.limited;
      pixelStage.resize(canvasWidth, canvasHeight, appliedLimit);
      key.shadow.map?.dispose();
      key.shadow.map = null;
      key.shadow.mapSize.setScalar(appliedLimit ? 256 : 512);
    }
    const start = performance.now();
    render(sceneTime);
    const interval = lastRenderTime === null ? 0 : time - lastRenderTime;
    lastRenderTime = time;
    budget.observe(interval, performance.now() - start, !cinematic && !rebuild && !cameraReturn);
  }

  function syncMotion() {
    lastRenderTime = null;
    if (reducedMotion.matches) {
      if (rebuild) finishRebuild();
      if (cameraReturn) finishCameraReturn();
      renderer.setAnimationLoop(null);
      render(0);
    } else {
      renderer.setAnimationLoop(time => {
        const step = Math.floor(time * .03);
        if (step === lastStep) return;
        lastStep = step;
        if (rebuild) {
          const progress = (time - rebuild.started) / 1120;
          if (progress >= 1) finishRebuild();
          else floor.rebuild(progress);
        }
        if (cameraReturn) {
          const progress = (time - cameraReturn.started) / cameraReturn.duration;
          if (progress >= 1) finishCameraReturn();
          else previewYaw = cameraReturn.from * (1 - MathUtils.smoothstep(progress, 0, 1));
        }
        renderTimed(time, step / 30);
      });
    }
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  reducedMotion.addEventListener('change', syncMotion);
  resize();
  syncMotion();

  return {
    rotatePreview(yaw: number) {
      previewYaw = (previewYaw + yaw) % (Math.PI * 2);
      if (reducedMotion.matches) render(0);
    },
    get preparingRound() { return rebuild !== null || cameraReturn !== null; },
    alignArenaForDuel(onComplete: () => void) {
      const from = Math.atan2(Math.sin(previewYaw), Math.cos(previewYaw));
      resetArena();
      if (reducedMotion.matches || Math.abs(from) < Math.PI / 180) return false;
      previewYaw = from;
      cameraReturn = {
        from, started: performance.now(),
        duration: MathUtils.lerp(200, 460, Math.abs(from) / Math.PI),
        onComplete,
      };
      return true;
    },
    rebuildArena(onComplete?: () => void) {
      rebuild = { started: performance.now(), onComplete };
      if (reducedMotion.matches) {
        finishRebuild();
        render(0);
      } else {
        floor.rebuild(0);
      }
    },
    setRoundFrame(frame: RoundFrame | null, look?: RoundLook, round = 1) {
      cinematic = frame && look ? { frame, look } : null;
      if (frame) floor.step(frame, round, reducedMotion.matches || budget.limited);
      if (!reducedMotion.matches) return;
      const now = performance.now();
      const step = Math.floor(now * .03);
      if (!frame || step !== lastReducedStep) {
        lastReducedStep = step;
        if (frame) renderTimed(now, 0);
        else { lastRenderTime = null; render(0); }
      }
    },
    resetArena,
    equipPlayerSkin(skin: HandSkin) {
      player.equip(skin);
      if (reducedMotion.matches) render(0);
    },
    setPlayerHand(hand: Handedness) {
      player.scale.x = Math.abs(player.scale.x) * (hand === 'left' ? 1 : -1);
      if (reducedMotion.matches) render(0);
    },
    setCpuHand(hand: Handedness, skin: HandSkin) {
      cpu.scale.x = Math.abs(cpu.scale.x) * (hand === 'right' ? 1 : -1);
      cpu.equip(skin);
      if (reducedMotion.matches) render(0);
    },
    dispose() {
      observer.disconnect();
      reducedMotion.removeEventListener('change', syncMotion);
      renderer.setAnimationLoop(null);
      leftWeather.disposeAtlases();
      rightWeather.disposeAtlases();
      impactEffects.disposeAtlases();
      key.shadow.dispose();
      pixelStage.dispose();
      const resources = new Set<{ dispose(): void }>();
      scene.traverse(object => {
        if (object instanceof Mesh || object instanceof Points || object instanceof LineSegments) {
          resources.add(object.geometry);
          for (const material of [object.material].flat()) resources.add(material);
        }
        if (object instanceof Sprite) resources.add(object.material);
        if (object instanceof InstancedMesh) resources.add(object);
      });
      resources.forEach(resource => resource.dispose());
      renderer.dispose();
    },
  };
}
