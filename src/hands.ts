import {
  ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Shape,
} from 'three';
import type { Move } from './game';
import { makeCrystal } from './hand-models/crystal';
import { makeSpirit } from './hand-models/spirit';
import { makeTitan } from './hand-models/titan';
import { makeVoxel } from './hand-models/voxel';
import type { HandSkin } from './progress';

export type Handedness = 'left' | 'right';

function plateGeometry() {
  const shape = new Shape();
  shape.moveTo(-.32, -.50);
  shape.lineTo(.28, -.50);
  shape.lineTo(.45, -.29);
  shape.lineTo(.44, .33);
  shape.lineTo(.22, .48);
  shape.lineTo(-.30, .46);
  shape.lineTo(-.48, .20);
  shape.lineTo(-.46, -.29);
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, {
    depth: .68, bevelEnabled: true, bevelThickness: .13, bevelSize: .10,
    bevelSegments: 1, steps: 1, curveSegments: 1,
  });
  geometry.translate(0, 0, -.34);
  return geometry;
}

export function createHand(handedness: Handedness, color: number) {
  const root = new Group();
  const rig = new Group();
  root.add(rig);

  const plate = plateGeometry();
  const stone = new MeshStandardMaterial({ color, flatShading: true, roughness: .83 });
  const edge = new MeshStandardMaterial({ color, flatShading: true, roughness: .74, emissive: color, emissiveIntensity: .16 });
  const graphite = new MeshStandardMaterial({ color: 0x30364b, flatShading: true, roughness: .93 });
  const seam = new MeshBasicMaterial({ color });

  function segment(parent: Group, material: typeof stone | typeof seam, x: number, y: number, z: number, width: number, height: number, depth: number) {
    const mesh = new Mesh(plate, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    parent.add(mesh);
    return mesh;
  }

  segment(rig, graphite, 0, -.63, -.12, 1.06, .65, 1.08).rotation.z = -.09;
  segment(rig, seam, 0, -.53, -.12, 1.10, .055, 1.11).rotation.z = -.09;
  segment(rig, stone, -.02, -.04, -.18, 1.42, 1.16, 1.08).rotation.z = .08;
  segment(rig, graphite, -.05, -.16, .30, 1.07, .59, .46).rotation.z = .06;

  const fingerSizes = [
    { x: -.48, y: .22, length: .69, spread: .12 },
    { x: -.19, y: .35, length: .83, spread: .02 },
    { x: .09, y: .38, length: .87, spread: -.025 },
    { x: .37, y: .32, length: .77, spread: -.09 },
  ];

  const fingers = fingerSizes.map(({ x, y, length, spread }) => {
    const finger = new Group();
    finger.position.set(x, y, .025);
    finger.rotation.z = spread;
    rig.add(finger);
    const knuckle = segment(finger, edge, 0, .09, .11, .29, length * .72, .93);
    const fingertip = segment(finger, stone, 0, -.055, .49, .275, length * .60, .48);
    return { finger, knuckle, fingertip, length, spread };
  });

  const thumb = new Group();
  thumb.position.set(.51, -.22, .37);
  rig.add(thumb);
  segment(thumb, edge, .02, .10, .01, .39, .66, .60).rotation.x = -.26;
  const thumbTip = segment(thumb, stone, -.085, .32, .19, .34, .47, .45);

  rig.scale.x = handedness === 'left' ? 1 : -1;
  let previousPose: Move | undefined;

  function setPose(move: Move) {
    if (previousPose === move) return;
    previousPose = move;
    for (const [i, { finger, knuckle, fingertip, length, spread }] of fingers.entries()) {
      const closed = move === 'rock' || (move === 'scissors' && i < 2);
      finger.rotation.x = 0;
      finger.rotation.z = !closed && move === 'scissors' ? (i === 2 ? .26 : -.32) : spread;
      knuckle.position.set(0, closed ? .09 : length * .25, closed ? .11 : .015);
      knuckle.rotation.x = closed ? -.66 : 0;
      knuckle.scale.z = closed ? .93 : .45;
      fingertip.position.set(0, closed ? -.055 : length * .73, closed ? .49 : .015);
      fingertip.rotation.x = closed ? .19 : .04;
    }
    const openThumb = move === 'paper';
    thumb.rotation.x = 0;
    thumb.rotation.z = openThumb ? -1.03 : -.58;
    thumbTip.rotation.z = openThumb ? .16 : .98;
    thumbTip.position.set(openThumb ? .025 : -.085, .32, openThumb ? .08 : .19);
  }

  function setRagdoll(amount: number, time: number) {
    if (amount <= 0) return;
    previousPose = undefined;
    for (const [i, { finger, fingertip }] of fingers.entries()) {
      finger.rotation.x = Math.sin(time * (13 + i * 1.4) + i * 1.6) * amount * .46;
      fingertip.rotation.x += Math.cos(time * 15.5 + i * 1.2) * amount * .37;
      finger.rotation.x *= 1 - Math.min(time * .15, .3);
    }
    thumb.rotation.x = Math.sin(time * 11) * amount * .59;
  }

  setPose('rock');
  return Object.assign(root, { setPose, setRagdoll });
}

const buildHand = { stone: createHand, crystal: makeCrystal, spirit: makeSpirit, titan: makeTitan, voxel: makeVoxel };

export function createFighterRig(handedness: Handedness, color: number) {
  const root = new Group();
  const models = new Map<HandSkin, ReturnType<typeof createHand>>();
  let active = createHand(handedness, color);
  models.set('stone', active);
  root.add(active);
  return Object.assign(root, {
    equip(skin: HandSkin) {
      active.visible = false;
      let next = models.get(skin);
      if (!next) {
        next = buildHand[skin](handedness, color);
        next.traverse(part => { if (part instanceof Mesh) part.castShadow = true; });
        models.set(skin, next);
        root.add(next);
      }
      active = next;
      active.visible = true;
    },
    setPose(move: Move) { active.setPose(move); },
    setRagdoll(amount: number, time: number) { active.setRagdoll(amount, time); },
  });
}
