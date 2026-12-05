import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DodecahedronGeometry,
  ExtrudeGeometry, Group, Material, Mesh, MeshBasicMaterial, MeshStandardMaterial, OctahedronGeometry,
  Shape, TorusGeometry,
} from 'three';
import type { Move } from '../game';

export type Side = 'left' | 'right';

function bevel() {
  const outline = new Shape();
  outline.moveTo(-.35, -.48);
  outline.lineTo(.30, -.48);
  outline.lineTo(.43, -.31);
  outline.lineTo(.45, .30);
  outline.lineTo(.24, .45);
  outline.lineTo(-.27, .46);
  outline.lineTo(-.46, .30);
  outline.lineTo(-.48, -.30);
  outline.closePath();
  const geometry = new ExtrudeGeometry(outline, { depth: .68, bevelSize: .08, bevelThickness: .13, bevelSegments: 1, curveSegments: 1 });
  geometry.translate(0, 0, -.34);
  return geometry;
}

const geometry = {
  bevel, box: () => new BoxGeometry(), stone: () => new DodecahedronGeometry(.67, 0),
  cut: () => new CylinderGeometry(.34, .55, 1, 5), crystal: () => new OctahedronGeometry(.73),
  rim: () => new TorusGeometry(.41, .05, 4, 8), bolt: () => new CylinderGeometry(.42, .46, 1, 6),
};

type ShapeName = keyof typeof geometry;
type Paint = 'body' | 'edge' | 'dark' | 'light';
type Part = (
  parent: Group, shape: ShapeName, paint: Paint,
  x: number, y: number, z: number, width: number, height: number, depth: number,
) => Mesh;

export type Style = {
  palm: readonly [ShapeName, number, number, number];
  fingers: readonly [ShapeName, ShapeName, number, number, number];
  paint: readonly [number, number, number, number];
  metalness?: number;
  roughness: number;
  floating?: boolean;
  trim: (parent: Group, add: Part) => void;
};

const pearl = new Color(0xe4efff);
const charcoal = new Color(0x1c2235);

export function articulate(style: Style, side: Side, color: number) {
  const root = new Group();
  root.scale.x = side === 'left' ? 1 : -1;
  const accent = new Color(color);
  const paint = (whiten: number) => whiten < 0
    ? accent.clone().lerp(charcoal, -whiten)
    : accent.clone().lerp(pearl, whiten);
  const solid = (mix: number, emit = 0) => new MeshStandardMaterial({
    color: paint(mix), roughness: style.roughness, metalness: style.metalness ?? 0,
    flatShading: true, emissive: paint(mix), emissiveIntensity: emit,
  });
  const materials: Record<Paint, Material> = {
    body: solid(style.paint[0]), edge: solid(style.paint[1], .09),
    dark: solid(style.paint[2]), light: new MeshBasicMaterial({ color: paint(style.paint[3]) }),
  };
  const shapes = new Map<ShapeName, BufferGeometry>();

  const add: Part = (parent, shape, material, x, y, z, width, height, depth) => {
    let buffer = shapes.get(shape);
    if (!buffer) {
      buffer = geometry[shape]();
      shapes.set(shape, buffer);
    }
    const mesh = new Mesh(buffer, materials[material]);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    parent.add(mesh);
    return mesh;
  };

  const [palm, width, height, depth] = style.palm;
  add(root, palm, 'body', 0, -.09, -.075, width, height, depth);
  style.trim(root, add);

  const [upper, lower, thickness, reach, segmentDepth] = style.fingers;
  const knuckles = [
    { x: -.405, y: .25, length: .49, fan: .18 },
    { x: -.145, y: .36, length: .62, fan: .08 },
    { x: .125, y: .40, length: .71, fan: -.02 },
    { x: .385, y: .33, length: .63, fan: -.09 },
  ];

  const fingers = knuckles.map(({ x, y, length, fan }) => {
    const finger = new Group();
    const tip = new Group();
    finger.position.set(x, y + (style.floating ? .08 : 0), .04);
    const span = length * reach;
    tip.position.y = span * .55;
    root.add(finger);
    finger.add(tip);
    const gap = style.floating ? .23 : .06;
    add(finger, upper, 'edge', 0, span * .27, 0, thickness, span * (.63 - gap), segmentDepth);
    add(tip, lower, 'body', 0, span * .21, 0, thickness * .91, span * (.60 - gap), segmentDepth * .88);
    if (style.floating) {
      add(tip, 'crystal', 'light', 0, 0, 0, .115, .115, .115);
    } else if (lower !== 'crystal') {
      add(tip, lower, 'edge', 0, span * .33, -.085, thickness * .68, span * .18, .085);
    }
    return { finger, tip, fan };
  });

  const thumb = new Group();
  thumb.position.set(width * .41, -.22, .11);
  root.add(thumb);
  add(thumb, upper, 'body', 0, .13, 0, thickness * 1.28, .39, segmentDepth * 1.22);
  const thumbTip = add(thumb, lower, 'edge', 0, .32, .073, thickness * 1.14, .29, segmentDepth);
  let previousPose: Move | undefined;

  function setPose(pose: Move) {
    if (previousPose === pose) return;
    previousPose = pose;
    for (const [index, { finger, tip, fan }] of fingers.entries()) {
      const closed = pose === 'rock' || (pose === 'scissors' && index < 2);
      finger.rotation.set(closed ? 1.29 : .055, 0,
        closed ? fan * .22 : pose === 'scissors' ? (index === 2 ? .25 : -.28) : fan);
      tip.rotation.x = closed ? 1.49 : .03;
    }
    const open = pose === 'paper';
    thumb.rotation.set(open ? .26 : .69, -.19, open ? -.96 : -.44);
    thumbTip.position.x = open ? .04 : -.13;
    thumbTip.rotation.z = open ? .12 : .96;
  }

  function setRagdoll(amount: number, time: number) {
    if (amount <= 0) return;
    previousPose = undefined;
    for (const [i, { finger, tip }] of fingers.entries()) {
      finger.rotation.x += Math.sin(time * (12 + i) + i * 2) * amount * .49;
      tip.rotation.x += Math.cos(time * 14 + i) * amount * .34;
    }
    thumb.rotation.x += Math.sin(time * 11) * amount * .44;
  }

  setPose('rock');
  return Object.assign(root, { setPose, setRagdoll });
}
