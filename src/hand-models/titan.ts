import { articulate, type Side, type Style } from './rig';

const titan: Style = {
  palm: ['bevel', 1.36, 1.13, .78], fingers: ['bolt', 'bevel', .252, 1.49, .29],
  paint: [-.64, .14, -.91, .30], roughness: .37, metalness: .35,
  trim(root, add) {
    add(root, 'bevel', 'dark', 0, -.584, -.13, 1.12, .62, .81);
    add(root, 'bevel', 'edge', 0, -.66, -.10, 1.19, .36, .87);
    add(root, 'bevel', 'edge', 0, -.10, -.37, 1.09, .84, .32);
    add(root, 'bevel', 'edge', 0, -.12, .31, 1.04, .67, .20);
    for (const x of [-.36, .36]) {
      const bolt = add(root, 'bolt', 'dark', x, -.11, .42, .15, .10, .15);
      bolt.rotation.x = Math.PI / 2;
    }
    add(root, 'box', 'light', 0, -.23, .435, .38, .044, .038);
    add(root, 'box', 'light', 0, -.23, -.54, .51, .044, .038);
  },
};

export const makeTitan = (side: Side, color: number) => articulate(titan, side, color);
