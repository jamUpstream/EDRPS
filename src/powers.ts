import {
  AdditiveBlending, Color, DoubleSide, Group, IcosahedronGeometry, InstancedMesh, Mesh,
  MeshBasicMaterial, Object3D, RingGeometry, Vector3, type Camera,
} from 'three';
import type { Burst, FightFrame } from './fight';
import { createAtlasSprite } from './vfx/atlas';

const yAxis = new Vector3(0, 1, 0);
const heat = new Color(0xff9c54);
const ice = new Color(0x6bbeff);
const white = new Color(0xffe9ce);

function glow() {
  return new MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, toneMapped: false, side: DoubleSide, blending: AdditiveBlending });
}

function createImpact() {
  const root = new Group();
  const ballMaterial = glow(), ringMaterial = glow(), floorMaterial = glow(), slashMaterial = glow();
  const sphereGeometry = new IcosahedronGeometry(1, 1);
  const debrisGeometry = new IcosahedronGeometry(1, 0);
  const ringGeometry = new RingGeometry(.91, 1, 36);
  const arcGeometry = new RingGeometry(.72, 1, 26, 1, .18, 2.05);
  const ball = new Mesh(sphereGeometry, ballMaterial);
  const front = new Mesh(ringGeometry, ringMaterial);
  const trailing = new Mesh(ringGeometry, ringMaterial);
  const floor = new Mesh(ringGeometry, floorMaterial);
  const slash = new Group();
  const arcA = new Mesh(arcGeometry, slashMaterial), arcB = new Mesh(arcGeometry, slashMaterial);
  slash.add(arcA, arcB);
  floor.rotation.x = -Math.PI / 2;
  root.add(ball, front, trailing, floor, slash);

  const glints = glow();
  const grit = new MeshBasicMaterial({ color: 0x958495, transparent: true, depthWrite: false, toneMapped: false });
  const particles = new InstancedMesh(debrisGeometry, glints, 58);
  const debris = new InstancedMesh(debrisGeometry, grit, 18);
  particles.frustumCulled = debris.frustumCulled = false;
  root.add(particles, debris);
  const piece = new Object3D();
  const direction = new Vector3();
  root.visible = false;

  return {
    root,
    update(burst: Burst | undefined, camera: Camera, reduced: boolean, limited: boolean) {
      root.visible = burst !== undefined;
      if (!burst) return;
      const { center, age, kind, move } = burst;
      const large = kind !== 'clash';
      const strength = large ? 1.62 : 1;
      const fade = Math.max(0, 1 - age / (large ? .92 : .46));
      const spread = 1 - Math.exp(-age * (large ? 7 : 10));
      const color = burst.color === 'player' ? ice : burst.color === 'cpu' ? heat : white;
      root.position.set(...center);
      ballMaterial.color.copy(white).lerp(color, .35);
      ballMaterial.opacity = (reduced ? .37 : .69) * Math.exp(-age * 9.1);
      ball.scale.setScalar(strength * (.23 + spread * 1.11));
      front.quaternion.copy(camera.quaternion);
      trailing.quaternion.copy(camera.quaternion);
      trailing.rotateY(.23);
      front.scale.setScalar(strength * (.38 + spread * 1.69));
      trailing.scale.setScalar(strength * (.26 + spread * 1.26));
      trailing.position.set(.07, .05, -.14);
      ringMaterial.color.copy(white).lerp(color, .28);
      ringMaterial.opacity = fade * (reduced ? .57 : .82);
      floor.position.y = .093 - center[1];
      floor.scale.setScalar(strength * (.51 + spread * 2.23));
      floorMaterial.color.copy(color);
      floorMaterial.opacity = fade * .63;

      slash.visible = kind === 'finish';
      if (slash.visible) {
        slash.quaternion.copy(camera.quaternion);
        slash.scale.setScalar(.45 + spread * 2.36);
        arcA.rotation.z = move === 'paper' ? .81 : -.70;
        arcB.rotation.z = move === 'scissors' ? 1.16 : 2.62;
        arcB.scale.setScalar(move === 'scissors' ? .94 : .78);
        arcB.visible = move !== 'paper';
        slashMaterial.color.copy(white).lerp(color, .29);
        slashMaterial.opacity = fade * fade * .83;
      }

      glints.color.copy(color).lerp(white, .37);
      glints.opacity = fade * (reduced ? .67 : .92);
      grit.opacity = fade * .78;
      particles.count = reduced || limited ? 21 : large ? 58 : 38;
      debris.count = reduced || limited ? 6 : large ? 18 : 12;

      for (let i = 0; i < particles.count + debris.count; i++) {
        const isDebris = i >= particles.count;
        const angle = i * 2.399963 + center[0];
        const vertical = Math.sin(i * 1.693) * .71;
        const speed = (2.2 + (i * 17 % 9) * .37) * strength;
        const bolt = !isDebris && i % 4 === 0;
        direction.set(Math.cos(angle), vertical, Math.sin(angle)).normalize();
        piece.position.copy(direction).multiplyScalar(.17 + age * speed);
        piece.position.y = Math.max(.06 - center[1], piece.position.y + (isDebris ? age * 2.15 - age * age * 5 : 0));
        piece.quaternion.setFromUnitVectors(yAxis, direction);
        if (isDebris) piece.rotateX(age * (4 + i % 5));
        const size = (isDebris ? .067 : .023) * (1 + (i % 5) * .27) * (.45 + fade * .55);
        piece.scale.set(size, bolt ? size * (4.4 + fade * 7) : size * (isDebris ? 1.35 : 2.2), size);
        piece.updateMatrix();
        if (isDebris) debris.setMatrixAt(i - particles.count, piece.matrix);
        else particles.setMatrixAt(i, piece.matrix);
      }
      particles.instanceMatrix.needsUpdate = debris.instanceMatrix.needsUpdate = true;
    },
  };
}

export function createFightEffects() {
  const root = new Group();
  const impacts = [createImpact(), createImpact(), createImpact()];
  const blast = createAtlasSprite('fire-explosion');
  const wave = createAtlasSprite('shockwave');
  const slash = createAtlasSprite('spatial-sweep');
  const atlases = [blast, wave, slash];
  const trailGeometry = new IcosahedronGeometry(1, 0);
  const trails = [ice, heat].map(color => {
    const material = glow();
    material.color.copy(color).lerp(white, .30);
    const mesh = new InstancedMesh(trailGeometry, material, 12);
    mesh.frustumCulled = false;
    return mesh;
  });
  const piece = new Object3D();
  const forward = new Vector3();
  root.add(...impacts.map(impact => impact.root), ...atlases.map(atlas => atlas.sprite), ...trails);
  root.visible = false;

  return {
    root,
    update(frame: FightFrame | null, camera: Camera, reduced: boolean, limited: boolean) {
      root.visible = frame !== null;
      if (!frame) return;
      for (const [i, impact] of impacts.entries()) impact.update(frame.bursts[i], camera, reduced, limited);
      for (const atlas of atlases) atlas.sprite.visible = false;
      const active = frame.bursts.at(-1);
      if (active) {
        const { age, kind, center, move } = active;
        const large = kind !== 'clash';
        const strokeSize = large ? 7.8 : 5.8;
        wave.sprite.position.set(center[0], center[1] + .18, center[2]);
        wave.sprite.scale.set(strokeSize, strokeSize / 1.6, 1);
        wave.update(age * 2.0 + .06, Math.max(0, .92 - age * 1.19));
        if (large) {
          blast.sprite.position.set(center[0], center[1] + .23, center[2]);
          blast.sprite.scale.set(8.8, 8.8 / 1.6, 1);
          blast.update(age * 1.65 + .065, Math.max(0, .89 - age * .96));
        }
        if (kind === 'finish') {
          slash.sprite.position.set(center[0], center[1] + .26, center[2] + .22);
          slash.sprite.scale.set(7.5, 7.5 / 1.6, 1);
          slash.sprite.material.rotation = move === 'paper' ? .48 : -.28;
          slash.update(age * 1.34 + .55, Math.max(0, .94 - age * 1.2));
        }
      }

      const fighters = [frame.player, frame.cpu];
      for (const [i, trail] of trails.entries()) {
        const { position, dash, yaw } = fighters[i];
        trail.visible = dash > .18;
        if (!trail.visible) continue;
        trail.count = reduced || limited ? 5 : 12;
        trail.material.opacity = dash * (reduced ? .39 : .73);
        forward.set(Math.sin(yaw), .13, Math.cos(yaw)).normalize();
        for (let j = 0; j < trail.count; j++) {
          piece.position.set(...position).addScaledVector(forward, -(.36 + j * .14) * dash);
          piece.position.y += Math.sin(j * 2.71) * .53;
          piece.position.x += Math.cos(j * 2.03) * .36;
          piece.quaternion.setFromUnitVectors(yAxis, forward);
          piece.scale.set(.022 + j % 3 * .011, (.29 + j % 5 * .17) * dash, .029);
          piece.updateMatrix();
          trail.setMatrixAt(j, piece.matrix);
        }
        trail.instanceMatrix.needsUpdate = true;
      }
    },
    disposeAtlases() { atlases.forEach(atlas => atlas.dispose()); },
  };
}
