import {
  AdditiveBlending, Color, DoubleSide, EdgesGeometry, Group, IcosahedronGeometry, InstancedMesh,
  LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D,
  Shape, ShapeGeometry, TorusGeometry, type Vector3,
} from 'three';
import type { Move } from './game';

export const formNames: Record<Move, string> = { rock: 'Gravity Core', paper: 'Razor Chop', scissors: 'Cross Blades' };

function bladeGeometry() {
  const blade = new Shape();
  blade.moveTo(0, -1.34);
  blade.lineTo(-.236, -.88);
  blade.lineTo(-.21, .82);
  blade.lineTo(.065, 1.44);
  blade.lineTo(.235, .79);
  blade.lineTo(.20, -.97);
  blade.closePath();
  return new ShapeGeometry(blade);
}

export function createForms(color: number, direction: -1 | 1) {
  const root = new Group();
  const rock = new Group();
  const paper = new Group();
  const scissors = new Group();
  rock.position.set(-direction * 1.32, -.11, .28);
  root.add(rock, paper, scissors);
  const pale = new Color(color).lerp(new Color(0xe7f7ff), .58);
  const glow = new MeshBasicMaterial({ color: pale, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false, side: DoubleSide });
  const rockMaterial = new MeshStandardMaterial({ color, roughness: .82, flatShading: true, emissive: color, emissiveIntensity: .30 });
  const outer = new Mesh(new TorusGeometry(.95, .027, 4, 38), glow);
  const inner = new Mesh(new TorusGeometry(.78, .021, 4, 34), glow);
  outer.rotation.set(1.18, .13, .13);
  inner.rotation.set(.62, .62, .4);
  const coreShape = new IcosahedronGeometry(1, 0);
  const center = new Group();
  const core = new Mesh(coreShape, glow);
  const corePoint = new Mesh(coreShape, glow);
  corePoint.scale.setScalar(.44);
  corePoint.position.z = .31;
  center.add(core, corePoint);
  const halo = new Mesh(new TorusGeometry(.67, .025, 4, 32), glow);
  halo.rotation.set(.42, .34, 0);
  rock.add(outer, inner, center, halo);

  const stones = Array.from({ length: 8 }, (_, i) => {
    const mesh = new Mesh(coreShape, rockMaterial);
    const size = .137 + (i % 3) * .064;
    mesh.scale.set(size * 1.3, size, size * .86);
    rock.add(mesh);
    return mesh;
  });

  const blade = bladeGeometry();
  const shell = new MeshBasicMaterial({ color, transparent: true, side: DoubleSide, depthWrite: false, blending: AdditiveBlending, toneMapped: false });
  const edge = new LineBasicMaterial({ color: pale, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const bladeEdges = new EdgesGeometry(blade);

  function addBlade(group: Group, x: number, y: number, angle: number, width: number) {
    const holder = new Group();
    const fill = new Mesh(blade, shell);
    const outline = new LineSegments(bladeEdges, edge);
    const streak = new Mesh(blade, glow);
    streak.position.set(.025, 0, .016);
    streak.scale.set(.27, .92, 1);
    holder.add(fill, outline, streak);
    holder.position.set(x, y, -.085);
    holder.rotation.z = angle;
    holder.scale.x = width;
    group.add(holder);
  }

  addBlade(paper, -direction * .93, .25, direction * .37, 1.33);
  addBlade(scissors, -direction * .87 - .10, .51, .72, .79);
  addBlade(scissors, -direction * .87 + .10, .51, -.72, .79);

  const stream = new InstancedMesh(coreShape, glow, 40);
  stream.frustumCulled = false;
  root.add(stream);
  const particle = new Object3D();
  root.visible = false;

  return {
    root,
    update(move: Move, strength: number, time: number, anchor: Vector3, reduced: boolean, limited: boolean) {
      const active = strength > .025;
      root.visible = active;
      if (!active) return;
      root.position.copy(anchor);
      root.position.z -= .34;
      root.scale.setScalar(.53 + strength * .54);
      rock.visible = move === 'rock';
      paper.visible = move === 'paper';
      scissors.visible = move === 'scissors';

      glow.opacity = (.32 + strength * .46) * (reduced ? .8 : 1);
      shell.opacity = .13 + strength * .43;
      edge.opacity = .35 + strength * .55;
      const spin = time * (reduced ? .52 : 2.1);
      if (move === 'rock') {
        const coreSize = .26 + strength * (.39 + .05 * Math.sin(spin * 2));
        center.scale.set(coreSize, coreSize * .95, coreSize);
        center.rotation.set(spin * .4, spin * .6, spin * .23);
        outer.rotation.z = spin * .37;
        inner.rotation.z = spin * -.44;
        halo.rotation.z = spin * -.54;
        for (const [i, stone] of stones.entries()) {
          const angle = spin + i * Math.PI / 4;
          stone.position.set(Math.cos(angle) * .92, Math.sin(angle * 1.1) * .44 + (i % 2) * .16, Math.sin(angle) * .75);
          stone.rotation.set(angle * .62, angle * .69, i + spin);
        }
      }
      stream.count = reduced ? 15 : Math.round((17 + strength * 23) * (limited ? .55 : 1));
      for (let i = 0; i < stream.count; i++) {
        const flow = (i * .173 + spin * .49) % 1;
        const angle = i * 2.399 + spin * .37;
        const radius = (1.31 - flow * .54) * (.9 + i % 3 * .10);
        const size = (.022 + i % 4 * .009) * (.48 + strength * .65);
        particle.position.set(Math.cos(angle) * radius, flow * 2.34 - 1.12, Math.sin(angle) * radius * .49);
        particle.rotation.set(angle, flow, angle * .39);
        particle.scale.set(size, size * (1.5 + flow * 3.8), size);
        particle.updateMatrix();
        stream.setMatrixAt(i, particle.matrix);
      }
      stream.instanceMatrix.needsUpdate = true;
    },
  };
}
