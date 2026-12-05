import { Box3, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { createFighterRig } from './hands';
import { skinIds } from './progress';

it.each([['left', 0x4f9ef5], ['right', 0xf38143]] as const)(
  'articulates every %s-hand model with the same three moves and respawn pose', (hand, color) => {
    const rig = createFighterRig(hand, color);
    rig.scale.x = -1;
    for (const skin of skinIds) {
      rig.equip(skin);
      const visible = rig.children.filter(child => child.visible);
      expect(visible).toHaveLength(1);
      const bounds = () => new Box3().setFromObject(visible[0]).getSize(new Vector3()).toArray();
      rig.setPose('rock');
      const rock = bounds();
      rig.setPose('paper');
      const paper = bounds();
      rig.setPose('scissors');
      const scissors = bounds();
      expect(paper[1]).toBeGreaterThan(rock[1]);
      expect(new Set([rock.join(), paper.join(), scissors.join()]).size).toBe(3);
      rig.setRagdoll(.8, .7);
      rig.setPose('rock');
      expect(bounds()).toEqual(rock);
      expect(rig.scale.x).toBe(-1);
    }
  },
);
