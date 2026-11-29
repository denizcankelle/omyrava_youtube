import { describe, expect, it } from "vitest";
import { RECIPES } from "../src/lib/auto";
import { bowlScore, renderBowls } from "../src/lib/bowls";
import { STYLE_TUNING, composeMusic } from "../src/lib/composer";
import { suggestMetadata } from "../src/lib/metadata";
import { CATEGORY_DEFAULTS } from "../src/lib/plan";
import { createProject, createProjectSchema } from "../src/lib/projects";
import { memoryDb } from "./helpers";

const CATS = ["singing_bowls", "healing_432", "healing_528", "med_flute"] as const;

describe("meditasyon turleri", () => {
  it("dort tur de proje olarak acilir, 8 saat onerilir, tarifte yagmur yok", () => {
    const db = memoryDb();
    for (const category of CATS) {
      const p = createProject(
        db,
        createProjectSchema.parse({ title: `Med ${category}`, category, durationHours: 8 }),
      );
      expect(p.duration_sec).toBe(8 * 3600);
      expect(CATEGORY_DEFAULTS[category].hours).toBe(8);
      expect(RECIPES[category].bed).toBeUndefined();
      const m = suggestMetadata({
        category,
        durationSec: 8 * 3600,
        scene: "",
        lang: "en",
        aiGenerated: false,
      });
      expect(m.title).toMatch(/8 Hours/);
      // saglik iddiasi yok
      expect(`${m.title} ${m.description}`).not.toMatch(/cure|heal your|DNA|repair/i);
    }
  });

  it("tibet canaklari: belirleyici, yumusak atak, tiz kismi ses yok, tasma yok", () => {
    const a = bowlScore(5, 120);
    expect(a).toEqual(bowlScore(5, 120));
    expect(a.strikes.length).toBeGreaterThan(4);
    for (const s of a.strikes) {
      expect(s.attack).toBeGreaterThanOrEqual(0.08);
      for (const p of s.partials) expect(p.f).toBeLessThan(2700);
    }
    const sr = 8000;
    const n = sr * 60;
    const L = new Float32Array(n);
    const R = new Float32Array(n);
    renderBowls(a, sr, 0, n, L, R, 120);
    let peak = 0;
    let jump = 0;
    for (let i = 1; i < n; i++) {
      peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
      jump = Math.max(jump, Math.abs(L[i] - L[i - 1]));
    }
    expect(peak).toBeGreaterThan(0.05);
    expect(peak).toBeLessThan(1);
    // ornekler arasi ani sicrama (tik) yok
    expect(jump).toBeLessThan(0.25);
  });

  it("432/528 akordu ve alcak perdeli flut", () => {
    expect(STYLE_TUNING.healing_432).toBeCloseTo(432 / 440, 6);
    expect(523.2511 * STYLE_TUNING.healing_528!).toBeCloseTo(528, 3);
    for (const style of ["healing_432", "healing_528", "med_flute"] as const) {
      const on = composeMusic(style, 3, 300).events.filter((e) => e.type === "on");
      expect(on.length).toBeGreaterThan(20);
      // perkusyon yok, tiz nota yok (en cok E5)
      expect(on.every((e) => e.type === "on" && e.ch !== 5 && e.ch !== 9 && e.note <= 76)).toBe(
        true,
      );
    }
    const fl = composeMusic("med_flute", 3, 300).events.filter(
      (e) => e.type === "on" && e.ch === 7,
    );
    expect(fl.length).toBeGreaterThan(5);
  });
});
