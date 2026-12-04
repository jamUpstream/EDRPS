import { BoxGeometry, Color, Group, InstancedMesh, MeshBasicMaterial, Object3D } from 'three';

const bursts = [
  { at: .46, x: -3.5, y: 3.6 }, { at: .78, x: 3.5, y: 3.9 },
  { at: 1.32, x: -.85, y: 5.1 }, { at: 1.88, x: 2.95, y: 3.8 },
  { at: 2.28, x: -2.8, y: 4.15 },
];
const colors = [0xffdc74, 0xffffff, 0xd49bff, 0x81f5db];

export function createCelebration() {
  const root = new Group();
  const particles = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial(), 300);
  particles.frustumCulled = false;
  particles.count = 0;
  root.add(particles);
  const particle = new Object3D();
  const pigment = new Color();

  return {
    root,
    update(time: number | null, winner: 'player' | 'cpu', reduced: boolean) {
      root.visible = time !== null;
      if (time === null) return;
      const accent = winner === 'player' ? 0x67caff : 0xff9360;
      let count = 0;
      function stamp(color: number) {
        particle.updateMatrix();
        particles.setMatrixAt(count, particle.matrix);
        particles.setColorAt(count++, pigment.setHex(color));
      }

      for (let i = 0; i < (reduced ? 20 : 72); i++) {
        const age = time - (i % 17) * .074 - .11;
        if (age < 0 || age > 2.85) continue;
        const spread = Math.sin(i * 7.14);
        particle.position.set(spread * (3.25 + age * .45) + Math.sin(i + age * 3) * .27,
          5.3 + Math.cos(i * 3.1) * .88 - age * (.72 + (i % 6) * .11) - age * age * .25,
          Math.sin(i * 3.3) * 2.25);
        particle.rotation.set(i + age * 3, age * 4 + i, i * .6 + age * 1.6);
        particle.scale.set(.11 + i % 4 * .018, .065, .036);
        stamp(i % 3 ? colors[i % colors.length] : accent);
      }

      for (const [index, burst] of bursts.entries()) {
        const age = time - burst.at;
        if (age < 0 || age > .84 || (reduced && index % 2)) continue;
        const spokes = reduced ? 7 : 22;
        for (let i = 0; i < spokes; i++) {
          const angle = i / spokes * Math.PI * 2 + index * .66;
          const reach = Math.sqrt(age) * (1.15 + i % 4 * .31);
          particle.position.set(burst.x + Math.cos(angle) * reach, burst.y + Math.sin(angle) * reach - age * age * .68, -2.2 + Math.sin(i * 8) * age * .67);
          particle.rotation.set(0, 0, angle);
          particle.scale.setScalar(.15 * (1 - age * .56));
          stamp(colors[1]);
          particle.position.x -= Math.cos(angle) * .17;
          particle.position.y -= Math.sin(angle) * .17;
          particle.scale.set((.37 + i % 3 * .08) * (1 - age * .85), .115 * (1 - age * .58), .09);
          stamp(index % 2 ? accent : colors[index === 2 ? 0 : 2]);
        }
      }
      particles.count = count;
      particles.instanceMatrix.needsUpdate = true;
      if (particles.instanceColor) particles.instanceColor.needsUpdate = true;
    },
  };
}
