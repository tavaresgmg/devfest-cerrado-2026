UPDATE mentorships SET active = 0
WHERE id IN ('dfc26-mentoria-alyce-suza-1', 'dfc26-mentoria-alyce-suza-2');

UPDATE mentorship_bookings
SET cancelled_at = CAST(unixepoch('subsec') * 1000 AS INTEGER), cancellation_reason = 'mentoria_cancelada'
WHERE mid IN ('dfc26-mentoria-alyce-suza-1', 'dfc26-mentoria-alyce-suza-2') AND cancelled_at IS NULL;
