UPDATE mentorships
SET start = 885, end = 945,
    swept = CASE WHEN 885 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60 + CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END
WHERE session_id = 'dfc26-h15' AND active = 1 AND (start <> 885 OR end <> 945);

UPDATE mentorships
SET start = 945, end = 975,
    swept = CASE WHEN 945 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60 + CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END
WHERE session_id = 'dfc26-h14' AND active = 1 AND (start <> 945 OR end <> 975);
