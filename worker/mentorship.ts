// Uma única escrita condicional evita aceitar acima do limite sob concorrência.
// Nunca usa contagem lida antes para decidir uma escrita posterior.
export const BOOK_MENTORSHIP = `INSERT INTO mentorship_bookings(uid, mid, created_at)
 SELECT ?, m.id, ? FROM mentorships m
 WHERE m.id = ? AND m.active = 1 AND m.start > ? AND m.opens_at <= ?
 AND EXISTS (SELECT 1 FROM registrants WHERE id = ?)
 AND (SELECT COUNT(*) FROM mentorship_bookings WHERE mid = m.id AND cancelled_at IS NULL)
     < m.capacity + CAST((m.capacity * 35 + 99) / 100 AS INTEGER)
 AND NOT EXISTS (
   SELECT 1 FROM mentorship_bookings b JOIN mentorships other ON other.id = b.mid
   WHERE b.uid = ? AND b.cancelled_at IS NULL AND other.start < m.end AND m.start < other.end
 )`;

export const MENTORSHIP_LIST = `SELECT m.id, m.title, m.mentor, m.description, m.start, m.end, m.room, m.capacity, m.opens_at AS opensAt, m.session_id AS sessionId,
 (SELECT COUNT(*) FROM mentorship_bookings b WHERE b.mid = m.id AND b.cancelled_at IS NULL) AS enrolled,
 q.position, q.id AS bookingId, q.going_at IS NOT NULL AS going, q.checked_in_at IS NOT NULL AS checkedIn,
 CASE WHEN q.position <= m.capacity THEN 'confirmed' WHEN q.position IS NOT NULL THEN 'waiting' END AS status
 FROM mentorships m LEFT JOIN mentorship_queue_positions q ON q.mid = m.id AND q.uid = ?
 WHERE m.active = 1 ORDER BY m.start, m.id`;

// Quem tinha vaga confirmada e não leu o QR da sala até 10 min depois do início perde a vaga; a fila sobe sozinha.
// Roda uma vez por mentoria: quem é chamado depois disso pode fazer check-in até o fim.
export const NO_SHOW_DUE = 'SELECT 1 FROM mentorships WHERE swept = 0 AND active = 1 AND start + ? <= ? LIMIT 1';
export const NO_SHOW_CANCEL = `UPDATE mentorship_bookings SET cancelled_at = ?, cancellation_reason = 'no_show'
 WHERE cancelled_at IS NULL AND checked_in_at IS NULL AND id IN (
  SELECT q.id FROM mentorship_queue_positions q JOIN mentorships m ON m.id = q.mid
  WHERE m.swept = 0 AND m.active = 1 AND m.start + ? <= ? AND q.position <= m.capacity)`;
export const NO_SHOW_MARK = 'UPDATE mentorships SET swept = 1 WHERE swept = 0 AND start + ? <= ?';

export type Mentorship = {
 id: string; title: string; mentor: string; description: string; start: number; end: number;
 room: string; capacity: number; opensAt: number; sessionId?: string | null; enrolled: number; position: number | null; bookingId: number | null;
 going: number; checkedIn: number; status: 'confirmed' | 'waiting' | null;
};
