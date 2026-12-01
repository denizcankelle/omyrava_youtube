/**
 * YouTube Studio > Analytics > Gelismis mod > "Disa aktar (.csv)" dosyasini ice aktarir.
 * Dosya zip (icinde "Table data.csv" / "Tablo verileri.csv") ya da dogrudan CSV olabilir.
 * Videolar, projeye kaydedilen YouTube baglantisindaki video kimligiyle eslestirilir.
 * Sutun adlari Studio'nun diline gore degistigi icin anahtar sozcuklerle (TR/EN) bulunur.
 */
import zlib from "node:zlib";
import type { DB } from "./db";
import { addStat } from "./stats";

export const IMPORT_NOTE = "CSV içe aktarma";

/** Zip icindeki tablo CSV'sini bulur (yoksa null). Yalnizca stored/deflate destekler. */
export function csvFromZip(buf: Buffer): string | null {
  const files: { name: string; data: Buffer }[] = [];
  // Merkezi dizin kayitlari: imza 0x02014b50
  for (let i = buf.length - 22; i >= 0 && i > buf.length - 70000; i--) {
    if (buf.readUInt32LE(i) !== 0x06054b50) continue;
    const count = buf.readUInt16LE(i + 10);
    let p = buf.readUInt32LE(i + 16);
    for (let n = 0; n < count && p + 46 <= buf.length; n++) {
      if (buf.readUInt32LE(p) !== 0x02014b50) break;
      const method = buf.readUInt16LE(p + 10);
      const csize = buf.readUInt32LE(p + 20);
      const nameLen = buf.readUInt16LE(p + 28);
      const extraLen = buf.readUInt16LE(p + 30);
      const commentLen = buf.readUInt16LE(p + 32);
      const local = buf.readUInt32LE(p + 42);
      const name = buf.subarray(p + 46, p + 46 + nameLen).toString("utf8");
      const lNameLen = buf.readUInt16LE(local + 26);
      const lExtraLen = buf.readUInt16LE(local + 28);
      const start = local + 30 + lNameLen + lExtraLen;
      const raw = buf.subarray(start, start + csize);
      try {
        if (method === 0) files.push({ name, data: Buffer.from(raw) });
        else if (method === 8) files.push({ name, data: zlib.inflateRawSync(raw) });
      } catch {
        /* bozuk girdi: atla */
      }
      p += 46 + nameLen + extraLen + commentLen;
    }
    break;
  }
  const csvs = files.filter((f) => f.name.toLowerCase().endsWith(".csv"));
  const pick =
    csvs.find((f) => /table|tablo/i.test(f.name)) ??
    csvs.find((f) => !/chart|grafik|total|toplam/i.test(f.name)) ??
    csvs[0];
  return pick ? pick.data.toString("utf8") : null;
}

/** Basit CSV ayristirici: tirnak, cift tirnak kacisi, virgul ya da noktali virgul. */
export function parseCsv(text: string): string[][] {
  const t = text.replace(/^﻿/, "");
  const first = t.slice(0, t.indexOf("\n") === -1 ? t.length : t.indexOf("\n"));
  const delim = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"' && t[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === delim) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((x) => x.trim() !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== "")) rows.push(row);
  return rows;
}

const norm = (s: string) =>
  s
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .trim();

type Field = "id" | "title" | "views" | "watchHours" | "avgView" | "ctr" | "subs";

/** Baslik -> alan. Sira onemli: daha ozel kaliplar once. */
const PATTERNS: [Field, RegExp][] = [
  ["ctr", /click-through|tiklama oran/],
  ["avgView", /average view duration|ortalama (goruntuleme|izlenme) suresi/],
  ["watchHours", /watch time|izlenme suresi/],
  ["subs", /^subscribers$|^aboneler$|subscribers gained|kazanilan abone/],
  ["views", /^views$|^goruntuleme(ler)?$|^izlenme(ler)?$/],
  ["title", /video title|video basligi|^title$|^baslik$/],
  ["id", /^content$|^icerik$|^video$|video id/],
];

export function mapColumns(header: string[]): Partial<Record<Field, number>> {
  const out: Partial<Record<Field, number>> = {};
  header.forEach((h, i) => {
    const n = norm(h);
    for (const [f, re] of PATTERNS)
      if (out[f] === undefined && re.test(n)) {
        out[f] = i;
        return;
      }
  });
  return out;
}

/** "1.234", "1,234", "12,5", "12.5" -> sayi. integer: tum ayiricilar binlik sayilir. */
export function parseNumber(v: string | undefined, integer = false): number | undefined {
  if (v === undefined) return undefined;
  let s = v.replace(/[%\s ]/g, "");
  if (s === "" || s === "-" || s === "—") return undefined;
  if (integer) s = s.replace(/[.,]/g, "");
  else if (s.includes(",") && s.includes("."))
    s =
      s.lastIndexOf(",") > s.lastIndexOf(".")
        ? s.replace(/\./g, "").replace(",", ".")
        : s.replace(/,/g, "");
  else s = s.replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

/** "0:12:34" / "12:34" -> dakika; duz sayi saniye kabul edilir. */
export function parseDurationMin(v: string | undefined): number | undefined {
  if (!v || !v.trim()) return undefined;
  const parts = v.trim().split(":").map(Number);
  if (parts.some((x) => !Number.isFinite(x))) return undefined;
  const sec =
    parts.length === 3
      ? parts[0] * 3600 + parts[1] * 60 + parts[2]
      : parts.length === 2
        ? parts[0] * 60 + parts[1]
        : parts[0];
  return Math.round((sec / 60) * 100) / 100;
}

export interface ImportRow {
  videoId: string;
  title: string;
  views: number;
  watchHours?: number;
  avgViewMin?: number;
  ctr?: number;
  subscribers?: number;
}

export function readRows(csv: string): { rows: ImportRow[]; error?: string } {
  const table = parseCsv(csv);
  if (table.length < 2) return { rows: [], error: "Dosyada veri yok" };
  const cols = mapColumns(table[0]);
  if (cols.id === undefined || cols.views === undefined)
    return {
      rows: [],
      error:
        'Bu dosyada "İçerik" ve "Görüntüleme" sütunları bulunamadı. Gelişmiş modda "Video" sekmesi seçiliyken dışa aktar.',
    };
  const rows: ImportRow[] = [];
  for (const r of table.slice(1)) {
    const videoId = (r[cols.id] ?? "").trim();
    // "Toplam" satiri ve video kimligi olmayan satirlar atlanir (kimlik 11 karakter)
    if (!/^[\w-]{11}$/.test(videoId)) continue;
    const views = parseNumber(r[cols.views], true);
    if (views === undefined) continue;
    const ctr = cols.ctr !== undefined ? parseNumber(r[cols.ctr]) : undefined;
    rows.push({
      videoId,
      title: cols.title !== undefined ? (r[cols.title] ?? "").trim() : "",
      views,
      watchHours: cols.watchHours !== undefined ? parseNumber(r[cols.watchHours]) : undefined,
      avgViewMin: cols.avgView !== undefined ? parseDurationMin(r[cols.avgView]) : undefined,
      ctr: ctr !== undefined && ctr >= 0 && ctr <= 100 ? ctr : undefined,
      subscribers: cols.subs !== undefined ? parseNumber(r[cols.subs], true) : undefined,
    });
  }
  return { rows };
}

export interface ImportResult {
  matched: { title: string; views: number; kind: "video" | "short" }[];
  unmatched: { videoId: string; title: string }[];
  error?: string;
}

/** Dosyayi (zip ya da csv) okur ve eslesen her proje icin bir istatistik kaydi ekler. */
export function importStats(db: DB, file: Buffer, now = new Date()): ImportResult {
  const isZip = file.length > 4 && file.readUInt32LE(0) === 0x04034b50;
  const csv = isZip ? csvFromZip(file) : file.toString("utf8");
  if (!csv) return { matched: [], unmatched: [], error: "Zip içinde CSV dosyası bulunamadı" };
  const { rows, error } = readRows(csv);
  if (error) return { matched: [], unmatched: [], error };
  const find = db.prepare(
    `SELECT p.id, p.title, CASE WHEN pub.short_video_id = ? THEN 'short' ELSE 'video' END AS kind
     FROM publications pub JOIN projects p ON p.id = pub.project_id
     WHERE pub.youtube_video_id = ? OR pub.short_video_id = ?`,
  );
  const day = now.toISOString().slice(0, 10);
  // Ayni gun tekrar ice aktarilirsa onceki ice aktarma kaydi yenisiyle degisir
  const clear = db.prepare(
    "DELETE FROM video_stats WHERE project_id = ? AND notes = ? AND kind = ? AND substr(recorded_at, 1, 10) = ?",
  );
  const result: ImportResult = { matched: [], unmatched: [] };
  for (const r of rows) {
    const p = find.get(r.videoId, r.videoId, r.videoId) as
      { id: string; title: string; kind: "video" | "short" } | undefined;
    if (!p) {
      result.unmatched.push({ videoId: r.videoId, title: r.title });
      continue;
    }
    clear.run(p.id, IMPORT_NOTE, p.kind, day);
    addStat(db, {
      projectId: p.id,
      recordedAt: now.toISOString(),
      views: r.views,
      watchHours: r.watchHours,
      avgViewMin: r.avgViewMin,
      ctr: r.ctr,
      subscribers: r.subscribers,
      notes: IMPORT_NOTE,
      kind: p.kind,
    });
    result.matched.push({ title: p.title, views: r.views, kind: p.kind });
  }
  return result;
}
