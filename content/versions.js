/* Builds the playable content for a version: 'adult' (same amounts) or 'kids' (amounts ÷100, stock prices ÷10).
   RR_version(RR_CONTENT, RR_TEXTS, mode) -> content object the engine and page use. */
function RR_version(base, X, mode) {
  const C = JSON.parse(JSON.stringify(base)), K = mode === 'kids', i = K ? 1 : 0;
  // kids money: ÷100, never rounds a real amount down to 0
  const k = v => { if (!K || v == null) return v; const r = v / 100; if (r === 0) return 0; let n = Math.round(r); if (n === 0) n = r > 0 ? 1 : -1; return n; };
  const kp = v => (!K || v == null) ? v : Math.max(1, Math.round(v / 10));
  C.mode = K ? 'kids' : 'adult';
  C.scale = K ? 0.01 : 1;
  C.words = K ? { mort: 'הלוואה', cf: 'רווח', salary: 'דמי כיס', kid: 'חיית מחמד', kids: 'חיות', prof: 'עבודה' }
              : { mort: 'משכנתא', cf: 'תזרים', salary: 'משכורת', kid: 'ילד', kids: 'ילדים', prof: 'מקצוע' };
  for (const c in X.cat) C.cat_names[c] = X.cat[c][i];
  C.ticks = {}; for (const s in X.tick) C.ticks[s] = { name: X.tick[s][i][0], sym: X.tick[s][i][1] };
  for (const deck of ['small', 'big']) for (const d of C[deck]) {
    const t = X.cards[d.id]; d.text = t ? t[i] : '';
    if (d.kind === 'asset') { d.name = C.cat_names[d.cat]; d.cost = k(d.cost); d.down = k(d.down); d.mort = k(d.mort); d.cf = k(d.cf); if (d.resale) d.resale = d.resale.map(k); }
    else if (d.kind === 'damage') { d.name = (X.damage[d.id] || ['נזק', 'נזק'])[i]; d.amount = k(d.amount); }
    else if (d.sym) {
      const tk = C.ticks[d.sym]; d.name = tk ? tk.name : d.sym; d.tick = tk ? tk.sym : d.sym;
      if (d.price) { d.price = kp(d.price); d.low = kp(d.low); d.high = kp(d.high); if (d.div) d.div = Math.max(1, Math.round(K ? d.div / 10 : d.div)); }
    }
  }
  const BUY = K ? ['ילד מהשכונה רוצה', 'חבר מהכיתה רוצה', 'בן דוד רוצה', 'ילד חדש רוצה', 'מועדון הנוער רוצה'] : ['משקיע מחפש', 'קונה עם מזומן מחפש', 'חברת השקעות רוצה', 'זוג צעיר מחפש', 'קרן נדל"ן קונה'];
  C.market.forEach((m, n) => {
    const t = m.targets.map(x => C.cat_names[x] || x).join(' / ');
    if (m.offer != null) m.offer = k(m.offer); if (m.amount != null) m.amount = k(m.amount); if (m.cf != null) m.cf = k(m.cf);
    m.title = m.effect === 'cf_change' ? (K ? 'הערוץ/החנות מצליחים' : 'העסק הקטן משתפר') : m.effect === 'forced_sale' ? (K ? 'החבר מכר את הדוכן' : 'המייסד מכר את העסק') : m.effect === 'sale_cf_drop' ? 'קונה בתשלומים' : BUY[n % 5] + ' ' + t;
  });
  C.doodads.forEach((d, n) => { d.name = (X.dood[n] || ['הוצאה', 'הוצאה'])[i]; d.cost = k(d.cost); if (d.loan) { d.loan = k(d.loan); d.pay = k(d.pay); } });
  C.ft_deals.forEach((d, n) => { d.name = (X.ft[n] || [d.name, d.name])[i]; d.cost = k(d.cost); d.value = k(d.value); });
  C.dreams.forEach((d, n) => { d.name = (X.dream[n] || [d.name, d.name])[i]; d.price = k(d.price); });
  C.professions.forEach((p, n) => { p.name = (X.prof[n] || [p.name, p.name])[i]; for (const f in p) if (f !== 'name' && typeof p[f] === 'number') p[f] = K ? (p[f] ? Math.max(1, Math.round(p[f] / 100)) : 0) : p[f]; });
  const R = C.rules; R.loan_unit = K ? 10 : R.loan_unit; R.ft_goal = k(R.ft_goal); R.ft_charity = k(R.ft_charity); if (R.small_max_down) R.small_max_down = k(R.small_max_down);
  return C;
}
if (typeof module !== 'undefined') module.exports = RR_version;
