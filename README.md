# Rat Race (מרוץ העכברים)

משחק כלכלי לחינוך ילדים לאוריינות כלכלית, בהשראת קשפלואו 101.

## נקודת התחלה
הקוד הועתק מטופס העזר לקשפלואו 101 (cashflow.bulu.ltd, מאגר DOCTORLOLIL/cashflow) בדצמבר 2026:
- index.html: כל האתר בקובץ אחד (טופס שחקן, בנק, מסלול מהיר, חלומות, סיכום ותובנות, אפקטים וצלילים).
- supabase/schema.sql: מבנה השרת (טבלת docs אחת, הרשאות, Realtime).

## חשוב
- index.html עדיין מחובר לשרת של קשפלואו (giugtwsqnffzeezowcli). לפני שמשחקים כאן, להחליף בראש הסקריפט את SB_URL ו-SB_KEY לשרת של המשחק החדש (עוד לא הוחלט).
- .github/workflows/supabase-keepalive.yml: מעיר את שרת ה-Supabase כל 3 ימים.
