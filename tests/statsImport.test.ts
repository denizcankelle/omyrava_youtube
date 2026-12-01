import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createProject, createProjectSchema, setProjectStatus } from "../src/lib/projects";
import { recordUpload } from "../src/lib/publish";
import { listStats, summarize } from "../src/lib/stats";
import {
  importStats,
  mapColumns,
  parseCsv,
  parseDurationMin,
  parseNumber,
  readRows,
} from "../src/lib/statsImport";
import { memoryDb } from "./helpers";

describe("YouTube istatistik ice aktarma", () => {
  it("sayilar, sureler ve sutun eslestirme (TR ve EN)", () => {
    expect(parseNumber("1.234", true)).toBe(1234);
    expect(parseNumber("1,234", true)).toBe(1234);
    expect(parseNumber("12,5")).toBe(12.5);
    expect(parseNumber("1.234,56")).toBe(1234.56);
    expect(parseNumber("4.12%")).toBe(4.12);
    expect(parseNumber("")).toBeUndefined();
    expect(parseDurationMin("0:12:30")).toBe(12.5);
    expect(parseDurationMin("2:00")).toBe(2);
    const en = mapColumns([
      "Content",
      "Video title",
      "Video publish time",
      "Duration",
      "Views",
      "Watch time (hours)",
      "Subscribers",
      "Average view duration",
      "Impressions",
      "Impressions click-through rate (%)",
    ]);
    expect(en).toMatchObject({
      id: 0,
      title: 1,
      views: 4,
      watchHours: 5,
      subs: 6,
      avgView: 7,
      ctr: 9,
    });
    expect(parseCsv('a;b\n"x;1";2\n')).toEqual([
      ["a", "b"],
      ["x;1", "2"],
    ]);
    const r = readRows("Content,Views\nTotal,10\nAAAAAAAAAAA,7\n");
    expect(r.rows).toEqual([expect.objectContaining({ videoId: "AAAAAAAAAAA", views: 7 })]);
    expect(readRows("Tarih,Deger\n1,2\n").error).toBeTruthy();
  });

  it("zip dosyasindan uzun video ve Shorts istatistigi eslestirilir", () => {
    const db = memoryDb();
    const p = createProject(
      db,
      createProjectSchema.parse({ title: "test1", category: "healing_528", durationHours: 8 }),
    );
    // onay engellerini atlamak icin durum dogrudan ayarlanir
    db.prepare("UPDATE projects SET status = 'approved' WHERE id = ?").run(p.id);
    void setProjectStatus;
    recordUpload(db, p.id, {
      video: "https://youtu.be/AAAAAAAAAAA",
      privacy: "public",
      short: "https://youtube.com/shorts/BBBBBBBBBBB",
    });
    const zip = fs.readFileSync(path.resolve(__dirname, "fixtures/yt-export.zip"));
    const r = importStats(db, zip);
    expect(r.error).toBeUndefined();
    expect(r.matched).toEqual([
      { title: "test1", views: 1000, kind: "video" },
      { title: "test1", views: 234, kind: "short" },
    ]);
    expect(r.unmatched.map((u) => u.videoId)).toEqual(["CCCCCCCCCCC"]);
    const s = summarize(db);
    expect(s.totals).toMatchObject({ videos: 1, views: 1000 });
    expect(s.totals.watchHours).toBeCloseTo(560.5);
    expect(s.shorts).toEqual({ videos: 1, views: 234, subscribers: 2 });
    // ayni gun tekrar ice aktarma kayitlari ikiye katlamaz
    importStats(db, zip);
    expect(listStats(db, p.id)).toHaveLength(2);
    // Shorts baglantisi bos birakilirsa silinmez
    recordUpload(db, p.id, { video: "AAAAAAAAAAA", privacy: "public" });
    expect(importStats(db, zip).matched).toHaveLength(2);
  });
});
