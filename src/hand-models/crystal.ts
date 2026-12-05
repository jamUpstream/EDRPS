import { articulate, type Side, type Style } from './rig';

const crystal: Style = {
  palm: ['stone', 1.10, .93, .64], fingers: ['cut', 'crystal', .26, 1.70, .32],
  paint: [.12, .46, -.49, .62], roughness: .30, metalness: .16,
  trim(root, add) {
    add(root, 'stone', 'dark', 0, -.57, -.02, .77, .55, .82);
    add(root, 'crystal', 'edge', 0, -.07, .28, .66, .69, .37).rotation.z = .13;
    add(root, 'crystal', 'edge', 0, -.09, -.28, .57, .64, .25).rotation.z = -.10;
    for (const x of [-.32, .30]) {
      const shard = add(root, 'crystal', 'edge', x, -.36, .29, .21, .50, .24);
      shard.rotation.z = x * 1.18;
    }
    add(root, 'crystal', 'light', .04, -.06, .51, .18, .31, .12).rotation.z = .13;
  },
};

export const makeCrystal = (side: Side, color: number) => articulate(crystal, side, color);
