-- Reunião de 15/11/2026. Migração aditiva: preserva inscritos, pontos e reservas.
ALTER TABLE registrants ADD COLUMN phone_h TEXT;
ALTER TABLE registrants ADD COLUMN linkedin TEXT NOT NULL DEFAULT '';
-- Desempate do ranking: vence quem chegou primeiro à pontuação.
ALTER TABLE registrants ADD COLUMN points_at INTEGER NOT NULL DEFAULT 0;
CREATE TRIGGER registrants_points_at AFTER UPDATE OF points ON registrants WHEN NEW.points <> OLD.points
BEGIN
 UPDATE registrants SET points_at = CAST(unixepoch('subsec') * 1000 AS INTEGER) WHERE id = NEW.id;
END;

-- opens_at: minuto do dia do evento em que as inscrições abrem (-1 = já abertas).
-- swept: ausências dos 10 primeiros minutos já processadas.
ALTER TABLE mentorships ADD COLUMN opens_at INTEGER NOT NULL DEFAULT -1;
ALTER TABLE mentorships ADD COLUMN swept INTEGER NOT NULL DEFAULT 0;
ALTER TABLE mentorship_bookings ADD COLUMN going_at INTEGER;
ALTER TABLE mentorship_bookings ADD COLUMN checked_in_at INTEGER;
DROP VIEW mentorship_queue_positions;
CREATE VIEW mentorship_queue_positions AS
 SELECT b.*, ROW_NUMBER() OVER (PARTITION BY mid ORDER BY id) AS position
 FROM mentorship_bookings b WHERE cancelled_at IS NULL;

CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT INTO settings(key, value) VALUES ('raffle_round', '1');
-- Sorteio: entra quem leu o QR na rodada atual; won_at marca quem já foi sorteado.
CREATE TABLE raffle_entries (
 round INTEGER NOT NULL,
 uid INTEGER NOT NULL REFERENCES registrants(id),
 at INTEGER NOT NULL,
 won_at INTEGER,
 PRIMARY KEY (round, uid)
);

-- Concurso do nome do mascote: sugestões ficam ocultas; a equipe marca finalistas e a votação abre.
CREATE TABLE name_suggestions (
 id INTEGER PRIMARY KEY,
 uid INTEGER NOT NULL REFERENCES registrants(id),
 name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 24),
 at INTEGER NOT NULL,
 finalist INTEGER NOT NULL DEFAULT 0 CHECK(finalist IN (0,1))
);
CREATE UNIQUE INDEX name_suggestions_once ON name_suggestions(uid, lower(name));
CREATE TABLE name_votes (
 uid INTEGER PRIMARY KEY REFERENCES registrants(id),
 sid INTEGER NOT NULL REFERENCES name_suggestions(id),
 at INTEGER NOT NULL
);

-- Lojinha: cada item é resgatado uma vez por pessoa.
CREATE TABLE redemptions (
 uid INTEGER NOT NULL REFERENCES registrants(id),
 item TEXT NOT NULL,
 detail TEXT NOT NULL DEFAULT '',
 at INTEGER NOT NULL,
 PRIMARY KEY (uid, item)
);
