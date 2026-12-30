/**
 * Motor de audio ambiental procedimental 100 % Web Audio API (sin archivos externos).
 * Sintetiza paisajes sonoros suaves diferenciados por bioma filtrando ruido rosa en tiempo real:
 *   - overview: brisa atmosférica equilibrada
 *   - tundra: viento polar frío (banda alta sutil)
 *   - desert: brisa seca y cálida de dunas (banda media-baja)
 *   - jungle: murmullo constante de cascada y lluvia fina
 *   - autumn: brisa templada entre hojas secas
 */
export function createAmbientAudio() {
  let ctx = null;
  let masterGain = null;
  let filter = null;
  let lfoGain = null;
  let enabled = false;
  let currentZone = 'overview';

  const ZONE_PROFILES = {
    overview: { freq: 520, q: 0.7, gain: 0.045, modDepth: 90 },
    tundra: { freq: 1180, q: 2.1, gain: 0.055, modDepth: 260 },
    desert: { freq: 340, q: 1.4, gain: 0.050, modDepth: 110 },
    jungle: { freq: 880, q: 0.45, gain: 0.065, modDepth: 65 },
    autumn: { freq: 640, q: 1.2, gain: 0.050, modDepth: 160 },
    hub: { freq: 440, q: 1.8, gain: 0.040, modDepth: 50 },
  };

  function initContext() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();

    // Buffer de ruido rosa de 4 segundos en bucle continuo
    const bufferSize = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
      b6 = white * 0.115926;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = buffer;
    noiseSrc.loop = true;

    filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 0.8;

    // LFO lento para simular ráfagas orgánicas de viento
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.18;
    lfoGain = ctx.createGain();
    lfoGain.gain.value = 90;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0;

    noiseSrc.connect(filter);
    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    noiseSrc.start();
    lfo.start();
  }

  function applyZone(zone) {
    currentZone = ZONE_PROFILES[zone] ? zone : 'overview';
    if (!ctx || !enabled) return;
    const prof = ZONE_PROFILES[currentZone];
    const now = ctx.currentTime;
    filter.frequency.setTargetAtTime(prof.freq, now, 0.55);
    filter.Q.setTargetAtTime(prof.q, now, 0.55);
    lfoGain.gain.setTargetAtTime(prof.modDepth, now, 0.55);
    masterGain.gain.setTargetAtTime(prof.gain, now, 0.45);
  }

  return {
    setEnabled(flag) {
      enabled = Boolean(flag);
      if (enabled) {
        initContext();
        if (ctx && ctx.state === 'suspended') {
          ctx.resume();
        }
        applyZone(currentZone);
      } else if (ctx && masterGain) {
        masterGain.gain.setTargetAtTime(0.0, ctx.currentTime, 0.25);
      }
    },
    setZone(zone) {
      if (zone !== currentZone) {
        applyZone(zone);
      }
    },
    /** Detecta el cuadrante climático según una posición XZ (útil a bordo del monorriel) */
    setZoneFromPosition(x, z) {
      if (x < 0 && z < 0) this.setZone('tundra');
      else if (x >= 0 && z < 0) this.setZone('desert');
      else if (x < 0 && z >= 0) this.setZone('jungle');
      else this.setZone('autumn');
    },
    dispose() {
      if (ctx) {
        ctx.close();
        ctx = null;
      }
    },
  };
}
