# Unique Tasks — מערכת ניהול המשימות של יוניק גרופ

תחליף פנימי ל-Monday.com: לוחות משותפים, משימות עם אחראי/לקוח/סטטוס/דדליין,
תגובות וקבצים, התראות בזמן אמת, אוטומציות, עברית ו-RTL מקצה לקצה.

## סטאק
- **Frontend:** React 19 + Vite + TypeScript, Tailwind v4, base-ui (shadcn), TanStack Query, dnd-kit, Heebo.
- **Backend:** Supabase — פרויקט `unique-tasks` (ref: `nsdobvywkmlxeneuqyjb`, Frankfurt). Postgres + Auth + Realtime + Storage + pg_cron.
- הלוגיקה השיתופית (יומן פעילות, התראות, אוטומציות, תזכורות דדליין) רצה **בטריגרים ב-DB** — לא בצד לקוח.
- הסכמה מנוהלת ב-`supabase/migrations/` (git). שינוי סכמה = קובץ migration חדש + `supabase db push`.

## הרצה מקומית
```bash
npm install
npm run dev          # http://localhost:5173
```
`.env` (מחויב, קיים בריפו-מקומי): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
`.env.local` (לא בגיט): סיסמת DB, service key, סיסמת האדמין הראשונית.

## פרודקשן
- **כתובת לצוות: https://unique-tasks-two.vercel.app**
- פרויקט Vercel: `unique-tasks` (חשבון nadavbaron23-1247) · ריפו: `github.com/Uniquemarketing420/unique-task-manager`.
- **דיפלוי מחדש** (אחרי שינויים): `vercel deploy --prod --yes` מתוך הריפו.
- **דיפלוי אוטומטי מ-GitHub** (אופציונלי): החיבור נכשל מה-CLI כי ל-GitHub app של Vercel אין גישה ל-Uniquemarketing420 — מתקנים פעם אחת בדשבורד: ‏Vercel ← Project Settings ← Git ← Connect ואישור הרשאה ל-Uniquemarketing420. מאז — כל push ל-main נפרס לבד.
- ⚠️ הריפו ב-GitHub **ציבורי**. אין בו סודות (רק ה-anon key שממילא ציבורי ב-client), אבל לכלי פנימי מומלץ להפוך ל-private: ‏GitHub ← Settings ← Danger Zone ← Change visibility.

## צירוף חבר צוות
1. שולחים לו את כתובת המערכת.
2. הוא נרשם (הרשמה ← שם + אימייל + סיסמה ≥ 8 תווים).
3. אדמין מאשר אותו בעמוד **צוות** — המסך של הנרשם נפתח מיד, בלי רענון.

אדמין ראשון: `marketing@uniquehotels.co.il` (מוגדר ב-migration; סיסמה ראשונית ב-`.env.local` — מומלץ להחליף בהגדרות ← שינוי סיסמה).

## תפעול חשוב
- **Supabase חינמי מושהה אחרי ~שבוע ללא שימוש.** שימוש יומי של הצוות מונע זאת. ליתר ביטחון מומלץ להוסיף ב-n8n בקשת HTTP יומית ל:
  `https://nsdobvywkmlxeneuqyjb.supabase.co/rest/v1/statuses?select=id&limit=1` עם header ‏`apikey: <ANON_KEY>`.
- תזכורות דדליין נשלחות כל בוקר (08:00 שעון ישראל) ע"י pg_cron בתוך ה-DB.
- מגבלות free tier: ‏500MB DB ‏(שנים של משימות), ‏1GB storage לקבצים (מוגבל 25MB לקובץ בצד לקוח).

## היסטוריה
- **v1 (מרץ 2026):** ניסיון ראשון — לוחות פר-משתמש, סכמה ב-DB שאבד (פרויקט Supabase הושהה/נמחק: `lpizbhnhiuebgllbmbxe`). אם הוזן שם מידע אמיתי — שחזור דרך dashboard של חשבון ה-Supabase המקורי, לפני שיימחק סופית.
- **v2 (יולי 2026):** בנייה מחדש — לוחות משותפים, migrations מנוהלים, טריגרים, ראה `docs/superpowers/specs/2026-07-05-unique-tasks-v2-design.md`.
