const sampleRate = 16000;
const loopSeconds = 16;
const menuLevel = .62;
const duelLevel = .52;
const chords = [
  [55, 110, 164.81, 261.63],
  [43.65, 87.31, 130.81, 220],
  [36.71, 73.42, 110, 174.61],
  [49, 98, 146.83, 220],
] as const;

function buildLoop(audio: AudioContext) {
  const loop = audio.createBuffer(2, sampleRate * loopSeconds, sampleRate);
  const left = loop.getChannelData(0);
  const right = loop.getChannelData(1);
  const turn = 2 * Math.PI;

  function note(hz: number, onset: number, duration: number, amplitude: number, pan: number, bell = false) {
    const from = Math.round(onset * sampleRate);
    const length = Math.round(duration * sampleRate);
    const step = turn * hz / sampleRate;
    const attack = sampleRate * (bell ? .038 : .92);
    const release = sampleRate * (bell ? .34 : 1.25);
    const leftGain = amplitude * (1 - pan) * .5;
    const rightGain = amplitude * (1 + pan) * .5;
    for (let i = 0; i < length; i++) {
      const envelope = Math.min(1, i / attack, (length - i - 1) / release);
      const phase = step * i;
      const signal = bell
        ? (Math.sin(phase) + .19 * Math.sin(phase * 2.014)) * Math.exp(-i / (sampleRate * .53))
        : (Math.sin(phase) + .38 * Math.sin(phase * 2) + .23 * Math.sin(phase * 3) + .13 * Math.sin(phase * 1.002)) * (envelope * envelope);
      const index = (from + i) % loop.length;
      left[index] += signal * envelope * leftGain;
      right[index] += signal * envelope * rightGain;
    }
  }

  for (const [bar, chord] of chords.entries()) {
    const start = bar * 4;
    chord.forEach((hz, index) => note(hz, start, 5.25, index === 0 ? .22 : .105, (index - 1.5) * .19));
    note(chord[2] * 2, start + .9, 1.65, .126, -.27, true);
    note(chord[3] * 1.5, start + 2.7, 1.45, .092, .34, true);
  }
  return loop;
}

export function createMusic(audio: AudioContext, destination: AudioNode) {
  const level = audio.createGain();
  level.gain.value = 0;
  level.connect(destination);
  let buffer: AudioBuffer | undefined;
  let loop: { source: AudioBufferSourceNode; gain: GainNode } | undefined;
  let offset = 0;
  let started = 0;
  let activeLevel = menuLevel;

  function target(volume: number, ramp = .19) {
    const now = audio.currentTime;
    level.gain.cancelScheduledValues(now);
    level.gain.setTargetAtTime(volume, now, ramp);
  }

  return {
    setPlaying(playing: boolean) {
      if (playing && !loop) {
        buffer ??= buildLoop(audio);
        const source = audio.createBufferSource();
        const gain = audio.createGain();
        loop = { source, gain };
        source.buffer = buffer;
        source.loop = true;
        source.connect(gain).connect(level);
        started = audio.currentTime;
        gain.gain.setValueAtTime(0, started);
        gain.gain.setTargetAtTime(1, started, .06);
        source.start(started, offset);
        target(activeLevel);
      } else if (!playing && loop) {
        const now = audio.currentTime;
        offset = (offset + now - started) % loopSeconds;
        const { source, gain } = loop;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0, now, .008);
        source.onended = () => { source.disconnect(); gain.disconnect(); };
        source.stop(now + .05);
        loop = undefined;
      }
    },
    setInDuel(inDuel: boolean) {
      activeLevel = inDuel ? duelLevel : menuLevel;
      if (loop) target(activeLevel);
    },
    duck(rate: number, heavy: boolean) {
      if (!loop) return;
      const now = audio.currentTime;
      level.gain.cancelScheduledValues(now);
      level.gain.setTargetAtTime(activeLevel * (heavy ? .45 : .72), now, .028);
      level.gain.setTargetAtTime(activeLevel, now + (heavy ? .27 : .11) / rate, .19);
    },
    dispose() {
      loop?.source.stop();
      loop?.source.disconnect();
      loop?.gain.disconnect();
      level.disconnect();
    },
  };
}
