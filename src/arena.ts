import {
  BufferAttribute, BufferGeometry, Color, Group, IcosahedronGeometry, InstancedMesh,
  DoubleSide, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, RingGeometry, Vector3,
} from 'three';
import type { RoundFrame } from './round';

const segments = 18;
const fullTurn = Math.PI * 2;
const radii = [.08, 1.45, 3.7, 5.22];

export type ArenaCue =
  | { kind: 'break'; count: number; x: number; collapse: boolean }
  | { kind: 'rise' }
  | { kind: 'seat'; band: number };

function noise(index: number) {
  const value = Math.sin(index * 127.1 + 19.58) * 43758.5453;
  return value - Math.floor(value);
}

function makeChunk(corners: Vector3[], depth: number, top: Color) {
  const center = corners.reduce((sum, point) => sum.add(point), new Vector3()).multiplyScalar(.25);
  const surface = corners.map(point => point.clone().lerp(center, .025));
  const underside = surface.map(point => point.clone().lerp(center, .16).add(new Vector3(0, -depth, 0)));
  const positions: number[] = [];
  const colors: number[] = [];

  function face(a: Vector3, b: Vector3, c: Vector3, color: Color) {
    positions.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b);
  }

  const [a, b, c, d] = surface;
  face(a, d, b, top);
  face(d, c, b, top.clone().multiplyScalar(.84));
  face(underside[0], underside[1], underside[3], top.clone().multiplyScalar(.35));
  face(underside[3], underside[1], underside[2], top.clone().multiplyScalar(.35));

  for (let i = 0; i < surface.length; i++) {
    const next = (i + 1) % surface.length;
    const shade = top.clone().multiplyScalar(.40 + i * .075);
    face(surface[i], surface[next], underside[next], shade);
    face(surface[i], underside[next], underside[i], shade.clone().multiplyScalar(.80));
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  geometry.computeVertexNormals();
  return geometry;
}

function makeFissure(corners: Vector3[], center: Vector3, index: number) {
  const edges = corners.map(corner => corner.clone().lerp(center, .21).sub(center));
  const origin = new Vector3().lerpVectors(edges[1], edges[3], .49).multiplyScalar(.30);
  const lines: number[] = [];
  function segment(a: Vector3, b: Vector3, halfWidth: number) {
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const dx = (b.z - a.z) / length * halfWidth;
    const dz = -(b.x - a.x) / length * halfWidth;
    const y = .092;
    lines.push(a.x - dx, y, a.z - dz, a.x + dx, y, a.z + dz, b.x + dx, y, b.z + dz,
      a.x - dx, y, a.z - dz, b.x + dx, y, b.z + dz, b.x - dx, y, b.z - dz);
  }
  for (let branch = 0; branch < 3; branch++) {
    const edge = edges[(index + branch) % 4];
    const corner = edges[(index + branch + 1) % 4];
    const end = edge.clone().lerp(corner, .18 + noise(index + branch) * .33);
    let previous = origin;
    for (let i = 1; i <= 4; i++) {
      const point = origin.clone().lerp(end, i / 4);
      if (i < 4) point.lerp(corner, .11 * noise(index * 13 + i + branch * 7));
      segment(previous, point, .052 * (1 - i * .15));
      previous = point;
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(lines), 3));
  return geometry;
}

export function shatterLimit(round: number) { return Math.min(10, 2 + Math.max(1, round)); }

export function createArena(onCue?: (cue: ArenaCue) => void) {
  const arena = new Group();
  const stone = new MeshStandardMaterial({ vertexColors: true, roughness: .96, flatShading: true });
  const fissureMaterial = new MeshBasicMaterial({ color: 0x1c1225, side: DoubleSide, depthWrite: false });
  const tiles: { mesh: Mesh; fissure: Mesh; center: Vector3; band: number; stress: number; shatterAt: number | null }[] = [];
  const markings: { mesh: Mesh; tile: number }[] = [];
  const rings = radii.map((radius, band) => Array.from({ length: segments }, (_, wedge) => {
    const variation = noise(wedge * 3 + band * 97);
    const theta = (wedge + .27 * (variation - .5)) / segments * fullTurn;
    const distance = radius + (band ? (variation - .5) * .45 : 0);
    return new Vector3(Math.cos(theta) * distance, (variation - .5) * .14, Math.sin(theta) * distance);
  }));

  for (let band = 0; band < rings.length - 1; band++) {
    for (let wedge = 0; wedge < segments; wedge++) {
      const next = (wedge + 1) % segments;
      const corners = [rings[band][wedge], rings[band + 1][wedge], rings[band + 1][next], rings[band][next]];
      const variation = noise(band * 135 + wedge);
      const top = new Color().setHSL(.66 + (variation - .5) * .09, .135, .096 + variation * .060 + (band === 2 ? .023 : 0));
      const depth = .48 + variation * .53 + (band === 2 ? .36 : 0);
      const chunk = new Mesh(makeChunk(corners, depth, top), stone);
      const center = corners.reduce((value, point) => value.add(point), new Vector3()).multiplyScalar(.25).setY(0);
      chunk.geometry.translate(-center.x, 0, -center.z);
      chunk.position.copy(center);
      const fissure = new Mesh(makeFissure(corners, center, band * segments + wedge), fissureMaterial);
      fissure.visible = false;
      chunk.add(fissure);
      chunk.receiveShadow = true;
      arena.add(chunk);
      tiles.push({ mesh: chunk, fissure, center, band, stress: 0, shatterAt: null });
    }
  }

  const blue = new MeshBasicMaterial({ color: 0x56a6e4, transparent: true, opacity: .62, depthWrite: false });
  const ember = new MeshBasicMaterial({ color: 0xe99862, transparent: true, opacity: .62, depthWrite: false });
  for (const [start, material] of [[Math.PI / 2, blue], [-Math.PI / 2, ember]] as const) {
    for (let i = 0; i < 6; i++) {
      const ring = new Mesh(new RingGeometry(4.68, 4.77, 5, 1, start + .045 + i * Math.PI / 6, Math.PI / 6 - .09), material);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = .086;
      arena.add(ring);
      const middle = start + (i + .5) * Math.PI / 6;
      const wedge = Math.floor(((-middle % fullTurn + fullTurn) % fullTurn) / fullTurn * segments);
      markings.push({ mesh: ring, tile: (radii.length - 2) * segments + wedge });
    }
  }

  const debris = new InstancedMesh(new IcosahedronGeometry(.50, 0), new MeshStandardMaterial({
    color: 0x494258, flatShading: true, roughness: 1,
  }), 37);
  const shard = new Object3D();
  for (let i = 0; i < debris.count; i++) {
    const angle = noise(i * 13) * fullTurn;
    const radius = 1.7 + noise(i * 13 + 1) * 5.9;
    const size = .15 + Math.pow(noise(i * 13 + 3), 2) * .95;
    shard.position.set(Math.cos(angle) * radius, -.65 - noise(i * 13 + 2) * 3.6, Math.sin(angle) * radius);
    shard.rotation.set(angle, radius, size);
    shard.scale.set(size, size * 1.65, size);
    shard.updateMatrix();
    debris.setMatrixAt(i, shard.matrix);
  }
  arena.add(debris);

  const chips = new InstancedMesh(new IcosahedronGeometry(1, 0), new MeshStandardMaterial({ color: 0x685369, flatShading: true, roughness: .94 }), tiles.length * 3);
  chips.frustumCulled = false;
  chips.count = 0;
  arena.add(chips);
  let priorRound = 0;
  let offset = 0;
  let elapsed = 0;
  let spent = 0;
  let collapseAt: number | null = null;
  let rebuildProgress = 0;
  const applied = new Set<string>();

  function impact(id: string, x: number, z: number, force: number, time: number, round: number) {
    if (applied.has(id)) return;
    applied.add(id);
    const nearby = tiles.filter(tile => tile.shatterAt === null)
      .map(tile => ({ tile, distance: Math.hypot(tile.center.x - x, tile.center.z - z) }))
      .sort((a, b) => a.distance - b.distance);
    for (const { tile, distance } of nearby.slice(0, force > 1 ? 5 : 2)) {
      if (distance > 2.7) continue;
      tile.fissure.visible = true;
      tile.stress += force / (1 + distance * .85);
    }
    const limit = shatterLimit(round);
    if (spent >= limit || (force < 1 && round < 2)) return;
    const vulnerable = nearby.filter(({ tile, distance }) => tile.band > 0 && distance < 3.7 && (force > 1 || tile.stress >= 1.6));
    const count = Math.min(limit - spent, force > 1.6 ? Math.min(3, round + 1) : 1);
    for (const [i, { tile }] of vulnerable.slice(0, count).entries()) {
      tile.shatterAt = time + i * .067;
      tile.fissure.visible = true;
      spent++;
    }
  }

  function moveTile(tile: typeof tiles[number], index: number, age: number) {
    const outward = .29 + noise(index * 31) * .46;
    const spin = (noise(index * 7) - .5) * 2.3;
    tile.mesh.position.set(tile.center.x * (1 + age * outward * .55), age * (1.27 + outward) - age * age * 6.4, tile.center.z * (1 + age * outward * .55));
    tile.mesh.rotation.set(age * spin, age * outward, -age * (1.1 + spin));
  }

  function animate(time: number, before: number, reduced: boolean) {
    let visibleChips = 0;
    let broken = 0;
    let center = 0;
    for (const [index, tile] of tiles.entries()) {
      if (tile.shatterAt === null || time < tile.shatterAt) continue;
      if (before < tile.shatterAt) {
        broken++;
        center += tile.center.x;
      }
      const age = time - tile.shatterAt;
      tile.mesh.visible = age < 1.22;
      if (!tile.mesh.visible) continue;
      moveTile(tile, index, age);
      if (age > .70) continue;
      for (let i = 0; i < (reduced ? 1 : 3); i++) {
        const angle = index * 1.8 + i * 2.399;
        const range = age * (.38 + i * .63);
        shard.position.set(tile.center.x + Math.cos(angle) * range, .06 + age * (2.8 + i * .56) - age * age * 7, tile.center.z + Math.sin(angle) * range);
        shard.rotation.set(angle + age * 7, age * 4, angle);
        shard.scale.setScalar((.095 + i * .035) * (1 - age * .73));
        shard.updateMatrix();
        chips.setMatrixAt(visibleChips++, shard.matrix);
      }
    }
    chips.count = visibleChips;
    chips.instanceMatrix.needsUpdate = true;
    for (const { mesh, tile } of markings) mesh.visible = tiles[tile].shatterAt === null || time < tiles[tile].shatterAt! + .11;
    const fade = collapseAt === null ? 1 : Math.max(0, 1 - (time - collapseAt) * 1.82);
    blue.opacity = ember.opacity = fade * .62;
    if (broken) onCue?.({ kind: 'break', count: broken, x: center / broken, collapse: collapseAt !== null });
  }

  return {
    root: arena,
    rebuild(progress: number) {
      if (rebuildProgress < .055 && progress >= .055) onCue?.({ kind: 'rise' });
      for (let band = 0; band < radii.length - 1; band++) {
        const seatAt = .68 + band * .13;
        if (rebuildProgress < seatAt && progress >= seatAt) onCue?.({ kind: 'seat', band });
      }
      rebuildProgress = progress;
      chips.count = 0;
      for (const [index, tile] of tiles.entries()) {
        const delay = tile.band * .13 + noise(index * 57) * .105;
        const left = 1 - MathUtils.smoothstep(progress, delay, delay + .63);
        tile.mesh.visible = left < 1;
        tile.fissure.visible = false;
        moveTile(tile, index, 1.22 * left);
        tile.mesh.position.y -= 5 * left ** 2;
      }
      for (const { mesh } of markings) mesh.visible = progress > .82;
      blue.opacity = ember.opacity = .62 * MathUtils.smoothstep(progress, .82, 1);
    },
    step(frame: RoundFrame, round: number, reduced: boolean) {
      const before = offset + elapsed;
      if (round !== priorRound) {
        priorRound = round;
        offset += elapsed;
        elapsed = 0;
        spent = 0;
        applied.clear();
      }
      elapsed = frame.elapsed;
      const time = offset + elapsed;
      const rattle = frame.phase === 'launch' && frame.time >= .09;
      if (rattle) impact('launch', 0, 0, 1.17, time, round);
      if (frame.phase === 'brawl' && frame.fight) {
        for (const [i, clash] of frame.fight.clashes.entries()) {
          if (clash.at > frame.time) break;
          impact(`hit-${i}`, clash.center[0], clash.center[2], .72, time, round);
        }
      }
      if (frame.phase === 'finisher' && frame.time >= .29) impact('finisher', 0, .09, 1.85, time, round);
      if (frame.final && frame.phase === 'showoff' && collapseAt === null) {
        collapseAt = time;
        tiles.forEach((tile, index) => {
          if (tile.shatterAt !== null) return;
          tile.fissure.visible = true;
          tile.shatterAt = time + .11 + Math.hypot(tile.center.x, tile.center.z) * .094 + noise(index * 57) * .44;
        });
      }
      animate(time, before, reduced);
    },
    reset() {
      priorRound = offset = elapsed = spent = 0;
      collapseAt = null;
      rebuildProgress = 0;
      applied.clear();
      chips.count = 0;
      blue.opacity = ember.opacity = .62;
      for (const tile of tiles) {
        tile.stress = 0;
        tile.shatterAt = null;
        tile.mesh.position.copy(tile.center);
        tile.mesh.rotation.set(0, 0, 0);
        tile.mesh.visible = true;
        tile.fissure.visible = false;
      }
      for (const { mesh } of markings) mesh.visible = true;
    },
  };
}
