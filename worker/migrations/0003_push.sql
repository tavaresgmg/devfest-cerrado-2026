-- Avisos por Web Push. Mudança só aditiva.
-- Um registro por aparelho; o endpoint é o endereço que o navegador entrega ao aceitar os avisos.
CREATE TABLE push_subscriptions (
 endpoint TEXT PRIMARY KEY,
 uid INTEGER NOT NULL REFERENCES registrants(id),
 p256dh TEXT NOT NULL,
 auth TEXT NOT NULL,
 at INTEGER NOT NULL
);
CREATE INDEX push_subscriptions_uid ON push_subscriptions(uid);
-- Evita repetir o mesmo aviso: 'ses:<sessão>', 'rem:<mentoria>', 'promo:<mentoria>'. 'wait:<mentoria>' só registra quem esteve na espera.
CREATE TABLE push_sent (uid INTEGER NOT NULL, key TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (uid, key));
-- Fila de envio, esvaziada em lotes; expires (ms) descarta o aviso que perdeu a hora.
CREATE TABLE push_outbox (id INTEGER PRIMARY KEY, endpoint TEXT NOT NULL, payload TEXT NOT NULL, expires INTEGER NOT NULL);
