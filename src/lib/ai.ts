/**
 * Yerel yapay zeka muzigi (Stable Audio 3). Durum dosyasi, istem (prompt) bankasi ve
 * uzun parcalar icin bolum plani.
 */
import fs from "node:fs";
import path from "node:path";
import { rng } from "./synth";

export interface AiStatus {
  ready: boolean;
  model?: string;
  error?: string;
  checked_at?: string;
  check?: Record<string, unknown>;
}

export function readAiStatus(aiDir: string): AiStatus | null {
  try {
    return JSON.parse(fs.readFileSync(path.join(aiDir, "ai-durum.json"), "utf8")) as AiStatus;
  } catch {
    return null;
  }
}

export function isAiReady(aiDir: string, aiPython: string): boolean {
  const s = readAiStatus(aiDir);
  return Boolean(s?.ready && fs.existsSync(aiPython));
}

export const AI_STYLES = {
  nordic: { label: "İskandinav / Viking (yapay zekâ)" },
  piano: { label: "Solo piyano (yapay zekâ)" },
  piano_violin: { label: "Romantik piyano (yapay zekâ)" },
  strings: { label: "Yaylılar ve çello (yapay zekâ)" },
  meditation: { label: "Meditasyon ambiyansı (yapay zekâ)" },
  deep_sleep: { label: "Derin uyku ambiyansı (yapay zekâ)" },
  cosmic: { label: "Kozmik ambiyans (yapay zekâ)" },
  lofi: { label: "Davulsuz lo-fi (yapay zekâ)" },
  dark_blues: { label: "Dark blues (yapay zekâ)" },
  baglama_kaval: { label: "Bağlama ve kaval, uzun hava (yapay zekâ)" },
  oud_trio: { label: "Ud, tambur, gitar ve def (yapay zekâ)" },
} as const;

export type AiStyle = keyof typeof AI_STYLES;

const BASE = "TrackType: Music, VocalType: Instrumental.";

/** Her stil icin birden fazla istem; bolumler arasinda donusumlu kullanilir (cesitlilik). */
const PROMPTS: Record<
  AiStyle,
  { prompts: string[]; negative: string; bpm: [number, number]; base?: string }
> = {
  baglama_kaval: {
    prompts: [
      "Traditional Turkish folk instrumental from eastern Anatolia, uzun hava style in free rhythm. A solo baglama (saz, long-necked lute with metal strings) opens with flowing tremolo picking, then a breathy kaval (end-blown shepherd flute) answers with long mournful phrases. Soft nylon guitar arpeggios far in the background. Lament, deep, sorrowful and dignified, natural acoustic recording, warm room.",
      "Anatolian lament (agit) for baglama saz and kaval flute. The saz plays continuous fluent tezene strokes in Huseyni makam, never stopping; the kaval enters between the saz phrases with slow ornamented melodies that descend to the tonic. Gentle acoustic guitar underneath. Slow, free rhythm, emotional, intimate, authentic Turkish folk, no percussion.",
      "Slow Kurdish and Turkish folk instrumental from southeastern Anatolia: expressive baglama with masterful fast picking over a drone string, answered by a solo kaval with long sustained notes and vibrato. Quiet fingerpicked guitar in the background. Hicaz makam, mournful uzun hava, warm and close acoustic sound.",
    ],
    negative:
      "vocals, singing, lyrics, drums, percussion, electronic, synthesizer, pop, electric guitar, fast dance rhythm, harsh, shrill, distorted",
    bpm: [56, 66],
  },
  oud_trio: {
    prompts: [
      "Calm Turkish classical instrumental: a warm oud plays slow low-register phrases, a tanbur answers with long bright notes, soft nylon guitar accompaniment and a very gentle frame drum (def) in a slow duyek rhythm. Nihavend makam, peaceful, intimate, natural acoustic recording in a small wooden room.",
      "Slow, soothing Ottoman-style instrumental for oud, tanbur and classical guitar with a quiet def. Call and response between oud and tanbur, unhurried, warm and nostalgic, Huseyni makam, late evening mood.",
    ],
    negative:
      "vocals, singing, lyrics, electronic, synthesizer, pop, loud drums, fast tempo, harsh, shrill, distorted",
    bpm: [54, 64],
  },
  nordic: {
    // Sozsuz ilahi ve vokal dokulari istendigi icin "Instrumental" etiketi kullanilmaz
    base: "TrackType: Music.",
    prompts: [
      "Ancient Nordic Viking-inspired dark folk ambient music. Deep resonant tagelharpa drone and a traditional Scandinavian lyre, slow powerful frame drums, haunting wooden flute, distant ceremonial horns, deep wordless male ritual chanting, ethereal female vocal textures. Cold ocean winds and a crackling fire, mystical ancient Scandinavian atmosphere, cinematic but organic acoustic sound, hypnotic repetitive rhythm, minor modal melody, spacious natural reverb, immersive and emotional.",
      "Dark Nordic folk ritual: a bowed tagelharpa plays a hypnotic repeating minor modal figure over a low drone, deep slow frame drums like a heartbeat, a low male choir humming wordless chants, a distant lur horn call across a misty fjord. Wind in a pine forest, far thunder, organic acoustic instruments, wide natural reverb, solemn and powerful.",
      "Viking ambient at night by the fire: soft Scandinavian lyre arpeggios, sustained tagelharpa, long ethereal wordless female vocals with echo, quiet deep male chant underneath, sparse heavy ritual drums, haunting wooden flute answers. Crackling fire, cold sea wind, ancient and mystical, slow and hypnotic, no sudden changes.",
      "Slow Norse war chant atmosphere: strong but calm frame drums and deep skin drums on a steady pulse, a group of deep male voices chanting wordless syllables in unison, tagelharpa and bowed lyre drone, ceremonial horns far away, whispers and wind. Misty forest before a storm, organic, cinematic, minor mode, spacious reverb.",
    ],
    negative:
      "lyrics, english words, rap, pop, modern, electronic beat, synthesizer, synth bass, guitar, electric guitar, piano, metal, fast tempo, sudden transitions, harsh, shrill, distorted",
    bpm: [58, 72],
  },
  piano: {
    prompts: [
      "Solo felt piano with a soft muffled touch, single notes and short two-note phrases in the low and middle register, long pauses between them, gentle reverb. No clear melody, minimal and calm, for sleep.",
      "Minimal felt piano ambient: sparse, round and warm notes every few seconds, soft sustain pedal, quiet dynamics, lots of space and silence between notes.",
      "Intimate muted piano, slow and minimal, a few soft low notes that ring out and fade, close and warm, very gentle, no melody, peaceful night.",
    ],
    negative:
      "drums, percussion, vocals, strings, bass, melody, fast, loud, bright, hammer, harsh, staccato, distorted",
    bpm: [50, 60],
  },
  piano_violin: {
    prompts: [
      "Romantic neo-classical solo piano. Flowing soft arpeggios in the left hand and a tender singing melody in the right, warm grand piano, gentle sustain pedal, intimate hall reverb. Emotional, calm and soothing.",
      "Slow lyrical solo piano ballad, a heartfelt melody over quiet broken chords, warm and close, very gentle dynamics, peaceful evening mood.",
      "Cinematic but intimate solo grand piano, slow tempo, hopeful and healing atmosphere, soft touch, long resonant notes.",
    ],
    negative:
      "violin, strings, cello, orchestra, drums, percussion, vocals, electronic, fast, loud, bright, harsh, distorted",
    bpm: [58, 68],
  },
  strings: {
    prompts: [
      "Slow adagio for warm string orchestra and solo cello. Lush sustained chords, a deep expressive cello melody, soft dynamics. Calm, cinematic and peaceful.",
      "Gentle chamber strings, warm violas and cellos, long breathing phrases, tender and consoling mood, soft hall reverb.",
      "Ambient orchestral strings with slow swells and a solo cello theme, serene and comforting, like a quiet evening.",
    ],
    negative: "drums, percussion, vocals, brass, fast, loud, harsh, distorted",
    bpm: [50, 60],
  },
  meditation: {
    prompts: [
      "Calm meditation ambient with soft synth pads, gentle singing bowl tones and slow evolving textures. Peaceful, airy and grounding.",
      "Spacious ambient drone with warm pads, soft distant piano notes and subtle nature ambience. Very slow, serene and restful.",
      "Healing-ambient style soundscape with soft pads, light chimes and slow breathing dynamics, tranquil and spacious.",
    ],
    negative: "drums, percussion, vocals, beat, fast, loud, harsh, distorted",
    bpm: [50, 62],
  },
  deep_sleep: {
    prompts: [
      "Deep ambient drone, warm low and mid tones that slowly rise and fade over many seconds, two or three tones gently blending, soft misty texture, full but not boomy bass, very little brightness, no melody, no rhythm.",
      "Slow evolving dark ambient pad, long sustained warm tones crossfading into each other, hazy and calm, low-mid focused, no percussion, no melody, very steady volume.",
      "Minimal sleep drone: soft warm sine-like tones and a gentle low foundation, slowly breathing swells, foggy and peaceful, no high frequencies, no beat.",
    ],
    negative:
      "drums, percussion, beat, melody, vocals, noise, hiss, bright, shimmer, harsh, distorted, fast, loud",
    bpm: [40, 50],
  },
  cosmic: {
    prompts: [
      "Cosmic space ambient with slow evolving warm pads, shimmering high textures and soft deep tones, floating and serene, no drums.",
      "Spacey ambient soundscape, gentle synth swells like distant nebulae, soft bell-like tones, slow and dreamy, peaceful night sky.",
      "Calm interstellar ambient with warm analog pads, slow arpeggiated glimmers and soft reverb, weightless and relaxing.",
    ],
    negative: "drums, percussion, beat, vocals, noise, harsh, distorted, fast, loud",
    bpm: [46, 58],
  },
  lofi: {
    prompts: [
      "Drumless lo-fi with a warm Rhodes electric piano playing soft jazzy seventh chords, relaxed and loose timing, gentle bass, very faint tape hiss. Calm study and reading music, no drums.",
      "Chill lo-fi instrumental without drums: mellow electric piano chords, soft analog warmth, slow lazy groove from the chord rhythm, cozy late night mood.",
      "Soft lo-fi jazz ambience, warm electric piano and muted bass, simple soothing chord loop, subtle vinyl texture far in the background, no percussion.",
    ],
    negative:
      "drums, percussion, hi-hat, snare, kick, beat, vocals, vinyl crackle pops, harsh, distorted, fast, loud",
    bpm: [55, 65],
  },
  dark_blues: {
    prompts: [
      "Instrumental dark blues, slow and hypnotic. Heavy resonator slide guitar with a gritty tone, deep upright bass, brushed drums on a slow 12/8 shuffle, smoky late-night bar, southern gothic mood.",
      "Slow outlaw country blues instrumental: haunting slide guitar over a droning low E, steady kick and soft snare, warm organ pad far behind, dusty desert highway at midnight, stoic and cinematic.",
      "Moody dark blues jam: clean electric guitar with tremolo and slide, walking bass, sparse ride cymbal, long sustained notes and space, melancholic and reflective, whiskey and rain.",
    ],
    negative:
      "vocals, singing, lyrics, pop, edm, fast tempo, happy, bright, harsh distortion, shrill",
    bpm: [60, 72],
  },
};

export interface AiItem {
  prompt: string;
  negative: string;
  duration: number;
  seed: number;
}

/**
 * Toplam sureyi model sinirina gore bolumlere ayirir. Her bolum farkli istem/seed ile
 * uretilir ve sonra capraz gecisle birlestirilir.
 */
export function buildAiPlan(
  style: AiStyle,
  totalSec: number,
  seed: number,
  maxSegSec: number,
): AiItem[] {
  const r = rng(seed);
  const spec = PROMPTS[style];
  const n = Math.max(1, Math.ceil(totalSec / maxSegSec));
  const seg = Math.min(maxSegSec, Math.ceil(totalSec / n) + 8);
  const start = Math.floor(r() * spec.prompts.length);
  return Array.from({ length: n }, (_, i) => {
    const bpm = Math.round(spec.bpm[0] + r() * (spec.bpm[1] - spec.bpm[0]));
    return {
      prompt: `${spec.base ?? BASE} ${spec.prompts[(start + i) % spec.prompts.length]} ${bpm} BPM`,
      negative: spec.negative,
      duration: seg,
      seed: Math.floor(r() * 2_000_000_000),
    };
  });
}

export function maxSegmentSec(model: string | undefined): number {
  return model === "medium" ? 360 : 120;
}

/** Kategori -> yapay zeka stili (muzik kategorileri). */
/**
 * Otomatik uretimde yapay zeka muzigini kullanacak turler. Yalnizca gercek calgi tinisi gereken
 * turler buradadir (baglama; tagelharpa ve girtlak vokali isteyen Iskandinav); kullanicinin begendigi besteci sesleri (piyano, ud uclusu, meditasyon turleri)
 * yapay zeka kurulsa da degismez. Diger stiller Ses Studyosu'ndan elle uretilebilir.
 */
const AI_AUTO: readonly string[] = ["baglama_kaval", "nordic"];

/** Kategori -> yapay zeka stili (otomatik uretim icin). */
export function aiStyleForCategory(category: string): AiStyle | null {
  return AI_AUTO.includes(category) && category in AI_STYLES ? (category as AiStyle) : null;
}
