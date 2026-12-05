import { expect, it } from 'vitest';
import { synthesizeFoley, type Foley } from './foley';

it('generates distinct, bounded, click-free material samples', () => {
  const materials: Foley[] = ['stone', 'gravel', 'edge', 'lock', 'crack'];
  const samples = materials.map(kind => synthesizeFoley(kind, 22050, 291));
  for (const sound of samples) {
    const peak = sound.reduce((highest, sample) => Math.max(highest, Math.abs(sample)), 0);
    expect(peak).toBeGreaterThan(.08);
    expect(peak).toBeLessThan(1);
    expect(sound[0]).toBeCloseTo(0);
    expect(sound.at(-1)).toBeCloseTo(0);
  }
  expect(new Set(samples.map(sound => sound.slice(80, 95).join())).size).toBe(materials.length);
  expect(synthesizeFoley('gravel', 22050, 291, true)).toEqual(samples[1].slice().reverse());
});
