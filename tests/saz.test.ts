import { describe, expect, it } from "vitest";
import { composeMusic } from "../src/lib/composer";
import { SazSynth, splitSazEvents } from "../src/lib/saz";

describe("baglama (fiziksel modelleme)", () => {
  it("saz notalari ayrilir; koma perdeler korunur; kaval SoundFont'ta kalir", () => {
    const c = composeMusic("baglama_kaval", 3, 120);
    const { notes, rest } = splitSazEvents(c.events, [0, 1], [2]);
    expect(notes.length).toBeGreaterThan(40);
    expect(rest.some((e) => e.ch === 7 && e.type === "on")).toBe(true);
    expect(rest.every((e) => e.ch !== 0 && e.ch !== 1 && e.ch !== 2)).toBe(true);
    for (const n of notes) {
      expect(n.dur).toBeGreaterThan(0);
      expect(n.pitch).toBeGreaterThanOrEqual(44);
      expect(n.pitch).toBeLessThanOrEqual(75);
    }
    const bent = splitSazEvents(
      [
        { t: 0, type: "bend", ch: 1, value: 8192 - 1640 },
        { t: 0.1, type: "on", ch: 1, note: 71, vel: 60 },
        { t: 1.1, type: "off", ch: 1, note: 71 },
      ],
      [0, 1],
    ).notes[0];
    expect(bent.pitch).toBeCloseTo(70.6, 1);
    expect(bent.dur).toBeCloseTo(1, 5);
  });

  it("ses uretir, tasmaz, belirleyicidir ve nota bitince soner", () => {
    const sr = 16000;
    const notes = [{ t: 0.1, pitch: 57, vel: 70, dur: 0.8 }];
    const render = () => {
      const s = new SazSynth(sr, notes, 5);
      const L = new Float32Array(sr * 3);
      const R = new Float32Array(sr * 3);
      for (let pos = 0; pos < sr * 3; pos += sr)
        s.render(pos, sr, L.subarray(pos, pos + sr), R.subarray(pos, pos + sr));
      return L;
    };
    const a = render();
    expect(Array.from(a.slice(0, 2000))).toEqual(Array.from(render().slice(0, 2000)));
    const rms = (from: number, to: number) => {
      let e = 0;
      for (let i = from; i < to; i++) e += a[i] * a[i];
      return Math.sqrt(e / (to - from));
    };
    expect(rms(0, sr * 0.09)).toBe(0);
    const early = rms(sr * 0.15, sr * 0.5);
    expect(early).toBeGreaterThan(0.005);
    expect(Math.max(...a.map(Math.abs))).toBeLessThan(1);
    expect(rms(sr * 2, sr * 3)).toBeLessThan(early * 0.02);
  });
});
