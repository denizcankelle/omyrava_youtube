/** Kategoriye gore otomatik uretim tarifleri (yapay zekasiz). */
import type { MusicStyle } from "./composer";
import type { SynthPreset } from "./synth";
import type { VisualPreset } from "./visual";

type Category =
  | "deep_sleep"
  | "rain"
  | "meditation"
  | "cosmic"
  | "piano"
  | "piano_violin"
  | "nordic"
  | "strings"
  | "ocean"
  | "lofi"
  | "dark_blues"
  | "singing_bowls"
  | "healing_432"
  | "healing_528"
  | "med_flute"
  | "handpan"
  | "harp"
  | "oud_trio"
  | "baglama_kaval";

export interface Recipe {
  /** Uretilecek ses parcalari (her biri farkli seed): sentez sesi veya besteci muzigi. */
  tracks: ({ preset: SynthPreset; minutes: number } | { music: MusicStyle; minutes: number })[];
  /** Playlist bicimi: parca adlari + aciklamada zaman damgali liste (YouTube bolumleri). */
  playlist?: boolean;
  /** Parcalar arasi capraz gecis (sn); varsayilan 20. Playlist turlerinde kisa. */
  crossfadeSec?: number;
  /** Tum sure boyunca altta calan katman. */
  bed?: { preset: SynthPreset; minutes: number; db: number };
  visual: VisualPreset;
  /** Metaveri sablonu icin kategori (piyano yokken meditasyon). */
  metaCategory: Category;
  thumb: { en: string; tr: string };
  note?: string;
}

const rep = (preset: SynthPreset, n: number, minutes = 15) =>
  Array.from({ length: n }, () => ({ preset, minutes }));
const music = (style: MusicStyle, n: number, minutes = 15) =>
  Array.from({ length: n }, () => ({ music: style, minutes }));

export const RECIPES: Record<Category, Recipe> = {
  deep_sleep: {
    // Derin ambient: melodi yok; 2–3 ses 15–30 sn'de yukselip kaybolarak birbirine karisir.
    // Tek uzun parca: farkli tonalitelerin capraz gecisi olmaz.
    tracks: [{ preset: "deep_ambient", minutes: 45 }],
    visual: "night_sky",
    metaCategory: "deep_sleep",
    thumb: { en: "DEEP SLEEP", tr: "DERİN UYKU" },
  },
  rain: {
    // Camin arkasindan esit yagmur; altta kadife sicak ambient (akorlar 30–60 sn'de degisir).
    tracks: rep("rain_glass", 3),
    bed: { preset: "ambient_warm", minutes: 15, db: -9 },
    visual: "rain_window",
    metaCategory: "rain",
    thumb: { en: "RAIN & AMBIENT", tr: "YAĞMUR & AMBİYANS" },
  },
  meditation: {
    tracks: rep("pad", 4),
    visual: "mist",
    metaCategory: "meditation",
    thumb: { en: "MEDITATION", tr: "MEDİTASYON" },
  },
  // Meditasyon turleri (arastirma: docs/meditasyon.md). Hepsi vurussuz, yavas, orta-alt perdede.
  singing_bowls: {
    tracks: music("singing_bowls", 3),
    visual: "mist",
    metaCategory: "singing_bowls",
    thumb: { en: "SINGING BOWLS", tr: "TİBET ÇANAKLARI" },
  },
  healing_432: {
    tracks: music("healing_432", 3),
    visual: "starry_sky",
    metaCategory: "healing_432",
    thumb: { en: "432 Hz", tr: "432 Hz" },
  },
  healing_528: {
    tracks: music("healing_528", 3),
    visual: "aurora",
    metaCategory: "healing_528",
    thumb: { en: "528 Hz", tr: "528 Hz" },
  },
  med_flute: {
    tracks: music("med_flute", 3),
    visual: "mist",
    metaCategory: "med_flute",
    thumb: { en: "MEDITATION FLUTE", tr: "MEDİTASYON FLÜTÜ" },
  },
  handpan: {
    tracks: music("handpan", 3),
    visual: "mist",
    metaCategory: "handpan",
    thumb: { en: "CALM HANDPAN", tr: "SAKİN HANDPAN" },
  },
  harp: {
    tracks: music("harp", 3),
    visual: "starry_sky",
    metaCategory: "harp",
    thumb: { en: "GENTLE HARP", tr: "SAKİN ARP" },
  },
  oud_trio: {
    // Uc saz, vurmali yok; 10'ar dakikalik parcalar yumusak gecisle baglanir
    tracks: music("oud_trio", 4, 10),
    crossfadeSec: 8,
    visual: "night_sky",
    metaCategory: "oud_trio",
    thumb: { en: "OUD & TANBUR", tr: "UD & TAMBUR" },
  },
  baglama_kaval: {
    tracks: music("baglama_kaval", 4, 10),
    crossfadeSec: 8,
    visual: "mist",
    metaCategory: "baglama_kaval",
    thumb: { en: "BAGLAMA & KAVAL", tr: "BAĞLAMA & KAVAL" },
  },
  cosmic: {
    tracks: [...music("deep_sleep", 2), ...rep("drone", 1)],
    visual: "starry_sky",
    metaCategory: "cosmic",
    thumb: { en: "COSMIC SLEEP", tr: "KOZMİK UYKU" },
  },
  piano: {
    // Kece piyano: 4–8 sn'de bir tek nota/iki notali motif. Yagmur katmani yok (kullanici istemiyor).
    tracks: music("felt_piano", 3),
    visual: "mist",
    metaCategory: "piano",
    thumb: { en: "SOFT PIANO", tr: "YUMUŞAK PİYANO" },
  },
  piano_violin: {
    tracks: music("piano_violin", 3),
    visual: "mist",
    metaCategory: "piano_violin",
    thumb: { en: "ROMANTIC PIANO", tr: "ROMANTİK PİYANO" },
  },
  nordic: {
    // Iki ritüel dark-folk parcasi (drone, kalp atisi davul, sozsuz kadin vokali) + bir ambient
    tracks: [...music("nordic_ritual", 2), ...music("nordic", 1)],
    playlist: true,
    bed: { preset: "wind", minutes: 15, db: -24 },
    visual: "aurora",
    metaCategory: "nordic",
    thumb: { en: "NORDIC AMBIENT", tr: "İSKANDİNAV AMBİYANS" },
  },
  strings: {
    tracks: music("strings", 3),
    visual: "starry_sky",
    metaCategory: "strings",
    thumb: { en: "WARM STRINGS", tr: "SICAK YAYLILAR" },
  },
  ocean: {
    // Uzak, kucuk dalgalar (8–15 sn); altta sabit ve sicak ambient.
    tracks: rep("waves_soft", 3),
    bed: { preset: "ambient_warm", minutes: 15, db: -10 },
    visual: "mist",
    metaCategory: "ocean",
    thumb: { en: "OCEAN WAVES", tr: "OKYANUS DALGALARI" },
  },
  lofi: {
    // Davulsuz lo-fi; plak dokusu tekil patlama duyulmayacak kadar geride.
    tracks: music("lofi", 4, 12),
    crossfadeSec: 8,
    playlist: true,
    bed: { preset: "vinyl_hiss", minutes: 15, db: -30 },
    visual: "night_sky",
    metaCategory: "lofi",
    thumb: { en: "LO-FI NO DRUMS", tr: "DAVULSUZ LO-FI" },
  },
  dark_blues: {
    // Playlist bicimi: 10'ar dakikalik 6 parca, parcalar arasi kisa gecis
    tracks: music("dark_blues", 6, 10),
    crossfadeSec: 4,
    playlist: true,
    visual: "rain_window",
    metaCategory: "dark_blues",
    thumb: { en: "DARK BLUES", tr: "DARK BLUES" },
  },
};

export function thumbText(recipe: Recipe, durationSec: number, lang: "en" | "tr"): string {
  const h = Math.round((durationSec / 3600) * 10) / 10;
  const top = lang === "en" ? `${h} HOUR${h === 1 ? "" : "S"}` : `${h} SAAT`;
  return `${top}\n${recipe.thumb[lang]}`;
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 900_000) + 100_000;
}
