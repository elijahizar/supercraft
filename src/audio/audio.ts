import type { SkiState } from '../player/skiPhysics';

const NOISE_SECONDS = 2;
const WIND_FILTER_BASE = 300;
const WIND_FILTER_PER_SPEED = 40;
const WIND_FULL_SPEED = 40;
const CARRE_FREQUENCY = 1500;
const CARRE_BANDWIDTH_Q = 1;
const CARRE_MAX_GAIN = 0.25;
const CARRE_FULL_SPEED = 30;
const CRASH_DURATION = 0.3;
const CRASH_GAIN = 0.8;
const CRASH_FADE = 0.001;
const TRANSITION_SECONDS = 0.05;
const MASTER_ON = 1;
const MASTER_OFF = 0;

export interface Audio {
  unlock(): void;
  update(state: SkiState, dt: number): void;
  crash(): void;
  setMuted(muted: boolean): void;
}

interface AudioGraph {
  context: AudioContext;
  noise: AudioBuffer;
  master: GainNode;
  windFilter: BiquadFilterNode;
  windGain: GainNode;
  carreGain: GainNode;
}

function createNoiseBuffer(context: AudioContext): AudioBuffer {
  const length = Math.floor(context.sampleRate * NOISE_SECONDS);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function buildGraph(): AudioGraph {
  const context = new AudioContext();
  const noise = createNoiseBuffer(context);
  const master = context.createGain();
  master.gain.value = MASTER_ON;
  master.connect(context.destination);

  const source = context.createBufferSource();
  source.buffer = noise;
  source.loop = true;

  const windFilter = context.createBiquadFilter();
  windFilter.type = 'lowpass';
  windFilter.frequency.value = WIND_FILTER_BASE;
  const windGain = context.createGain();
  windGain.gain.value = 0;
  source.connect(windFilter);
  windFilter.connect(windGain);
  windGain.connect(master);

  const carreFilter = context.createBiquadFilter();
  carreFilter.type = 'bandpass';
  carreFilter.frequency.value = CARRE_FREQUENCY;
  carreFilter.Q.value = CARRE_BANDWIDTH_Q;
  const carreGain = context.createGain();
  carreGain.gain.value = 0;
  source.connect(carreFilter);
  carreFilter.connect(carreGain);
  carreGain.connect(master);

  source.start();
  return { context, noise, master, windFilter, windGain, carreGain };
}

export function createAudio(): Audio {
  let graph: AudioGraph | null = null;
  let muted = false;

  const smooth = (param: AudioParam, value: number): void => {
    if (!graph) return;
    param.setTargetAtTime(value, graph.context.currentTime, TRANSITION_SECONDS);
  };

  return {
    unlock(): void {
      if (!graph) {
        graph = buildGraph();
        graph.master.gain.value = muted ? MASTER_OFF : MASTER_ON;
      }
      if (graph.context.state === 'suspended') {
        void graph.context.resume();
      }
    },

    update(state: SkiState, _dt: number): void {
      if (!graph) return;
      const speed = Math.hypot(state.vel.x, state.vel.y, state.vel.z);
      const windFactor = Math.min(speed / WIND_FULL_SPEED, 1);
      smooth(graph.windGain.gain, windFactor * windFactor);
      smooth(
        graph.windFilter.frequency,
        WIND_FILTER_BASE + WIND_FILTER_PER_SPEED * speed,
      );
      const grounded = state.grounded && state.crashTimer <= 0;
      const carreTarget = grounded
        ? CARRE_MAX_GAIN * Math.min(speed / CARRE_FULL_SPEED, 1)
        : 0;
      smooth(graph.carreGain.gain, carreTarget);
    },

    crash(): void {
      if (!graph) return;
      const { context, noise, master } = graph;
      const source = context.createBufferSource();
      source.buffer = noise;
      const gain = context.createGain();
      const now = context.currentTime;
      gain.gain.setValueAtTime(CRASH_GAIN, now);
      gain.gain.exponentialRampToValueAtTime(CRASH_FADE, now + CRASH_DURATION);
      source.connect(gain);
      gain.connect(master);
      source.start(now);
      source.stop(now + CRASH_DURATION);
    },

    setMuted(value: boolean): void {
      muted = value;
      if (!graph) return;
      graph.master.gain.setTargetAtTime(
        muted ? MASTER_OFF : MASTER_ON,
        graph.context.currentTime,
        TRANSITION_SECONDS,
      );
    },
  };
}
