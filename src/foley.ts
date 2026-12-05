const materials = {
  stone: { length: .28, modes: [172, 311, 507, 947], decay: 20, grain: .46, taps: [0, .023, .057] },
  gravel: { length: .69, modes: [157, 273, 493, 861], decay: 19, grain: .72, taps: [0, .042, .093, .15, .23, .31, .39, .47] },
  edge: { length: .31, modes: [674, 1013, 1583, 2543], decay: 25, grain: .34, taps: [0, .047, .084] },
  lock: { length: .35, modes: [124, 244, 472, 742], decay: 14, grain: .38, taps: [0, .018, .062] },
  crack: { length: .29, modes: [203, 406, 1103, 1927], decay: 30, grain: .61, taps: [0, .03, .039, .121] },
} as const;

export type Foley = keyof typeof materials;

export function synthesizeFoley(material: Foley, sampleRate: number, seed: number, reverse = false) {
  const { length, modes, decay, grain, taps } = materials[material];
  const samples = new Float32Array(Math.ceil(length * sampleRate));
  const turn = 2 * Math.PI;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (const [index, tap] of taps.entries()) {
    const offset = Math.round(tap * sampleRate);
    const weight = (index === 0 ? 1 : .59 / (1 + index * .18)) * (.78 + random() * .22);
    const pitch = .86 + random() * .32;
    let low = 0;
    for (let i = offset; i < Math.min(samples.length, offset + Math.ceil(.26 * sampleRate)); i++) {
      const t = (i - offset) / sampleRate;
      const noise = random() * 2 - 1;
      low += (noise - low) * .27;
      const grit = (.45 * (noise - low) + low * .82) * Math.exp(-t * decay * 2.65);
      let ring = 0;
      for (let mode = 0; mode < modes.length; mode++) {
        ring += Math.sin(turn * modes[mode] * pitch * t) * Math.exp(-t * decay * (1 + mode * .35)) / (2.3 + mode * 1.38);
      }
      samples[i] += (ring * .72 + grit * grain) * weight * Math.min(1, t * 850);
    }
  }
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.tanh(samples[i] * 1.58) * Math.min(1, (samples.length - 1 - i) / (sampleRate * .038));
  }
  return reverse ? samples.reverse() : samples;
}
