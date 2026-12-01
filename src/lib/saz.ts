/**
 * Baglama (saz) sesi: fiziksel modelleme (Karplus-Strong tel modeli). Ses bankasindaki celik
 * telli gitar baglamaya benzemedigi icin saz burada dogrudan sentezlenir:
 *  - her perde cift tel (birkac cent akortsuz) + pes perdelerde oktav ustu ince tel (bam/zil
 *    takimi hissi): sazin kendine has "cift sesli", genizden tinisi
 *  - tezene: kisa, parlak ama sert olmayan vurus; tel esige yakin cekilir (ince, tok degil)
 *  - kucuk govde: sustain kisa (1–2 sn), govde rezonanslari 350 Hz ve 1.1 kHz civarinda
 * Notalar bestecinin MIDI olaylarindan (kanal 0 ve 1; perde bukme = koma perdeler) alinir.
 */
import type { MusicEvent } from "./composer";
import { rng } from "./synth";

export interface SazNote {
  t: number;
  /** Kesirli MIDI perdesi (koma perdeler dahil). */
  pitch: number;
  vel: number;
  dur: number;
}

/**
 * Olaylardan saz notalarini ayirir. `channels`: saz kanallari; `drop`: tamamen atilacak
 * kanallar (SoundFont'taki oktav cift teli). Geri kalan olaylar SoundFont'a gider.
 */
export function splitSazEvents(
  events: MusicEvent[],
  channels: number[],
  drop: number[] = [],
): { notes: SazNote[]; rest: MusicEvent[] } {
  const notes: SazNote[] = [];
  const rest: MusicEvent[] = [];
  const bend = new Map<number, number>();
  const open = new Map<string, SazNote>();
  for (const e of events) {
    if (drop.includes(e.ch)) continue;
    if (!channels.includes(e.ch)) {
      rest.push(e);
      continue;
    }
    if (e.type === "bend")
      bend.set(e.ch, ((e.value - 8192) / 4096) * 1); // +-2 yarim ton araligi
    else if (e.type === "on") {
      const n: SazNote = { t: e.t, pitch: e.note + (bend.get(e.ch) ?? 0), vel: e.vel, dur: 4 };
      notes.push(n);
      open.set(`${e.ch}:${e.note}`, n);
    } else if (e.type === "off") {
      const n = open.get(`${e.ch}:${e.note}`);
      if (n) {
        n.dur = Math.max(0.05, e.t - n.t);
        open.delete(`${e.ch}:${e.note}`);
      }
    }
  }
  notes.sort((a, b) => a.t - b.t);
  return { notes, rest };
}

interface StringVoice {
  buf: Float32Array;
  idx: number;
  frac: number;
  prev: number;
  /** Periyot basina kazanc (calarken / susturulurken). */
  g: number;
  gRel: number;
  start: number; // ornek
  off: number; // ornek: bu noktadan sonra hizli sonum
  end: number; // ornek: ses tamamen biter
  panL: number;
  panR: number;
  /** Telin perdesi: ayni tele yeni vurus gelince onceki titresim sondurulur. */
  pitch: number;
}

class Biquad {
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;
  private b0: number;
  private b2: number;
  private a1: number;
  private a2: number;
  /** Bant geciren (sabit tepe kazanci). */
  constructor(sr: number, f: number, q: number) {
    const w = (2 * Math.PI * f) / sr;
    const alpha = Math.sin(w) / (2 * q);
    const a0 = 1 + alpha;
    this.b0 = alpha / a0;
    this.b2 = -alpha / a0;
    this.a1 = (-2 * Math.cos(w)) / a0;
    this.a2 = (1 - alpha) / a0;
  }
  run(x: number): number {
    const y = this.b0 * x + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

export class SazSynth {
  private next = 0;
  private voices: StringVoice[] = [];
  private r: () => number;
  private body: Biquad[][];
  private hp = [0, 0];
  private hpPrev = [0, 0];
  private lp = [0, 0];

  constructor(
    private sr: number,
    private notes: SazNote[],
    seed: number,
    private gain = 1.0,
  ) {
    this.r = rng(seed * 31 + 7);
    this.body = [0, 1].map(() => [new Biquad(sr, 350, 2.2), new Biquad(sr, 1100, 2.5)]);
  }

  private pluck(n: SazNote, pitch: number, level: number, delaySec: number, pan: number) {
    const f = 440 * Math.pow(2, (pitch - 69) / 12);
    const period = this.sr / f;
    const len = Math.floor(period);
    if (len < 8) return;
    const buf = new Float32Array(len + 1);
    // Tezene vurusu: gurultu, hiza gore parlaklik; tel esige yakin (1/7) cekilir
    const bright = 0.16 + 0.22 * (n.vel / 127);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      lp += bright * (this.r() * 2 - 1 - lp);
      buf[i] = lp;
    }
    const pick = Math.max(1, Math.floor(len / 7));
    for (let i = len - 1; i >= pick; i--) buf[i] -= buf[i - pick];
    let peak = 1e-6;
    for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(buf[i]));
    const amp = (level * (0.35 + 0.65 * (n.vel / 127))) / peak;
    for (let i = 0; i < len; i++) buf[i] *= amp;
    // Sonum: pes teller ~2 sn, tiz teller ~1.1 sn (kucuk govde); susturunca 0.2 sn
    const t60 = Math.max(1.0, 2.3 - (pitch - 45) * 0.035);
    const start = Math.round((n.t + delaySec) * this.sr);
    // Tezene ayni tele yeniden vurunca onceki titresim kesilir (ust uste binip ugultu yapmaz)
    for (const v of this.voices)
      if (Math.abs(v.pitch - pitch) < 0.02 && v.off > start) {
        v.off = start;
        v.end = Math.min(v.end, start + Math.round(0.08 * this.sr));
        v.gRel = Math.pow(10, -3 / (440 * Math.pow(2, (v.pitch - 69) / 12) * 0.05));
      }
    this.voices.push({
      buf,
      idx: 0,
      frac: period - len,
      prev: 0,
      g: Math.pow(10, -3 / (f * t60)),
      gRel: Math.pow(10, -3 / (f * 0.22)),
      start,
      off: start + Math.round(Math.max(n.dur, 0.12) * this.sr),
      end: start + Math.round((Math.max(n.dur, 0.12) + 0.6) * this.sr),
      panL: Math.cos((pan * Math.PI) / 2),
      panR: Math.sin((pan * Math.PI) / 2),
      pitch,
    });
  }

  private trigger(n: SazNote) {
    // Akortsuzluk notaya gore sabit (ayni tel hep ayni perdede): tezene tekrarinda tel degismez
    const det = 0.04;
    // Cift tel (ayni perde, hafif akortsuz); ikinci tel tezeneden 5 ms sonra
    this.pluck(n, n.pitch - det / 2, 0.5, 0, 0.44);
    this.pluck(n, n.pitch + det / 2, 0.45, 0.005, 0.56);
    // Pes perdelerde oktav ustu ince tel
    if (n.pitch < 62) this.pluck(n, n.pitch + 12 + det, 0.2, 0.009, 0.5);
  }

  /** [pos, pos+n) orneklerini L/R tamponlarina EKLER. */
  render(pos: number, n: number, L: Float32Array, R: Float32Array) {
    const endPos = pos + n;
    while (this.next < this.notes.length && this.notes[this.next].t * this.sr < endPos)
      this.trigger(this.notes[this.next++]);
    const dryL = new Float32Array(n);
    const dryR = new Float32Array(n);
    for (const v of this.voices) {
      const len = v.buf.length - 1;
      const from = Math.max(0, v.start - pos);
      const to = Math.min(n, v.end - pos);
      for (let i = from; i < to; i++) {
        const a = v.buf[v.idx];
        const b = v.buf[(v.idx + 1) % len];
        // Kesirli gecikme (dogrusal ara deger) + iki ornek ortalamasi: tel kaybi
        const out = a + v.frac * (b - a);
        const g = pos + i >= v.off ? v.gRel : v.g;
        const y = g * 0.5 * (out + v.prev);
        v.prev = out;
        v.buf[v.idx] = y;
        v.idx = (v.idx + 1) % len;
        dryL[i] += out * v.panL;
        dryR[i] += out * v.panR;
      }
    }
    this.voices = this.voices.filter((v) => v.end > endPos);
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 2; c++) {
        const x = c === 0 ? dryL[i] : dryR[i];
        // Govde: iki rezonans + kuru tel sesi; 110 Hz altini at (kucuk govdede bas yok)
        const y = 0.7 * x + 1.5 * this.body[c][0].run(x) + 0.55 * this.body[c][1].run(x);
        this.hp[c] = 0.985 * (this.hp[c] + y - this.hpPrev[c]);
        this.hpPrev[c] = y;
        // Tel cizirtisini yumusat (~3.4 kHz tek kutuplu alcak geciren)
        this.lp[c] += 0.36 * (this.hp[c] - this.lp[c]);
        const o = this.gain * this.lp[c];
        if (c === 0) L[i] += o;
        else R[i] += o;
      }
    }
  }
}
