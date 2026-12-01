import { getDb } from "@/lib/db";
import { weeklyPlan } from "@/lib/plan";
import { CATEGORIES } from "@/lib/projects";
import { STATUS_LABELS } from "@/lib/status";
import Link from "next/link";
import { planCreateAction } from "../actions";

interface ApprovedRow {
  id: string;
  title: string;
  category: string;
  duration_sec: number;
  status: string;
  target_date: string | null;
  updated_at: string;
  youtube_video_id: string | null;
  short_video_id: string | null;
  scheduled_at: string | null;
  published_at: string | null;
}

const NEXT_STEP: Record<string, string> = {
  approved: "YouTube'a yükle, sonra bağlantıyı gir",
  uploaded: "Yayın tarihini belirle ya da yayınla",
  scheduled: "Planlanan günde yayına girecek",
  published: "Yayında; istatistikleri içe aktar",
};

function day(iso: string | null): string {
  return iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "—";
}

export const dynamic = "force-dynamic";

const DAY = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];

export default function PlanPage() {
  const db = getDb();
  const plan = weeklyPlan(db);
  const approved = db
    .prepare(
      `SELECT p.id, p.title, p.category, p.duration_sec, p.status, p.target_date, p.updated_at,
              pub.youtube_video_id, pub.short_video_id, pub.scheduled_at, pub.published_at
         FROM projects p LEFT JOIN publications pub ON pub.project_id = p.id
        WHERE p.status IN ('approved', 'uploaded', 'scheduled', 'published')
        ORDER BY CASE p.status WHEN 'approved' THEN 0 WHEN 'uploaded' THEN 1
                               WHEN 'scheduled' THEN 2 ELSE 3 END,
                 p.updated_at DESC`,
    )
    .all() as unknown as ApprovedRow[];
  const waiting = approved.filter((r) => r.status === "approved").length;
  return (
    <div className="grid">
      <section className="card full">
        <h2>Onayladığım projeler</h2>
        <p className="muted">
          Yayın için onayladığın projeler ve hangi aşamada oldukları.{" "}
          {approved.length === 0
            ? "Henüz onaylanmış proje yok."
            : `${approved.length} proje, ${waiting} tanesi yüklenmeyi bekliyor.`}
        </p>
        {approved.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th>Proje</th>
                <th>Tür</th>
                <th>Süre</th>
                <th>Durum</th>
                <th>Hedef gün</th>
                <th>YouTube</th>
                <th>Sıradaki adım</th>
              </tr>
            </thead>
            <tbody>
              {approved.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link href={`/projects/${r.id}`}>{r.title}</Link>
                  </td>
                  <td>{(CATEGORIES as Record<string, string>)[r.category] ?? r.category}</td>
                  <td>{Math.round((r.duration_sec / 3600) * 10) / 10} saat</td>
                  <td>
                    <span className={`badge ${r.status}`}>
                      {(STATUS_LABELS as Record<string, string>)[r.status] ?? r.status}
                    </span>
                  </td>
                  <td>{day(r.published_at ?? r.scheduled_at ?? r.target_date)}</td>
                  <td>
                    {r.youtube_video_id ? (
                      <a
                        href={`https://youtu.be/${r.youtube_video_id}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Video
                      </a>
                    ) : (
                      "—"
                    )}
                    {r.short_video_id ? (
                      <>
                        {" · "}
                        <a
                          href={`https://youtube.com/shorts/${r.short_video_id}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Short
                        </a>
                      </>
                    ) : null}
                  </td>
                  <td className="muted">{NEXT_STEP[r.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </section>
      <section className="card full">
        <h2>Haftalık yayın planı</h2>
        <p className="muted">
          Haftada 3 video: Salı, Perşembe, Cumartesi. Kanal panosundaki rakamlar arttıkça plan en
          iyi türlere kayar; aynı tür üst üste gelmez, haftada bir yeni tür denenir. Bir satırdaki
          düğme projeyi oluşturup 3 varyasyonu hazırlamaya başlar; videoyu planlanan güne kadar
          seçip yükleyebilirsin.
        </p>
        <table>
          <thead>
            <tr>
              <th>Gün</th>
              <th>Tür</th>
              <th>Süre</th>
              <th>Neden</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {plan.map((p) => (
              <tr key={p.date}>
                <td>
                  {DAY[new Date(`${p.date}T12:00:00`).getDay()]} {p.date.slice(8)}.
                  {p.date.slice(5, 7)}
                </td>
                <td>{p.label}</td>
                <td>{p.hours} saat</td>
                <td className="muted">{p.reason}</td>
                <td>
                  <form action={planCreateAction}>
                    <input type="hidden" name="category" value={p.category} />
                    <input type="hidden" name="hours" value={p.hours} />
                    <input type="hidden" name="date" value={p.date} />
                    <button type="submit" style={{ marginTop: 0 }}>
                      Oluştur ve 3 varyasyon hazırla
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
