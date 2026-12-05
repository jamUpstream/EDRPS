import { articulate, type Side, type Style } from './rig';

const voxel: Style = {
  palm: ['box', 1.11, .88, .60], fingers: ['box', 'box', .223, 1.36, .29],
  paint: [-.085, .055, -.70, .42], roughness: .92,
  trim(root, add) {
    add(root, 'box', 'dark', 0, -.63, -.08, .91, .38, .56);
    add(root, 'box', 'edge', 0, -.47, -.08, 1.00, .11, .65);
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 4; x++) {
        const fill = (x + y * 3) % 5;
        if (fill === 3) continue;
        add(root, 'box', fill === 0 ? 'light' : fill === 2 ? 'dark' : 'edge',
          (x - 1.5) * .202, (y - 1) * .202 - .12, .238, .186, .186, .056 + fill * .022);
      }
    }
    add(root, 'box', 'dark', 0, -.30, -.40, .75, .18, .11);
  },
};

export const makeVoxel = (side: Side, color: number) => articulate(voxel, side, color);
