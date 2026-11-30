-- Migração aditiva: não executa schema.sql nem apaga os dados existentes.
CREATE TABLE mentorships (
 id TEXT PRIMARY KEY,
 title TEXT NOT NULL CHECK(length(title) BETWEEN 3 AND 160),
 mentor TEXT NOT NULL CHECK(length(mentor) BETWEEN 2 AND 120),
 description TEXT NOT NULL DEFAULT '' CHECK(length(description) <= 2000),
 start INTEGER NOT NULL CHECK(start >= 0),
 end INTEGER NOT NULL CHECK(end > start AND end <= 1440),
 room TEXT NOT NULL CHECK(length(room) BETWEEN 2 AND 120),
 capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 500),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1))
);
CREATE TABLE mentorship_bookings (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 uid INTEGER NOT NULL REFERENCES registrants(id),
 mid TEXT NOT NULL REFERENCES mentorships(id),
 created_at INTEGER NOT NULL,
 cancelled_at INTEGER,
 cancellation_reason TEXT
);
CREATE UNIQUE INDEX mentorship_booking_active ON mentorship_bookings(uid, mid) WHERE cancelled_at IS NULL;
CREATE INDEX mentorship_queue ON mentorship_bookings(mid, id) WHERE cancelled_at IS NULL;

-- Ordem de aceite é a ordem de gravação no banco. A fila é derivada dessa ordem:
-- até capacity confirmado; os próximos ceil(capacity * .35) ficam em espera.
-- Cancelar preserva histórico e promove automaticamente o próximo da fila.
CREATE VIEW mentorship_queue_positions AS
 SELECT b.*, ROW_NUMBER() OVER (PARTITION BY mid ORDER BY id) AS position
 FROM mentorship_bookings b WHERE cancelled_at IS NULL;

CREATE TABLE event_feedback (
 uid INTEGER PRIMARY KEY REFERENCES registrants(id),
 stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5),
 message TEXT NOT NULL CHECK(length(message) <= 2000),
 created_at INTEGER NOT NULL,
 updated_at INTEGER NOT NULL
);
-- Crédito do feedback uma única vez, inclusive se já recebido pelo QR antigo.
CREATE TRIGGER event_feedback_points AFTER INSERT ON event_feedback
BEGIN
 UPDATE registrants SET points = points + 30 WHERE id = NEW.uid
  AND NOT EXISTS (SELECT 1 FROM scans WHERE uid = NEW.uid AND kind = 'feedback');
 INSERT OR IGNORE INTO scans(uid, code, kind, ref, pts, at)
  SELECT NEW.uid, 'feedback-submitted', 'feedback', NULL, 30, NEW.created_at
  WHERE NOT EXISTS (SELECT 1 FROM scans WHERE uid = NEW.uid AND kind = 'feedback');
END;
