UPDATE mentorship_bookings SET cancelled_at = NULL, cancellation_reason = NULL
WHERE cancellation_reason = 'no_show' AND mid IN (
 SELECT id FROM mentorships WHERE active = 1 AND id LIKE 'dfc26-mentoria-%' AND start IN (600,630)
);

UPDATE mentorships SET active = 1 WHERE id IN ('dfc26-mentoria-alyce-suza-1', 'dfc26-mentoria-alyce-suza-2');

UPDATE mentorships SET
 start = start + CASE WHEN start < 720 THEN 75 ELSE 45 END,
 end = end + CASE WHEN start < 720 THEN 75 ELSE 45 END,
 swept = 0
WHERE id LIKE 'dfc26-mentoria-%' AND start IN (600,630,660,690,810,840,870,900);

UPDATE mentorships SET start = 675, end = 765, swept = 0 WHERE session_id = 'dfc26-h9';

UPDATE mentorships SET start = 765, end = 795, swept = 0 WHERE session_id = 'dfc26-h12';

UPDATE mentorships SET start = 855, end = 885, swept = 0 WHERE session_id = 'dfc26-h14';

UPDATE mentorships SET start = 885, end = 975, swept = 0 WHERE session_id = 'dfc26-h15';

UPDATE mentorships SET start = 990, end = 1050, swept = 0 WHERE session_id = 'dfc26-h19';
