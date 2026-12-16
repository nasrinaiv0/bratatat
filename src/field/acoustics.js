// Adapted from mshumer/Claude-of-Duty src/audio/ir.js (MIT). See public/credits.txt.
import {clamp} from './springs.js'
// Short tails to bound Web Audio work on mobile. Only one convolver is active.
export const IR_SPECS = {
  /** Concrete room / warehouse interior. */
  room: {
    seconds: 0.36, rt60: 0.32, predelay: 0.006, hfDamp: 0.55, bright: 0.5,
    diffusion: 0.8, width: 0.6, taps: [0.009, 0.0143, 0.021, 0.0296, 0.0381, 0.0492, 0.0613, 0.078],
    tapGain: 0.6, slaps: 0, slapTime: 0,
  },
  /** Street canyon: two parallel façades — slapback plus a medium tail. */
  street: {
    seconds: 0.56, rt60: 0.48, predelay: 0.012, hfDamp: 0.42, bright: 0.56,
    diffusion: 0.62, width: 0.85, taps: [0.017, 0.029, 0.046, 0.063, 0.088, 0.112, 0.147, 0.19, 0.24],
    tapGain: 0.72, slaps: 7, slapTime: 0.058,
  },
  /** Open ground: only far, dark, sparse returns — the rolling boom. */
  open: {
    seconds: 0.42, rt60: 0.34, predelay: 0.05, hfDamp: 0.9, bright: 0.16,
    diffusion: 0.9, width: 1.0, taps: [0.07, 0.115, 0.18, 0.26, 0.35, 0.48, 0.62],
    tapGain: 0.3, slaps: 0, slapTime: 0,
  },
};

/**
 * Render one IR. Stereo, decorrelated channels, peak-normalised then trimmed to
 * a sane send level so swapping spaces never changes perceived loudness much.
 */
export function generateIR(actx, rng, spec) {
  const sr = actx.sampleRate;
  const len = Math.max(64, Math.floor(spec.seconds * sr));
  const buf = actx.createBuffer(2, len, sr);

  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    // Channel-specific jitter gives width without comb filtering the centre.
    const wob = 1 + (ch === 0 ? -1 : 1) * spec.width * 0.06;

    /* ---- diffuse late field ------------------------------------- */
    // Two one-pole lowpasses in series, whose cutoff falls with time, model a
    // frequency-dependent RT60 much more cheaply than a filterbank.
    let lp1 = 0, lp2 = 0, hp = 0, hpPrev = 0;
    const decayK = Math.log(1e-3) / (spec.rt60 * sr); // per-sample ln amplitude
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      // Build-up: energy ramps in over the predelay + a few ms of diffusion.
      const build = clamp((t - spec.predelay) / (0.004 + spec.diffusion * 0.05), 0, 1);
      const env = Math.exp(decayK * i) * build * build;
      if (env < 1e-6) {
        d[i] = 0;
        continue;
      }
      let x = rng.signed();
      // Sparse early / dense late: thin the noise out near the onset.
      if (rng.float() > 0.25 + 0.75 * clamp(t / (spec.rt60 * 0.5), 0, 1)) x *= 0.25;
      // Falling cutoff -> high end dies first.
      const norm = clamp(t / spec.rt60, 0, 1.4);
      const a = clamp(0.9 * (1 - spec.hfDamp * norm) * spec.bright + 0.06, 0.02, 0.95);
      lp1 += a * (x - lp1);
      lp2 += a * (lp1 - lp2);
      // Gentle DC/rumble removal so the convolver never pumps the sub bus.
      const y = lp2;
      hp = y - hpPrev + 0.995 * hp;
      hpPrev = y;
      d[i] = hp * env * spec.diffusion;
    }

    /* ---- discrete early reflections ------------------------------ */
    for (let k = 0; k < spec.taps.length; k++) {
      const tt = (spec.predelay + spec.taps[k]) * wob * rng.range(0.97, 1.03);
      const idx = Math.floor(tt * sr);
      if (idx >= len - 8) continue;
      // 1/r falloff plus per-bounce wall absorption.
      const g = (spec.tapGain / (1 + k * 0.55)) * rng.range(0.65, 1) * (rng.float() < 0.5 ? -1 : 1);
      // Smear each tap over a few samples: real walls are not mirrors.
      const smear = 3 + Math.floor(spec.diffusion * 22);
      let acc = 0;
      for (let s = 0; s < smear && idx + s < len; s++) {
        acc = acc * 0.6 + rng.signed() * 0.4;
        const w = 1 - s / smear;
        d[idx + s] += g * (s === 0 ? 1 : acc * w * w);
      }
    }

    /* ---- flutter / slapback -------------------------------------- */
    for (let k = 1; k <= spec.slaps; k++) {
      const tt = (spec.predelay + spec.slapTime * k * rng.range(0.985, 1.015)) * wob;
      const idx = Math.floor(tt * sr);
      if (idx >= len - 64) continue;
      const g = 0.55 * Math.pow(0.68, k) * (rng.float() < 0.5 ? -1 : 1);
      // Slaps are band-limited: a street echo is mid-heavy, never a click.
      let s1 = 0, s2 = 0;
      for (let s = 0; s < 400 && idx + s < len; s++) {
        const x = rng.signed() * Math.exp(-s / 90);
        s1 += 0.35 * (x - s1);
        s2 += 0.35 * (s1 - s2);
        d[idx + s] += g * s2 * 3.2;
      }
    }
  }

  normalise(buf, 0.42);
  return buf;
}

/** Peak-normalise both channels together to `target`. */
function normalise(buf, target) {
  let peak = 1e-9;
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < d.length; i++) {
      const a = Math.abs(d[i]);
      if (a > peak) peak = a;
    }
  }
  const g = target / peak;
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < d.length; i++) d[i] *= g;
  }
}
