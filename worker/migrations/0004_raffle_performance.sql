CREATE TABLE raffle_totals (
 round INTEGER PRIMARY KEY,
 entries INTEGER NOT NULL
);

INSERT INTO raffle_totals(round, entries)
SELECT round, COUNT(*) FROM raffle_entries GROUP BY round;

CREATE TRIGGER raffle_entry_added AFTER INSERT ON raffle_entries
BEGIN
 INSERT INTO raffle_totals(round, entries) VALUES (NEW.round, 1)
 ON CONFLICT(round) DO UPDATE SET entries = entries + 1;
END;

CREATE TRIGGER raffle_entry_removed AFTER DELETE ON raffle_entries
BEGIN
 UPDATE raffle_totals SET entries = entries - 1 WHERE round = OLD.round;
END;

CREATE INDEX raffle_winners ON raffle_entries(round, won_at DESC) WHERE won_at IS NOT NULL;
