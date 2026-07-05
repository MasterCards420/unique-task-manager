-- Unique Tasks v2 — seed: labels, welcome board, due-reminder cron

insert into public.statuses (name, color, position, is_done, is_default) values
  ('לא התחיל',       '#797e93', 1024, false, true),
  ('בתהליך עבודה',   '#fdab3d', 2048, false, false),
  ('ממתין לאישור',   '#a25ddc', 3072, false, false),
  ('תקוע',           '#e2445c', 4096, false, false),
  ('הושלם',          '#00c875', 5120, true,  false);

insert into public.priorities (name, color, position, is_default) values
  ('דחוף',   '#e2445c', 1024, false),
  ('גבוה',   '#fdab3d', 2048, false),
  ('בינוני', '#579bfc', 3072, true),
  ('נמוך',   '#c4c4c4', 4096, false);

-- Welcome board: a working tour instead of an empty screen.
do $$
declare
  v_board uuid;
  v_group uuid;
  v_tips uuid;
  s_new uuid;      -- לא התחיל
  s_wip uuid;      -- בתהליך עבודה
  s_done uuid;     -- הושלם
  p_mid uuid;
  p_high uuid;
begin
  select id into s_new from public.statuses where name = 'לא התחיל';
  select id into s_wip from public.statuses where name = 'בתהליך עבודה';
  select id into s_done from public.statuses where name = 'הושלם';
  select id into p_mid from public.priorities where name = 'בינוני';
  select id into p_high from public.priorities where name = 'גבוה';

  insert into public.boards (name, color) values ('ברוכים הבאים 👋', '#1e3a5f') returning id into v_board;

  -- create_default_group trigger already made "משימות"; rename it for the tour.
  update public.board_groups set name = 'צעדים ראשונים', color = '#c9a84c'
  where board_id = v_board returning id into v_group;

  insert into public.board_groups (board_id, name, color) values (v_board, 'טיפים למתקדמים', '#579bfc')
  returning id into v_tips;

  insert into public.tasks (board_id, group_id, title, description, status_id, priority_id) values
    (v_board, v_group, 'לחצו על שורת משימה כדי לפתוח אותה — תיאור, תגובות, קבצים ויומן פעילות',
     'כל משימה היא שיחה: כתבו עדכונים בתגובות, צרפו קבצים, והיסטוריית השינויים נרשמת לבד.', s_wip, p_high),
    (v_board, v_group, 'שנו סטטוס בלחיצה על התא הצבעוני', null, s_new, p_mid),
    (v_board, v_group, 'גררו משימות בין קבוצות, וגררו קבוצות לשינוי סדר', null, s_new, p_mid),
    (v_board, v_group, 'הקצו משימה לחבר צוות — הוא יקבל התראה בפעמון', null, s_new, p_mid),
    (v_board, v_tips, 'הקימו לוח חדש מהכפתור בסרגל הצד — לוח לכל תחום או פרויקט גדול', null, s_new, p_mid),
    (v_board, v_tips, 'עברו לתצוגת קנבן מהכפתור בראש הלוח', null, s_new, p_mid),
    (v_board, v_tips, 'אדמין: הגדרות ← אוטומציות, למשל "כשמשימה הושלמה → העבר לקבוצת בוצע"', null, s_new, p_mid),
    (v_board, v_tips, 'אדמין: אשרו חברי צוות חדשים בעמוד הצוות אחרי שנרשמו', null, s_done, p_mid);
end;
$$;

-- Daily due-date reminders at 05:00 UTC (08:00 בישראל)
create extension if not exists pg_cron;
select cron.schedule('due-reminders', '0 5 * * *', $$select public.notify_due_tasks()$$);
