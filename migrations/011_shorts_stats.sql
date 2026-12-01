-- Shorts baglantisi ve Shorts istatistikleri (CSV ice aktarma).
ALTER TABLE publications ADD COLUMN short_video_id TEXT;
ALTER TABLE video_stats ADD COLUMN kind TEXT NOT NULL DEFAULT 'video' CHECK (kind IN ('video','short'));
