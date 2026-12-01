/**
 * Ses rahatlik denetimi (docs/ses-kurallari.md): kulagi yoran iki bolge olculur ve sinir
 * asilirsa otomatik yumusatilir.
 *  - "sertlik": 2–5 kHz bandinin toplam sese orani (kulagin en duyarli oldugu bolge)
 *  - "tizlik": 6 kHz ustunun toplam sese orani (hisirti, parlaklik)
 * Arastirma: uyku muzigini ayiran en guclu ozellik dusuk parlakliktir (Kirk & Timmers 2024).
 */
export type ComfortClass = "sleep" | "nature" | "listen";

export interface ComfortLimits {
  /** 2–5 kHz bandi, toplam seviyeye gore en fazla (dB). */
  presence: number;
  /** 6 kHz ustu, toplam seviyeye gore en fazla (dB). */
  air: number;
  /** 200 Hz alti, toplam seviyeye gore en fazla (dB): agir, vuran bas. */
  bass: number;
}

/** Olculen mevcut iyi ornekler (kece piyano, derin uyku) referans alinarak belirlendi. */
export const COMFORT_LIMITS: Record<ComfortClass, ComfortLimits> = {
  // Tonal uyku muzigi: en koyu
  sleep: { presence: -18, air: -30, bass: -6 },
  // Yagmur/dalga iceren: gurultu dogasi geregi daha genis bantli, ama "kahverengi" karakterde
  // Dalga sesi dogasi geregi alt agirliklidir
  nature: { presence: -13, air: -21, bass: -2.5 },
  // Dinleme turleri (lo-fi, nordic, dark blues)
  listen: { presence: -15, air: -24, bass: -4 },
};

const CLASS_OF: Record<string, ComfortClass> = {
  deep_sleep: "sleep",
  meditation: "sleep",
  cosmic: "sleep",
  piano_violin: "sleep",
  strings: "sleep",
  felt_piano: "sleep",
  singing_bowls: "sleep",
  healing_432: "sleep",
  healing_528: "sleep",
  med_flute: "sleep",
  handpan: "sleep",
  harp: "sleep",
  rain: "nature",
  ocean: "nature",
  piano: "sleep",
  lofi: "listen",
  nordic: "listen",
  nordic_ritual: "listen",
  dark_blues: "listen",
  oud_trio: "listen",
  baglama_kaval: "listen",
};

export function comfortClass(categoryOrStyle: string): ComfortClass {
  return CLASS_OF[categoryOrStyle] ?? "sleep";
}

export interface ComfortMetrics {
  /** Toplam ortalama seviye (dBFS). */
  full: number;
  /** 2–5 kHz bandinin toplama orani (dB, negatif). */
  presence: number;
  /** 6 kHz ustunun toplama orani (dB, negatif). */
  air: number;
  /** 200 Hz altinin toplama orani (dB, negatif); eski kayitlarda yok. */
  bass?: number;
}

export interface ComfortResult extends ComfortMetrics {
  cls: ComfortClass;
  limits: ComfortLimits;
  ok: boolean;
}

/** Olcum icin filtre grafigi; `pre` verilirse once o zincir uygulanir. */
export function comfortGraph(pre?: string): string {
  const head = pre ? `[0:a]${pre},asplit=4[a][b][c][d]` : "[0:a]asplit=4[a][b][c][d]";
  return (
    `${head};[a]volumedetect[o1];` +
    "[b]highpass=f=2000:p=2,lowpass=f=5000:p=2,volumedetect[o2];" +
    "[c]highpass=f=6000:p=2,volumedetect[o3];" +
    "[d]lowpass=f=200:p=2,volumedetect[o4]"
  );
}

export function comfortArgs(input: string, pre?: string): string[] {
  return [
    "-hide_banner",
    "-nostats",
    "-i",
    input,
    "-vn",
    "-filter_complex",
    comfortGraph(pre),
    "-map",
    "[o1]",
    "-f",
    "null",
    "-",
    "-map",
    "[o2]",
    "-f",
    "null",
    "-",
    "-map",
    "[o3]",
    "-f",
    "null",
    "-",
    "-map",
    "[o4]",
    "-f",
    "null",
    "-",
  ];
}

/** FFmpeg ciktisindan uc volumedetect ortalamasini (filtre sirasina gore) okur. */
export function parseComfort(stderr: string): ComfortMetrics | null {
  const found = new Map<number, number>();
  const re = /Parsed_volumedetect_(\d+)[^\n]*mean_volume:\s*(-?[\d.]+|-inf)\s*dB/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(stderr))) found.set(Number(m[1]), m[2] === "-inf" ? -120 : Number(m[2]));
  const v = [...found.entries()].sort((x, y) => x[0] - y[0]).map((e) => e[1]);
  if ((v.length !== 3 && v.length !== 4) || v[0] <= -90) return null;
  const r = (x: number) => Math.round(x * 10) / 10;
  const out: ComfortMetrics = { full: r(v[0]), presence: r(v[1] - v[0]), air: r(v[2] - v[0]) };
  if (v.length === 4) out.bass = r(v[3] - v[0]);
  return out;
}

export function evaluateComfort(m: ComfortMetrics, cls: ComfortClass): ComfortResult {
  const limits = COMFORT_LIMITS[cls];
  // 0.5 dB olcum payi
  const ok =
    m.presence <= limits.presence + 0.5 &&
    m.air <= limits.air + 0.5 &&
    (m.bass === undefined || m.bass <= limits.bass + 0.5);
  return { ...m, cls, limits, ok };
}

/**
 * Siniri asan bolgeler icin duzeltici EQ. Genis ve yumusak egriler kullanilir (dar centik
 * yapay duyulur). Bos dizi = duzeltme gerekmez.
 */
export function comfortFix(m: ComfortMetrics, cls: ComfortClass): string[] {
  const l = COMFORT_LIMITS[cls];
  const out: string[] = [];
  const over = (x: number, max: number) => Math.min(max, Math.ceil((x + 1) * 2) / 2);
  const p = m.presence - l.presence;
  const a = m.air - l.air;
  // Genis can egrisi band ortalamasini kazancin ~%70'i kadar dusurur: payi buna gore buyut
  if (p > 0) out.push(`equalizer=f=3200:t=o:w=1.4:g=-${over(p * 1.4, 10)}`);
  // Sertlik kesimi tizi de bir miktar indirir; kalan fark icin raf filtresi
  const aLeft = a - (p > 0 ? Math.min(p, 3) * 0.3 : 0);
  if (aLeft > 0) out.push(`highshelf=f=6000:g=-${over(aLeft * 1.2, 14)}`);
  // Agir bas: alt raf kesimi (yetmezse sonraki turda yeniden olculup eklenir)
  const b = (m.bass ?? -99) - l.bass;
  if (b > 0) out.push(`bass=g=-${over(b * 1.2, 12)}:f=180:w=0.7`);
  return out;
}

export function comfortSummary(c: ComfortResult): string {
  const bass = c.bass !== undefined ? `, bas ${c.bass} dB (en çok ${c.limits.bass})` : "";
  return `sertlik ${c.presence} dB (en çok ${c.limits.presence}), tizlik ${c.air} dB (en çok ${c.limits.air})${bass}`;
}
