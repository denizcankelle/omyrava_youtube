/**
 * Tibet canagi (singing bowl) sentezi: SoundFont'ta iyi bir canak sesi olmadigi icin toplamali
 * sentezle uretilir. Bir canak = birkac uyumsuz kismi ses (1 : 2.71 : 5.15), her biri cok hafif
 * akortsuz ciftler halinde (yavas "vuvv" dalgalanmasi), yumusak tokmak ataği ve uzun sonum.
 * Kulagi yormamasi icin: temel sesler 130–330 Hz, tiz kismi sesler cok kisik, sert atak yok.
 */
import { rng } from "./synth";

export interface BowlPartial {
  f: number;
  amp: number;
  /** Sonum zaman sabiti (sn). */
  tau: number;
}

export interface BowlStrike {
  t: number;
  partials: BowlPartial[];
  /** 0 = sol, 1 = sag. */
  pan: number;
  /** Atak suresi (sn): tokmak 0.08, kenar surtme ("singing") 6–9. */
  attack: number;
}

export interface BowlScore {
  strikes: BowlStrike[];
  /** Surekli, cok hafif alt zemin (kok ve besli). */
  drone: { f: number; amp: number; lfoSec: number }[];
  description: string;
}

const RATIOS = [1, 2.71, 5.15];
const AMPS = [1, 0.32, 0.08];
const TAUS = [1, 0.55, 0.3];
/** Majör pentatonik (yarim ton): canaklar birbiriyle hep uyumlu. */
const PENTA = [0, 2, 4, 7, 9, 12, 14];

export function bowlScore(seed: number, durationSec: number): BowlScore {
  const r = rng(seed * 13 + 5);
  const between = (a: number, b: number) => a + r() * (b - a);
  // Kok: C3–F3 arasi
  const rootMidi = 48 + Math.floor(r() * 6);
  const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
  const strikes: BowlStrike[] = [];
  const bowl = (t: number, semis: number, level: number, attack: number) => {
    const f0 = hz(rootMidi + semis);
    const tau = between(7, 11) * (attack > 1 ? 1.2 : 1);
    const partials: BowlPartial[] = [];
    RATIOS.forEach((ratio, i) => {
      const f = f0 * ratio * (1 + (r() - 0.5) * 0.004);
      if (f > 2600) return;
      // Akortsuz cift: 0.3–1.1 Hz fark -> yavas dalgalanma
      const beat = between(0.3, 1.1);
      const a = level * AMPS[i] * (attack > 1 ? (i === 0 ? 1 : 0.4) : 1);
      partials.push({ f: f - beat / 2, amp: a * 0.5, tau: tau * TAUS[i] });
      partials.push({ f: f + beat / 2, amp: a * 0.5, tau: tau * TAUS[i] });
    });
    strikes.push({ t, partials, pan: between(0.3, 0.7), attack });
  };
  let t = 2;
  let last = -1;
  while (t < durationSec - 28) {
    let deg = Math.floor(r() * PENTA.length);
    if (deg === last) deg = (deg + 2) % PENTA.length;
    last = deg;
    const sing = r() < 0.18;
    bowl(t, PENTA[deg], between(0.55, 0.8), sing ? between(6, 9) : 0.08);
    // Bazen ikinci canak: uyumlu aralikla, biraz sonra ve daha hafif
    if (!sing && r() < 0.35)
      bowl(t + between(2.5, 5), PENTA[(deg + 2) % PENTA.length], between(0.35, 0.5), 0.08);
    t += between(10, 17) + (sing ? 6 : 0);
  }
  const f0 = hz(rootMidi - 12);
  return {
    strikes,
    drone: [
      { f: f0, amp: 0.05, lfoSec: between(23, 37) },
      { f: f0 * 1.5, amp: 0.03, lfoSec: between(29, 43) },
      { f: f0 * 2, amp: 0.025, lfoSec: between(17, 31) },
    ],
    description: `Tibet çanakları: ${strikes.length} vuruş, kök ${f0.toFixed(0) /* Hz */} Hz zemin`,
  };
}

/** Skorun [pos, pos+n) orneklerini L/R tamponlarina yazar (sr: ornekleme hizi). */
export function renderBowls(
  score: BowlScore,
  sr: number,
  pos: number,
  n: number,
  L: Float32Array,
  R: Float32Array,
  durationSec: number,
) {
  const t0 = pos / sr;
  const t1 = (pos + n) / sr;
  const TWO_PI = 2 * Math.PI;
  for (const d of score.drone) {
    for (let i = 0; i < n; i++) {
      const t = t0 + i / sr;
      const env = 0.6 + 0.4 * Math.sin((TWO_PI * t) / d.lfoSec);
      const v = d.amp * env * Math.sin(TWO_PI * d.f * t);
      L[i] += v;
      R[i] += v;
    }
  }
  for (const s of score.strikes) {
    if (s.t >= t1) continue;
    const maxTau = Math.max(...s.partials.map((p) => p.tau));
    if (s.t + s.attack + maxTau * 7 < t0) continue;
    const gl = Math.cos((s.pan * Math.PI) / 2);
    const gr = Math.sin((s.pan * Math.PI) / 2);
    const start = Math.max(0, Math.ceil((s.t - t0) * sr));
    for (const p of s.partials) {
      const w = TWO_PI * p.f;
      for (let i = start; i < n; i++) {
        const x = t0 + i / sr - s.t;
        // Yumusak atak (yarim kosinus), sonra ustel sonum
        const a = x < s.attack ? 0.5 - 0.5 * Math.cos((Math.PI * x) / s.attack) : 1;
        const dec = Math.exp(-Math.max(0, x - s.attack * 0.5) / p.tau);
        const v = p.amp * a * dec * Math.sin(w * x);
        L[i] += v * gl;
        R[i] += v * gr;
      }
    }
  }
  // Basta ve sonda yumusak giris/cikis; genel seviye payi
  for (let i = 0; i < n; i++) {
    const t = t0 + i / sr;
    const fade = Math.min(1, t / 3, Math.max(0, (durationSec - t) / 6));
    L[i] *= 0.5 * fade;
    R[i] *= 0.5 * fade;
  }
}
