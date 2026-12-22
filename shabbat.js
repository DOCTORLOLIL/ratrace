/* Shabbat and Yom Tov closure: from candle lighting to havdalah (Jerusalem times, from Hebcal).
   If the times can't be loaded, a safe fallback closes Friday 15:00 to Saturday 20:00 (Israel time). */
(function () {
  const show = until => {
    if (document.getElementById('shabbat')) return;
    const d = document.createElement('div'); d.id = 'shabbat';
    d.style.cssText = 'position:fixed;inset:0;z-index:999;display:grid;place-items:center;text-align:center;padding:24px;background:radial-gradient(circle at 50% 40%,#1d2f6b,#050a1c);color:#f4eedb;font:20px/1.6 Rubik,system-ui,sans-serif';
    d.innerHTML = `<div><div style="font-size:72px">🕯️🕯️</div><h1 style="font-size:44px;margin:8px 0;background:linear-gradient(135deg,#7a5410,#fff3c4 35%,#d9b23f 55%,#7a5410);-webkit-background-clip:text;background-clip:text;color:transparent">שבת שלום</h1><p>המשחק סגור בשבת ובחג.<br>${until ? 'נפתח שוב במוצאי שבת/חג, ב-' + until.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' }) : 'נפתח שוב במוצאי שבת/חג.'}</p></div>`;
    document.body.append(d);
  };
  const il = () => { const p = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jerusalem', weekday: 'short', hour: 'numeric', hour12: false }).formatToParts(new Date()); return { day: p.find(x => x.type === 'weekday').value, h: +p.find(x => x.type === 'hour').value % 24 }; };
  const fallback = () => { const t = il(); return (t.day === 'Fri' && t.h >= 15) || (t.day === 'Sat' && t.h < 20); };
  let spans = null;
  function check() {
    const now = Date.now();
    if (spans) { const s = spans.find(x => now >= x[0] && now < x[1]); if (s) show(new Date(s[1])); else { const d = document.getElementById('shabbat'); if (d) d.remove(); } }
    else if (fallback()) show(null);
  }
  // candle lighting → next havdalah, for Shabbat and Yom Tov alike
  fetch('https://www.hebcal.com/shabbat?cfg=json&geonameid=281184&M=on&b=40&leyning=off')
    .then(r => r.json()).then(j => {
      const it = (j.items || []).filter(x => x.category === 'candles' || x.category === 'havdalah').map(x => ({ c: x.category, t: Date.parse(x.date) })).sort((a, b) => a.t - b.t);
      const out = []; let open = null;
      for (const x of it) { if (x.c === 'candles' && open == null) open = x.t; if (x.c === 'havdalah' && open != null) { out.push([open, x.t]); open = null; } }
      spans = out.length ? out : null;
    }).catch(() => { }).finally(check);
  check(); setInterval(check, 60000);
})();
