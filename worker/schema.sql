-- Estrutura inicial aditiva. Evoluções ficam em worker/migrations.
-- CPF, e-mail e nascimento só como HMAC (LGPD): o banco não guarda os dados em claro
CREATE TABLE IF NOT EXISTS registrants (
	id INTEGER PRIMARY KEY,
	cpf_h TEXT NOT NULL UNIQUE,
	email_h TEXT NOT NULL,
	birth_h TEXT NOT NULL,
	ticket TEXT NOT NULL,
	nick TEXT NOT NULL,
	nick_set INTEGER NOT NULL DEFAULT 0,
	agenda TEXT NOT NULL DEFAULT '[]',
	points INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS registrants_points ON registrants (points DESC) WHERE nick_set = 1;

CREATE TABLE IF NOT EXISTS scans (uid INTEGER NOT NULL, code TEXT NOT NULL, kind TEXT NOT NULL, ref TEXT, pts INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (uid, code));
CREATE TABLE IF NOT EXISTS quiz (uid INTEGER NOT NULL, sid TEXT NOT NULL, hits INTEGER NOT NULL, PRIMARY KEY (uid, sid));
CREATE TABLE IF NOT EXISTS posts (id INTEGER PRIMARY KEY, uid INTEGER NOT NULL, url TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', at INTEGER NOT NULL);
-- Nota de 1 a 5 só para sessão da agenda que já terminou
CREATE TABLE IF NOT EXISTS ratings (uid INTEGER NOT NULL, sid TEXT NOT NULL, stars INTEGER NOT NULL, PRIMARY KEY (uid, sid));
CREATE INDEX IF NOT EXISTS posts_uid ON posts (uid);

-- at = minutos desde a meia-noite do dia do evento; -1 = véspera
CREATE TABLE IF NOT EXISTS notices (id INTEGER PRIMARY KEY, at INTEGER NOT NULL, text TEXT NOT NULL);
