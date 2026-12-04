import {
  AdditiveBlending, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group,
  IcosahedronGeometry, InstancedMesh, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Object3D, PointLight, RingGeometry, TorusGeometry,
} from 'three';
import { events, type EventId } from './events';
import { createAtlasSprite, type AtlasId } from './vfx/atlas';

const tau = Math.PI * 2;
const pieceLimit = 72;
const atlasEvents: Partial<Record<EventId, { id: AtlasId; width: number; y: number; z: number; lead: number }>> = {
  meteor: { id: 'fire-explosion', width: 4.9, y: .73, z: .18, lead: .05 },
  thunder: { id: 'thunder-strike', width: 5.8, y: 2.45, z: .16, lead: .12 },
  tornado: { id: 'wind-vortex', width: 6.0, y: 1.55, z: .16, lead: .44 },
  blizzard: { id: 'ice-shatter', width: 5.0, y: 1.12, z: .22, lead: .55 },
  volcano: { id: 'magma-fissure', width: 5.0, y: .39, z: .45, lead: .2 },
};

const amounts: Record<EventId, number> = {
  meteor: 24, thunder: 62, eclipse: 52, tornado: 66, blizzard: 72, earthquake: 32, volcano: 64,
};

const lightGain: Record<EventId, number> = {
  meteor: 56, thunder: 52, eclipse: 36, tornado: 22, blizzard: 25, earthquake: 27, volcano: 59,
};

function seed(index: number) {
  const value = Math.sin(index * 127.1 + 43.25) * 43758.5453;
  return value - Math.floor(value);
}

const seeds = Array.from({ length: pieceLimit }, (_, i) => [seed(i * 17), seed(i * 17 + 1), seed(i * 17 + 2), seed(i * 17 + 3)]);

function makeLandmark(event: EventId) {
  const group = new Group();
  const color = events[event].color;
  const light = new MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide });
  const stone = new MeshStandardMaterial({
    color: new Color(color).lerp(new Color(0x1b2031), .61), flatShading: true, roughness: .91,
    transparent: true, depthWrite: false, emissive: color, emissiveIntensity: .13,
  });
  const details: Mesh[] = [];

  function add(mesh: Mesh, x: number, y: number, z: number) {
    mesh.position.set(x, y, z);
    group.add(mesh);
    details.push(mesh);
    return mesh;
  }

  if (event === 'eclipse') {
    const shadow = new MeshBasicMaterial({ color: 0x181125, transparent: true, depthWrite: false, side: DoubleSide });
    const disk = add(new Mesh(new CircleGeometry(.92, 32), shadow), 0, 3.45, -.1);
    for (const [i, radius] of [1.02, 1.15, 1.39].entries()) {
      const ring = add(new Mesh(new TorusGeometry(radius, .043 - i * .009, 4, 44), light), 0, 3.45, .03 + i * .035);
      ring.rotation.set(i * .26, i * .26, 0);
    }
    return { group, update(time: number, strength: number) {
      shadow.opacity = strength * .94;
      light.opacity = strength * .9;
      disk.scale.setScalar(.98 + .05 * Math.sin(time * 1.6));
      for (let i = 1; i < details.length; i++) details[i].rotation.z = time * (.25 + i * .05);
    } };
  }

  if (event === 'thunder') {
    const cloud = new IcosahedronGeometry(1, 0);
    for (let i = 0; i < 5; i++) {
      const puff = add(new Mesh(cloud, stone), (i - 2) * .41, 4.3 + seed(i) * .46, -.23 + seed(i + 21) * .5);
      puff.scale.set(.82, .26 + seed(i + 4) * .24, .49);
    }
  } else if (event === 'tornado') {
    for (let i = 0; i < 5; i++) {
      const ring = add(new Mesh(new TorusGeometry(.43 + i * .21, .024, 4, 28, tau * .69), light), 0, .6 + i * .59, 0);
      ring.rotation.x = -Math.PI / 2 + i * .07;
    }
  } else if (event === 'blizzard') {
    const crystal = new ConeGeometry(.22, 1, 5, 1);
    for (let i = 0; i < 9; i++) {
      const angle = i * 2.4;
      const height = .42 + seed(i + 20) * .82;
      const ice = add(new Mesh(crystal, stone), Math.cos(angle) * (.92 + seed(i) * .75), height * .45, Math.sin(angle) * .92);
      ice.scale.y = height;
      ice.rotation.z = Math.cos(angle) * .28;
    }
  } else if (event === 'volcano') {
    const cone = add(new Mesh(new CylinderGeometry(.37, 1.09, 1.08, 8), stone), .05, .54, -.13);
    cone.rotation.y = .24;
    const mouth = add(new Mesh(new RingGeometry(.24, .42, 12), light), .05, 1.09, -.13);
    mouth.rotation.x = -Math.PI / 2;
  } else {
    for (let i = 0; i < 2; i++) {
      const ring = add(new Mesh(new RingGeometry(.91, 1, 24), light), 0, .075 + i * .015, 0);
      ring.rotation.x = -Math.PI / 2;
    }
    if (event === 'earthquake') {
      const shards = new IcosahedronGeometry(1, 0);
      for (let i = 0; i < 9; i++) {
        const x = (i - 4) * .31;
        const rock = add(new Mesh(shards, stone), x, 0, -.1 + .25 * Math.sin(i * 4));
        rock.scale.set(.24 + .19 * seed(i + 32), .49, .43);
        rock.rotation.z = seed(i + 31) - .5;
      }
    }
  }

  return { group, update(time: number, strength: number) {
    stone.opacity = strength * .92;
    light.opacity = strength * .63;
    for (const [i, mesh] of details.entries()) {
      if (event === 'meteor' || (event === 'earthquake' && i < 2)) {
        const wave = (time * .88 + i * .38) % 1;
        mesh.scale.setScalar(.30 + wave * 1.8);
      } else if (event === 'earthquake') {
        mesh.position.y = (.1 + .72 * Math.max(0, Math.sin(time * 5.3 - i * .27))) * strength;
      } else if (event === 'tornado') {
        mesh.rotation.z = time * (2.7 + i * .19) + i * .8;
      }
    }
  } };
}

export function createWeather(side: -1 | 1) {
  const root = new Group();
  root.position.set(side * 3.96, .04, -1.52);
  const light = new PointLight(0xffffff, 0, 11, 2);
  light.position.set(-side * .48, 2.65, .38);
  root.add(light);
  const particleMaterial = new MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const particles = new InstancedMesh(new IcosahedronGeometry(1, 0), particleMaterial, pieceLimit);
  particles.frustumCulled = false;
  particles.visible = false;
  root.add(particles);

  const landmarks = new Map((Object.keys(events) as EventId[]).map(id => {
    const landmark = makeLandmark(id);
    landmark.group.visible = false;
    root.add(landmark.group);
    return [id, landmark] as const;
  }));
  const sprites = new Map<AtlasId, ReturnType<typeof createAtlasSprite>>();
  const piece = new Object3D();
  let current: EventId | null = null;
  let sprite: ReturnType<typeof createAtlasSprite> | undefined;

  function select(event: EventId | null) {
    if (event === current) return;
    if (current) landmarks.get(current)!.group.visible = false;
    if (sprite) sprite.sprite.visible = false;
    current = event;
    sprite = undefined;
    if (!current) return;
    const color = events[current].color;
    light.color.set(color);
    particleMaterial.color.set(color).lerp(new Color(0xffffff), .4);
    landmarks.get(current)!.group.visible = true;
    const spec = atlasEvents[current];
    if (!spec) return;
    sprite = sprites.get(spec.id);
    if (!sprite) {
      sprite = createAtlasSprite(spec.id);
      sprite.sprite.scale.set(spec.width, spec.width / 1.6, 1);
      sprite.sprite.position.set(0, spec.y, spec.z);
      root.add(sprite.sprite);
      sprites.set(spec.id, sprite);
    }
    sprite.sprite.visible = true;
  }

  return {
    root,
    update(event: EventId | null, time: number, strength: number, reduced: boolean, limited: boolean) {
      select(event);
      const brightness = MathUtils.clamp(strength, 0, 1);
      particles.visible = event !== null && brightness > .03;
      if (!event) { light.intensity = 0; return; }

      const motion = reduced ? time * .35 : time;
      const flicker = reduced ? 1 : .82 + .18 * Math.sin(time * (event === 'thunder' ? 29 : 7));
      light.intensity = lightGain[event] * brightness * flicker;
      landmarks.get(event)!.update(motion, brightness);
      const spec = atlasEvents[event];
      if (spec) sprite?.update(motion + spec.lead, brightness * .92);
      if (!particles.visible) return;

      particles.count = Math.ceil(amounts[event] * (reduced ? .42 : limited ? .52 : 1));
      particleMaterial.opacity = brightness * (reduced ? .47 : .77);
      for (let i = 0; i < particles.count; i++) {
        const [a, b, c, d] = seeds[i];
        let phase = (b + motion * (.35 + c * .44)) % 1;
        const angle = a * tau + motion * (event === 'tornado' ? 4.5 : 1.6);
        const size = .032 + d * .093;
        let x = 0, y = 0, z = 0, length = size, lean = a;
        switch (event) {
          case 'meteor':
            phase = (b + motion * (.62 + c * .70)) % 1;
            x = (a - .5) * 2.4 - side * (1 - phase) * 1.8;
            y = .19 + (1 - phase) * 5.8;
            z = (d - .5) * 1.52;
            length = size * (3.8 + c * 5.3);
            lean = -side * .29;
            break;
          case 'thunder':
            x = (a - .5) * 3.35 + .32 * phase;
            y = .11 + (1 - phase) * 4.55;
            z = (d - .5) * 2.45;
            length = size * 3.8;
            lean = .11;
            break;
          case 'eclipse':
            x = Math.cos(angle) * (1.0 + b * .77);
            y = 3.42 + Math.sin(angle) * (1.0 + b * .59);
            z = (d - .5) * .77;
            length = size * 1.4;
            break;
          case 'tornado': {
            const radius = .25 + phase * (1.12 + c * .46);
            x = Math.cos(angle + phase * 4) * radius;
            y = .23 + phase * 3.95;
            z = Math.sin(angle + phase * 4) * radius;
            length = size * 2.65;
            lean = -1.2 + d * .52;
            break;
          }
          case 'blizzard':
            x = ((a + motion * .48) % 1 - .5) * 3.8;
            y = .15 + (1 - phase) * 3.75;
            z = (d - .5) * 2.16;
            length = size * 1.72;
            lean = .9;
            break;
          case 'earthquake':
            x = (a - .5) * 2.85 + Math.cos(angle) * phase * .67;
            y = .12 + phase * (1 - phase) * (2 + c * 4.3);
            z = Math.sin(angle) * phase * 1.38;
            length = size * 1.3;
            break;
          case 'volcano':
            x = Math.cos(angle) * phase * (1 + c * .95);
            y = .66 + Math.max(0, phase * (1 - phase) * (7 + c * 4));
            z = Math.sin(angle) * phase * (1 + d * .39);
            length = size * (2.3 + c * 2.7);
            break;
        }
        const taper = (.48 + .52 * Math.sin(phase * Math.PI)) * brightness;
        piece.position.set(x, y, z);
        piece.rotation.set(.26 + d, a * tau, lean);
        piece.scale.set(size * taper, length * taper, size * taper);
        piece.updateMatrix();
        particles.setMatrixAt(i, piece.matrix);
      }
      particles.instanceMatrix.needsUpdate = true;
    },
    disposeAtlases() { sprites.forEach(atlas => atlas.dispose()); },
  };
}
