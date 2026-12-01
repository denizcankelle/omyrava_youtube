import { describe, expect, it } from "vitest";
import { MUSIC_STYLES, type MusicStyle, composeMusic } from "../src/lib/composer";

describe("besteci", () => {
  // singing_bowls nota olayi uretmez (toplamali sentez); tests/meditation.test.ts'te sinanir
  for (const style of (Object.keys(MUSIC_STYLES) as MusicStyle[]).filter(
    (x) => x !== "singing_bowls" && x !== "handpan",
  )) {
    it(`${style}: belirleyici, sirali, sure icinde, notalar dogru acilip kapaniyor`, () => {
      const a = composeMusic(style, 777, 600);
      const b = composeMusic(style, 777, 600);
      const c = composeMusic(style, 778, 600);
      expect(a.events).toEqual(b.events);
      expect(JSON.stringify(a.events)).not.toEqual(JSON.stringify(c.events));
      for (let i = 1; i < a.events.length; i++)
        expect(a.events[i].t).toBeGreaterThanOrEqual(a.events[i - 1].t);
      expect(a.events.at(-1)!.t).toBeLessThanOrEqual(600);

      // Her (kanal, nota) icin acilis/kapanis sirasi tutarli olmali; ust uste acilis
      // onceki notanin kapanisini yeni notanin sesini kesecek sekilde birakmamali.
      const open = new Map<string, number>();
      let notes = 0;
      for (const e of a.events) {
        if (e.type === "on") {
          const k = `${e.ch}:${e.note}`;
          expect(open.get(k) ?? 0, `cakisan nota ${k} @${e.t}`).toBe(0);
          open.set(k, 1);
          notes++;
        } else if (e.type === "off") {
          const k = `${e.ch}:${e.note}`;
          open.set(k, 0);
        }
      }
      expect([...open.values()].every((v) => v === 0)).toBe(true);
      const sparse = ["felt_piano", "healing_432", "healing_528", "med_flute"].includes(style);
      expect(notes).toBeGreaterThan(sparse ? 80 : 200);
      // Notalar duyulabilir aralikta
      for (const e of a.events) if (e.type === "on") expect(e.note).toBeGreaterThanOrEqual(24);
    });
  }
  it("kece piyano: 4–8 sn'de bir tek nota/iki nota, alt-orta oktav, yumusak, melodi yok", () => {
    const on = composeMusic("felt_piano", 5, 900).events.filter((e) => e.type === "on");
    // Bas notalari (akor degisimi) haric ust notalar
    const top = on.filter((e) => e.type === "on" && e.note >= 50);
    for (const e of top)
      if (e.type === "on") {
        expect(e.note).toBeLessThanOrEqual(69);
        expect(e.vel).toBeLessThanOrEqual(45);
      }
    // Olay gruplari: 2 sn icindeki notalar ayni motif
    const starts: number[] = [];
    for (const e of top) if (!starts.length || e.t - starts.at(-1)! > 2) starts.push(e.t);
    const gaps = starts.slice(1).map((t, i) => t - starts[i]);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(3.3);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(19);
    const mid = gaps.filter((g) => g >= 3.5 && g <= 8.5).length / gaps.length;
    expect(mid).toBeGreaterThan(0.55);
    // Ayni anda en fazla 2 ust nota
    for (const t of starts)
      expect(top.filter((e) => e.t >= t && e.t < t + 2).length).toBeLessThanOrEqual(2);
  });

  it("dark blues: slide (perde bukme), shuffle davul, sure sonuna kadar dolu", () => {
    const m = composeMusic("dark_blues", 3, 600);
    const bends = m.events.filter((e) => e.type === "bend");
    expect(bends.length).toBeGreaterThan(50);
    for (const b of bends) if (b.type === "bend") expect(b.value).toBeGreaterThanOrEqual(0);
    const on = m.events.filter((e) => e.type === "on");
    expect(on.some((e) => e.ch === 9 && e.note === 36)).toBe(true);
    // Notalar arasinda 6 sn'den uzun bosluk yok (parca sonuna kadar calar)
    const starts = on.map((e) => e.t).sort((a, b) => a - b);
    for (let i = 1; i < starts.length; i++) expect(starts[i] - starts[i - 1]).toBeLessThan(6);
    expect(starts.at(-1)!).toBeGreaterThan(600 - 15);
  });

  it("iskandinav rituel: drone, kalp atisi davul, kadin vokali ve arp", () => {
    const m = composeMusic("nordic_ritual", 8, 600);
    const on = m.events.filter((e) => e.type === "on");
    for (const ch of [0, 2, 4, 5])
      expect(
        on.some((e) => e.ch === ch),
        `kanal ${ch}`,
      ).toBe(true);
    expect(m.events.find((e) => e.type === "program" && e.ch === 4)).toMatchObject({ program: 53 });
    expect(m.events.find((e) => e.type === "program" && e.ch === 1)).toMatchObject({
      program: 110,
    });
    for (const e of on) if (e.type === "on") expect(e.vel).toBeLessThanOrEqual(90);
  });

  it("lo-fi: davulsuz, elektrikli piyano, 55–65 BPM", () => {
    const m = composeMusic("lofi", 9, 600);
    expect(m.tempo).toBeGreaterThanOrEqual(55);
    expect(m.tempo).toBeLessThanOrEqual(65);
    const ev = m.events;
    expect(ev.filter((e) => e.type === "on" && e.ch === 5)).toEqual([]);
    expect(ev.find((e) => e.type === "program" && e.ch === 0)).toMatchObject({ program: 4 });
    for (const e of ev) if (e.type === "on") expect(e.vel).toBeLessThanOrEqual(60);
  });

  it("viking: davul ve koro var; piyano stilinde keman yok", () => {
    const n = composeMusic("nordic", 1, 300).events.filter((e) => e.type === "on");
    expect(n.some((e) => e.ch === 5)).toBe(true);
    expect(n.some((e) => e.ch === 4)).toBe(true);
    const p = composeMusic("piano", 1, 300).events.filter((e) => e.type === "on");
    expect(p.every((e) => e.ch === 0)).toBe(true);
  });
  it("romantik piyano (piano_violin): keman ve yaylilar yok, melodili solo piyano", () => {
    const n = composeMusic("piano_violin", 5, 300).events.filter((e) => e.type === "on");
    expect(n.length).toBeGreaterThan(200);
    expect(n.every((e) => e.ch === 0)).toBe(true);
    // melodi: orta-ust oktavda notalar var
    expect(n.some((e) => e.type === "on" && e.note >= 64)).toBe(true);
  });
});
