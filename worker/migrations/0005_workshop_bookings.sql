ALTER TABLE mentorships ADD COLUMN session_id TEXT;
CREATE UNIQUE INDEX workshop_session ON mentorships(session_id) WHERE active = 1 AND session_id IS NOT NULL;
