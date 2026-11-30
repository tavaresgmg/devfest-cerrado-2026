INSERT OR IGNORE INTO mentorships(id,title,mentor,start,end,room,capacity,opens_at)
SELECT 'dfc26-mentoria-vanessa-sousa-2',title,mentor,900,930,'Mentorias · Mesa 6',capacity,opens_at FROM mentorships WHERE id='dfc26-mentoria-vanessa-sousa-1';

UPDATE mentorships SET swept=CASE WHEN 600 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=600,end=630,room='Mentorias · Mesa 1',active=1 WHERE id='dfc26-mentoria-arnaldo-gualberto-1' AND (start!=600 OR end!=630 OR room!='Mentorias · Mesa 1' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 600 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=600,end=630,room='Mentorias · Mesa 3',active=1 WHERE id='dfc26-mentoria-marco-tulio-1' AND (start!=600 OR end!=630 OR room!='Mentorias · Mesa 3' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 600 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=600,end=630,room='Mentorias · Mesa 4',active=1 WHERE id='dfc26-mentoria-rodrigo-geraldino-1' AND (start!=600 OR end!=630 OR room!='Mentorias · Mesa 4' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 600 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=600,end=630,room='Mentorias · Mesa 5',active=1 WHERE id='dfc26-mentoria-alyce-suza-1' AND (start!=600 OR end!=630 OR room!='Mentorias · Mesa 5' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 630 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=630,end=660,room='Mentorias · Mesa 1',active=1 WHERE id='dfc26-mentoria-arnaldo-gualberto-2' AND (start!=630 OR end!=660 OR room!='Mentorias · Mesa 1' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 630 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=630,end=660,room='Mentorias · Mesa 3',active=1 WHERE id='dfc26-mentoria-marco-tulio-2' AND (start!=630 OR end!=660 OR room!='Mentorias · Mesa 3' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 630 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=630,end=660,room='Mentorias · Mesa 4',active=1 WHERE id='dfc26-mentoria-rodrigo-geraldino-2' AND (start!=630 OR end!=660 OR room!='Mentorias · Mesa 4' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 630 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=630,end=660,room='Mentorias · Mesa 5',active=1 WHERE id='dfc26-mentoria-alyce-suza-2' AND (start!=630 OR end!=660 OR room!='Mentorias · Mesa 5' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 660 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=660,end=690,room='Mentorias · Mesa 1',active=1 WHERE id='dfc26-mentoria-vitor-vieira-1' AND (start!=660 OR end!=690 OR room!='Mentorias · Mesa 1' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 660 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=660,end=690,room='Mentorias · Mesa 2',active=1 WHERE id='dfc26-mentoria-yasmin-vitoria-1' AND (start!=660 OR end!=690 OR room!='Mentorias · Mesa 2' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 660 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=660,end=690,room='Mentorias · Mesa 3',active=1 WHERE id='dfc26-mentoria-jose-mario-1' AND (start!=660 OR end!=690 OR room!='Mentorias · Mesa 3' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 660 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=660,end=690,room='Mentorias · Mesa 4',active=1 WHERE id='dfc26-mentoria-fabio-xavier-1' AND (start!=660 OR end!=690 OR room!='Mentorias · Mesa 4' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 660 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=660,end=690,room='Mentorias · Mesa 5',active=1 WHERE id='dfc26-mentoria-rubens-zimbres-1' AND (start!=660 OR end!=690 OR room!='Mentorias · Mesa 5' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 660 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=660,end=690,room='Mentorias · Mesa 6',active=1 WHERE id='dfc26-mentoria-debora-sales-1' AND (start!=660 OR end!=690 OR room!='Mentorias · Mesa 6' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 690 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=690,end=720,room='Mentorias · Mesa 1',active=1 WHERE id='dfc26-mentoria-vitor-vieira-2' AND (start!=690 OR end!=720 OR room!='Mentorias · Mesa 1' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 690 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=690,end=720,room='Mentorias · Mesa 2',active=1 WHERE id='dfc26-mentoria-yasmin-vitoria-2' AND (start!=690 OR end!=720 OR room!='Mentorias · Mesa 2' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 690 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=690,end=720,room='Mentorias · Mesa 3',active=1 WHERE id='dfc26-mentoria-jose-mario-2' AND (start!=690 OR end!=720 OR room!='Mentorias · Mesa 3' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 690 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=690,end=720,room='Mentorias · Mesa 4',active=1 WHERE id='dfc26-mentoria-isabella-castro-1' AND (start!=690 OR end!=720 OR room!='Mentorias · Mesa 4' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 690 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=690,end=720,room='Mentorias · Mesa 5',active=1 WHERE id='dfc26-mentoria-rubens-zimbres-2' AND (start!=690 OR end!=720 OR room!='Mentorias · Mesa 5' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 690 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=690,end=710,room='Mentorias · Mesa 6',active=1 WHERE id='dfc26-mentoria-joseph-alexandre-1' AND (start!=690 OR end!=710 OR room!='Mentorias · Mesa 6' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 810 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=810,end=840,room='Mentorias · Mesa 1',active=1 WHERE id='dfc26-mentoria-pedro-lara-1' AND (start!=810 OR end!=840 OR room!='Mentorias · Mesa 1' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 810 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=810,end=840,room='Mentorias · Mesa 2',active=1 WHERE id='dfc26-mentoria-italo-marques-1' AND (start!=810 OR end!=840 OR room!='Mentorias · Mesa 2' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 810 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=810,end=840,room='Mentorias · Mesa 3',active=1 WHERE id='dfc26-mentoria-henrique-martins-1' AND (start!=810 OR end!=840 OR room!='Mentorias · Mesa 3' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 810 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=810,end=840,room='Mentorias · Mesa 4',active=1 WHERE id='dfc26-mentoria-giovanna-e-luca-1' AND (start!=810 OR end!=840 OR room!='Mentorias · Mesa 4' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 810 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=810,end=840,room='Mentorias · Mesa 5',active=1 WHERE id='dfc26-mentoria-igor-franca-1' AND (start!=810 OR end!=840 OR room!='Mentorias · Mesa 5' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 810 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=810,end=840,room='Mentorias · Mesa 6',active=1 WHERE id='dfc26-mentoria-camis-moreira-1' AND (start!=810 OR end!=840 OR room!='Mentorias · Mesa 6' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 840 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=840,end=870,room='Mentorias · Mesa 1',active=1 WHERE id='dfc26-mentoria-pedro-lara-2' AND (start!=840 OR end!=870 OR room!='Mentorias · Mesa 1' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 840 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=840,end=870,room='Mentorias · Mesa 2',active=1 WHERE id='dfc26-mentoria-italo-marques-2' AND (start!=840 OR end!=870 OR room!='Mentorias · Mesa 2' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 840 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=840,end=870,room='Mentorias · Mesa 3',active=1 WHERE id='dfc26-mentoria-henrique-martins-2' AND (start!=840 OR end!=870 OR room!='Mentorias · Mesa 3' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 840 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=840,end=870,room='Mentorias · Mesa 4',active=1 WHERE id='dfc26-mentoria-giovanna-e-luca-2' AND (start!=840 OR end!=870 OR room!='Mentorias · Mesa 4' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 840 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=840,end=870,room='Mentorias · Mesa 5',active=1 WHERE id='dfc26-mentoria-igor-franca-2' AND (start!=840 OR end!=870 OR room!='Mentorias · Mesa 5' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 840 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=840,end=870,room='Mentorias · Mesa 6',active=1 WHERE id='dfc26-mentoria-camis-moreira-2' AND (start!=840 OR end!=870 OR room!='Mentorias · Mesa 6' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 870 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=870,end=900,room='Mentorias · Mesa 1',active=1 WHERE id='dfc26-mentoria-sandro-moreira-1' AND (start!=870 OR end!=900 OR room!='Mentorias · Mesa 1' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 870 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=870,end=900,room='Mentorias · Mesa 2',active=1 WHERE id='dfc26-mentoria-maria-luize-1' AND (start!=870 OR end!=900 OR room!='Mentorias · Mesa 2' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 870 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=870,end=900,room='Mentorias · Mesa 3',active=1 WHERE id='dfc26-mentoria-eryk-fontes-1' AND (start!=870 OR end!=900 OR room!='Mentorias · Mesa 3' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 870 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=870,end=900,room='Mentorias · Mesa 4',active=1 WHERE id='dfc26-mentoria-ana-luiza-reis-1' AND (start!=870 OR end!=900 OR room!='Mentorias · Mesa 4' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 870 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=870,end=900,room='Mentorias · Mesa 6',active=1 WHERE id='dfc26-mentoria-vanessa-sousa-1' AND (start!=870 OR end!=900 OR room!='Mentorias · Mesa 6' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 900 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=900,end=930,room='Mentorias · Mesa 1',active=1 WHERE id='dfc26-mentoria-sandro-moreira-2' AND (start!=900 OR end!=930 OR room!='Mentorias · Mesa 1' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 900 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=900,end=930,room='Mentorias · Mesa 2',active=1 WHERE id='dfc26-mentoria-maria-luize-2' AND (start!=900 OR end!=930 OR room!='Mentorias · Mesa 2' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 900 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=900,end=930,room='Mentorias · Mesa 3',active=1 WHERE id='dfc26-mentoria-eryk-fontes-2' AND (start!=900 OR end!=930 OR room!='Mentorias · Mesa 3' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 900 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=900,end=930,room='Mentorias · Mesa 4',active=1 WHERE id='dfc26-mentoria-ana-luiza-reis-2' AND (start!=900 OR end!=930 OR room!='Mentorias · Mesa 4' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 900 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=900,end=930,room='Mentorias · Mesa 6',active=1 WHERE id='dfc26-mentoria-vanessa-sousa-2' AND (start!=900 OR end!=930 OR room!='Mentorias · Mesa 6' OR active!=1);

UPDATE mentorships SET swept=CASE WHEN 675 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=675,end=765 WHERE session_id='dfc26-h9' AND active=1 AND (start!=675 OR end!=765);

UPDATE mentorships SET swept=CASE WHEN 855 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=855,end=885 WHERE session_id='dfc26-h12' AND active=1 AND (start!=855 OR end!=885);

UPDATE mentorships SET swept=CASE WHEN 885 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=885,end=915 WHERE session_id='dfc26-h14' AND active=1 AND (start!=885 OR end!=915);

UPDATE mentorships SET swept=CASE WHEN 915 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=915,end=975 WHERE session_id='dfc26-h15' AND active=1 AND (start!=915 OR end!=975);

UPDATE mentorships SET swept=CASE WHEN 975 <= CAST(strftime('%H','now','-3 hours') AS INTEGER)*60+CAST(strftime('%M','now','-3 hours') AS INTEGER) THEN 1 ELSE 0 END,start=975,end=1035 WHERE session_id='dfc26-h19' AND active=1 AND (start!=975 OR end!=1035);

UPDATE mentorships SET active=0 WHERE id IN ('dfc26-mentoria-michael-1','dfc26-mentoria-michael-2');
