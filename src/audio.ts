import type { RoundCue, RoundFrame } from './round';
import type { ArenaCue } from './arena';
import { synthesizeFoley, type Foley } from './foley';
import { createMusic } from './music';

const panFor = (x: number) => Math.max(-.78, Math.min(.78, x * .38));

// Make up level after compression and round off peaks above the soft knee.
const outputCurve = Float32Array.from({ length: 2049 }, (_, index) => {
  const sample = (index / 1024 - 1) * 2.2;
  const magnitude = Math.abs(sample);
  return magnitude <= .72 ? sample : Math.sign(sample) * (.72 + .25 * Math.tanh((magnitude - .72) / .25));
});

export function createAudio(muted: boolean) {
  let context: AudioContext | undefined;
  let output: GainNode | undefined;
  let music: ReturnType<typeof createMusic> | undefined;
  let inDuel = false;
  let noiseBuffer: AudioBuffer | undefined;
  let previousTime = -1;
  let lastCollapseGravel = -Infinity;
  const voices = new Set<AudioScheduledSourceNode>();
  const foley = new Map<string, AudioBuffer>();

  function syncMusic() {
    music?.setPlaying(!muted && !document.hidden && context?.state === 'running');
  }

  function unlock() {
    if (muted || typeof AudioContext === 'undefined') return;
    try {
      if (!context) {
        context = new AudioContext();
        const compressor = context.createDynamicsCompressor();
        compressor.threshold.value = -11;
        compressor.knee.value = 16;
        compressor.ratio.value = 8;
        const limiter = context.createWaveShaper();
        limiter.curve = outputCurve;
        limiter.oversample = '2x';
        const presence = context.createBiquadFilter();
        presence.type = 'peaking';
        presence.frequency.value = 1050;
        presence.Q.value = .75;
        presence.gain.value = 4;
        presence.connect(compressor).connect(limiter).connect(context.destination);
        output = context.createGain();
        output.gain.value = 1.25;
        output.connect(presence);
        music = createMusic(context, presence);
        music.setInDuel(inDuel);
        context.addEventListener('statechange', syncMusic);
      }
      if (context.state !== 'running') void context.resume().then(syncMusic).catch(() => {});
      else syncMusic();
    } catch {
      // Some browsers and embedded views deny audio until another user gesture.
    }
  }

  function stop() {
    for (const voice of voices) voice.stop();
    voices.clear();
    lastCollapseGravel = -Infinity;
  }

  function play(source: AudioScheduledSourceNode, duration: number, volume: number, pan: number, delay: number,
    rate: number, filter?: BiquadFilterNode, envelope: 'fall' | 'swell' | 'recorded' = 'fall') {
    const audio = context!;
    const at = audio.currentTime + delay / rate;
    const length = duration / rate;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(envelope === 'recorded' ? volume : .0001, at);
    if (envelope !== 'recorded') {
      gain.gain.exponentialRampToValueAtTime(volume, at + length * (envelope === 'swell' ? .62 : .09));
      gain.gain.exponentialRampToValueAtTime(.0001, at + length);
    }
    const panner = audio.createStereoPanner();
    panner.pan.value = pan;
    if (filter) source.connect(filter).connect(gain);
    else source.connect(gain);
    gain.connect(panner).connect(output!);
    voices.add(source);
    source.onended = () => {
      voices.delete(source);
      source.disconnect();
      filter?.disconnect();
      gain.disconnect();
      panner.disconnect();
    };
    source.start(at);
    source.stop(at + length);
  }

  function tone(from: number, to: number, duration: number, volume: number, pan: number, rate: number,
    wave: OscillatorType = 'sine', delay = 0, swell = false) {
    const audio = context!;
    const source = audio.createOscillator();
    const at = audio.currentTime + delay / rate;
    source.type = wave;
    source.frequency.setValueAtTime(from, at);
    source.frequency.exponentialRampToValueAtTime(to, at + duration / rate);
    play(source, duration, volume, pan, delay, rate, undefined, swell ? 'swell' : 'fall');
  }

  function texture(from: number, to: number, duration: number, volume: number, pan: number, rate: number,
    band: BiquadFilterType = 'bandpass', delay = 0, swell = false) {
    const audio = context!;
    if (!noiseBuffer) {
      noiseBuffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
      const samples = noiseBuffer.getChannelData(0);
      let seed = 817;
      for (let i = 0; i < samples.length; i++) {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        samples[i] = seed / 2147483648 - 1;
      }
    }
    const source = audio.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = audio.createBiquadFilter();
    const at = audio.currentTime + delay / rate;
    filter.type = band;
    filter.Q.value = band === 'bandpass' ? .75 : .46;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + duration / rate);
    play(source, duration, volume, pan, delay, rate, filter, swell ? 'swell' : 'fall');
  }

  function material(kind: Foley, volume: number, pan: number, rate: number,
    { pitch = 1, delay = 0, reverse = false }: { pitch?: number; delay?: number; reverse?: boolean } = {}) {
    const audio = context!;
    const key = reverse ? `${kind}-reverse` : kind;
    let buffer = foley.get(key);
    if (!buffer) {
      const sampleRate = 22050;
      const samples = synthesizeFoley(kind, sampleRate, 291 + kind.charCodeAt(0), reverse);
      buffer = audio.createBuffer(1, samples.length, sampleRate);
      buffer.getChannelData(0).set(samples);
      foley.set(key, buffer);
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = pitch * rate;
    play(source, buffer.duration / pitch, volume, pan, delay, rate, undefined, 'recorded');
  }

  function impact(pan: number, rate: number, heavy = false, pitch = 1) {
    music?.duck(rate, heavy);
    material(heavy ? 'lock' : 'stone', heavy ? .72 : .61, pan, rate, { pitch });
    tone((heavy ? 146 : 116) * pitch, heavy ? 43 : 57, heavy ? .57 : .23, heavy ? .63 : .35, pan, rate);
    tone((heavy ? 440 : 348) * pitch, heavy ? 215 : 190, heavy ? .15 : .10, heavy ? .18 : .12, pan, rate, 'triangle');
    texture(heavy ? 3200 : 1860, heavy ? 250 : 365, heavy ? .43 : .16, heavy ? .45 : .28, pan, rate, 'lowpass');
    if (heavy) material('crack', .42, pan * -.64, rate, { pitch: 1.25, delay: .04 });
  }

  function arena(cue: ArenaCue, rate: number) {
    if (muted || context?.state !== 'running') return;
    switch (cue.kind) {
      case 'break': {
        const firstCollapse = cue.collapse && lastCollapseGravel === -Infinity;
        if (cue.collapse && (context.currentTime - lastCollapseGravel) * rate < .115) return;
        if (cue.collapse) lastCollapseGravel = context.currentTime;
        const pan = panFor(cue.x);
        const mass = Math.min(1, .58 + .13 * cue.count);
        if (firstCollapse) {
          music?.duck(rate, true);
          tone(107, 40, .76, .60, 0, rate, 'triangle');
          material('gravel', .81, 0, rate, { pitch: .72 });
        }
        material('crack', .68 * mass, pan, rate, { pitch: 1.17 - mass * .26, delay: .024 });
        if (!cue.collapse) material('gravel', .5 * mass, pan * -.55, rate, { pitch: 1.26, delay: .065 });
        break;
      }
      case 'rise':
        material('gravel', .68, -.24, rate, { reverse: true });
        texture(260, 940, .66, .42, .24, rate, 'bandpass', 0, true);
        tone(59, 124, .64, .37, 0, rate, 'triangle', 0, true);
        break;
      case 'seat': {
        const pan = [.08, -.36, .32][cue.band];
        const pitch = 184 - cue.band * 28;
        material('lock', .76, pan, rate, { pitch: 1.18 - cue.band * .18 });
        tone(pitch, pitch * .48, .35, .51, pan, rate, 'triangle');
        if (cue.band === 2) tone(392, 392, .24, .17, 0, rate, 'sine', .063);
        break;
      }
    }
  }

  function phase(frame: RoundFrame, cue: RoundCue, rate: number) {
    previousTime = -1;
    if (muted || context?.state !== 'running') return;
    const pan = frame.phase === 'player' ? -.55 : frame.phase === 'cpu' ? .55 : 0;
    switch (cue) {
      case 'intro': tone(235, 92, .24, .16, 0, rate, 'triangle'); break;
      case 'meteor-thud': impact(pan, rate, true); texture(750, 195, .41, .29, pan, rate, 'lowpass', .19); break;
      case 'thunder-crack':
        material('crack', .76, pan, rate, { pitch: .85 });
        texture(4700, 120, .78, .60, pan, rate, 'lowpass', .054);
        tone(96, 43, .61, .44, pan, rate, 'triangle', .08);
        break;
      case 'eclipse-drone': tone(109, 54, .87, .30, pan, rate, 'triangle', 0, true); tone(164, 108, .71, .16, pan, rate, 'sine', .12, true); break;
      case 'cyclone-gust': texture(260, 1900, .84, .58, pan, rate, 'bandpass', 0, true); break;
      case 'ice-crackle':
        for (let i = 0; i < 4; i++) texture(5400 - i * 525, 1600, .12, .26, pan, rate, 'bandpass', i * .082);
        tone(760, 1140, .29, .13, pan, rate, 'triangle', .16);
        break;
      case 'earth-rumble': tone(68, 43, .74, .48, pan, rate, 'triangle'); texture(760, 290, .71, .52, pan, rate); break;
      case 'volcanic-eruption':
        texture(320, 940, .42, .43, pan, rate, 'lowpass', 0, true);
        texture(1900, 240, .66, .65, pan, rate, 'lowpass', .29);
        tone(132, 46, .63, .46, pan, rate, 'triangle', .29);
        break;
      case 'fight-start': texture(620, 1700, .20, .27, 0, rate, 'bandpass', 0, true); break;
      case 'victory': {
        if (!frame.fight || frame.fight.outcome === 'draw') break;
        const notes = frame.fight.outcome === 'player' ? [261.63, 329.63, 392, 523.25, 659.25] : [220, 261.63, 329.63, 440, 523.25];
        for (const [i, note] of notes.slice(0, frame.final ? 5 : 3).entries()) {
          tone(note, note, i === 4 ? .72 : .38, .23, frame.fight.outcome === 'player' ? -.2 : .2, rate, 'triangle', (frame.final ? .62 : .11) + i * .14);
        }
        break;
      }
      case 'respawn': tone(168, 350, .25, .15, 0, rate, 'triangle', 0, true); break;
      case 'joint-riser':
      case 'launch-boom':
      case 'finisher-riser':
      case 'finisher': break; // These cues follow the exact simulation time in step().
    }
  }

  function step(frame: RoundFrame, rate: number) {
    const before = previousTime;
    previousTime = frame.time;
    if (muted || context?.state !== 'running') return;
    const crossed = (time: number) => before < time && frame.time >= time;
    const plan = frame.fight;
    if (frame.phase === 'brawl' && plan) {
      for (const [i, clash] of plan.clashes.entries()) {
        const pan = panFor(clash.center[0]);
        if (crossed(clash.at - .135)) {
          texture(300, 2810, .17, .47, pan, rate, 'bandpass', 0, true);
          tone(115 + i % 3 * 19, 228 + i % 3 * 28, .14, .17, pan * .76, rate, 'triangle', 0, true);
        }
        if (crossed(clash.at)) impact(pan, rate, false, .87 + i % 4 * .09);
      }
    }
    if (frame.phase === 'joint' || frame.phase === 'windup') {
      const gap = frame.phase === 'joint' ? .28 : .18;
      const beat = Math.floor(frame.time / gap);
      if (crossed(beat * gap)) {
        const pitch = (frame.phase === 'joint' ? 68 : 132) * (1 + beat * .17);
        tone(pitch, pitch * 1.22, gap * 1.17, .24, 0, rate, 'triangle', 0, true);
        texture(pitch * 3, pitch * 5.6, gap * 1.05, .24, 0, rate, 'bandpass', 0, true);
      }
    }
    if (frame.phase === 'launch' && crossed(.075)) impact(0, rate, true);
    if (frame.phase === 'finisher' && crossed(.27)) {
      const move = plan?.outcome === 'player' ? frame.player : plan?.outcome === 'cpu' ? frame.cpu : null;
      if (move === 'rock' || move === null) impact(0, rate, true, .83);
      else {
        music?.duck(rate, true);
        tone(137, 51, .33, .49, 0, rate, 'sine', .028);
      }
      if (move === 'rock') material('gravel', .57, 0, rate, { pitch: .88, delay: .09 });
      if (move === 'paper') {
        texture(5150, 880, .24, .64, -.35, rate);
        material('crack', .53, -.24, rate, { pitch: 1.53, delay: .04 });
      }
      if (move === 'scissors') {
        material('edge', .68, .5, rate);
        material('edge', .65, -.5, rate, { pitch: 1.27, delay: .093 });
        texture(5800, 1580, .20, .4, -.43, rate, 'bandpass', .081);
      }
    }
  }

  return {
    unlock, phase, step, arena, stop, syncMusic,
    enterDuel(value: boolean) {
      inDuel = value;
      music?.setInDuel(value);
    },
    setMuted(value: boolean) {
      muted = value;
      if (muted) { stop(); syncMusic(); }
      else unlock();
    },
    dispose() {
      stop();
      context?.removeEventListener('statechange', syncMusic);
      music?.dispose();
      if (context && context.state !== 'closed') void context.close().catch(() => {});
    },
  };
}
