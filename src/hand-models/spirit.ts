import { articulate, type Side, type Style } from './rig';

const spirit: Style = {
  palm: ['crystal', .81, .81, .46], fingers: ['stone', 'crystal', .20, 1.66, .22],
  paint: [-.34, .38, -.62, .76], roughness: .68, floating: true,
  trim(root, add) {
    for (const [z, angle] of [[.12, .22], [-.11, -.27]]) {
      add(root, 'rim', 'edge', 0, -.03, z, 1.35, 1.35, 1.18).rotation.set(0, angle, Math.PI / 8);
    }
    add(root, 'crystal', 'light', 0, -.06, .38, .22, .35, .11).rotation.z = .10;
    add(root, 'crystal', 'light', 0, -.06, -.53, .22, .35, .11).rotation.z = .10;
    const cuff = add(root, 'rim', 'edge', 0, -.70, -.05, .99, .8, 1);
    cuff.rotation.x = -.62;
    add(root, 'stone', 'dark', 0, -.67, -.05, .54, .24, .52);
  },
};

export const makeSpirit = (side: Side, color: number) => articulate(spirit, side, color);
