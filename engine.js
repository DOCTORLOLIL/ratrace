/* Rat Race game engine: rules and money only, no graphics.
   One state object (JSON-safe) + content object. Every move goes through act(). */
const RR = (function () {
  const EK = ['home', 'school', 'car', 'cc', 'retail', 'other'], LK = ['home', 'school', 'car', 'cc', 'retail'];
  const N = v => { const n = Number(v); return isFinite(n) ? n : 0; };

  /* ---------- random (seeded, stored in state) ---------- */
  function rand(S) { let s = S.rs >>> 0 || 1; s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; S.rs = s; return s / 4294967296; }
  const die = S => 1 + Math.floor(rand(S) * 6);
  function shuffled(S, n) { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand(S) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* ---------- setup ---------- */
  function newPlayer(C, i, def) {
    const r = C.professions[def.prof ?? i % C.professions.length];
    return {
      id: def.id || 'p' + i, uid: def.uid || null, name: def.name || 'שחקן ' + (i + 1), prof: r.name, bot: !!def.bot, quit: false, missed: 0,
      salary: r.salary, taxes: r.taxes, exp: { home: r.home, school: r.school, car: r.car, cc: r.cc, retail: r.retail, other: r.other },
      liab: { home: r.L_home, school: r.L_school, car: r.L_car, cc: r.L_cc, retail: r.L_retail }, perChild: r.child,
      kids: 0, cash: r.cash, loan: 0, assets: [], stocks: [], debts: [], pos: 0, charity: 0, down: 0,
      fast: false, ft: null, dream: def.dream ?? 0, dreamMul: 1, won: false, turns: 0, escapedAt: null, st: {}
    };
  }
  function create(C, defs, seed) {
    const S = { v: C.version, rs: (seed || Date.now()) >>> 0, players: [], cur: 0, round: 1, phase: 'roll', card: null, log: [], winner: null, dice: [] };
    S.players = defs.map((d, i) => newPlayer(C, i, d));
    S.decks = { small: shuffled(S, C.small.length), big: shuffled(S, C.big.length), market: shuffled(S, C.market.length), doodads: shuffled(S, C.doodads.length) };
    return S;
  }
  function draw(S, C, deck) { if (!S.decks[deck].length) S.decks[deck] = shuffled(S, C[deck].length); return C[deck][S.decks[deck].pop()]; }

  /* ---------- money ---------- */
  function calc(p) {
    const pas = p.assets.reduce((s, a) => s + N(a.cf), 0) + p.stocks.reduce((s, x) => s + N(x.div) * N(x.qty), 0);
    const exp = N(p.taxes) + EK.reduce((s, k) => s + N(p.exp[k]), 0) + N(p.kids) * N(p.perChild) + Math.round(N(p.loan) / 10) + p.debts.reduce((s, d) => s + N(d.pay), 0);
    return { pas, exp, inc: N(p.salary) + pas, cf: N(p.salary) + pas - exp };
  }
  const log = (S, p, text, amt) => { S.log.push({ r: S.round, p: p ? p.id : null, text, amt: amt || 0 }); if (S.log.length > 300) S.log.shift(); };
  const stat = (p, k, v) => { const s = p.st[k] || (p.st[k] = { n: 0, s: 0 }); s.n++; s.s += Math.abs(N(v)); };
  function loan(S, C, p, amt) { const u = C.rules.loan_unit; amt = Math.ceil(amt / u) * u; p.cash += amt; p.loan += amt; stat(p, 'loan', amt); log(S, p, 'הלוואה מהבנק', amt); }
  function pay(S, C, p, amt, why) { if (p.cash < amt && !p.fast) loan(S, C, p, amt - p.cash); p.cash -= amt; log(S, p, why, -amt); }
  const totalCash = (S, p) => p.cash;

  /* ---------- movement ---------- */
  function payday(S, C, p) { const c = calc(p); p.cash += c.cf; stat(p, 'pay', c.cf); log(S, p, C.mode === 'kids' ? 'דמי כיס' : 'יום משכורת', c.cf); if (p.cash < 0) loan(S, C, p, -p.cash); }
  function move(S, C, p, steps) {
    const B = p.fast ? C.ft_board : C.board;
    for (let i = 0; i < steps; i++) {
      p.pos = (p.pos + 1) % B.length;
      const t = p.fast ? B[p.pos].t : B[p.pos];
      if (!p.fast && t === 'pay') payday(S, C, p);
      if (p.fast && t === 'cfday') { p.cash += p.ft.cfday; log(S, p, 'יום תזרים', p.ft.cfday); }
    }
    land(S, C, p);
  }
  function land(S, C, p) {
    S.card = null;
    if (p.fast) return landFT(S, C, p);
    const t = C.board[p.pos];
    if (t === 'opp') { S.phase = 'opp'; return; }
    if (t === 'doodad') {
      const d = draw(S, C, 'doodads'); S.card = { deck: 'doodads', id: d.id };
      let a = d.pct_cash ? Math.floor(Math.max(0, p.cash) * d.pct_cash) : N(d.cost);
      if (d.per_child) a = a * N(p.kids);
      if (a > 0) { pay(S, C, p, a, 'הוצאה מותרת'); stat(p, 'doodad', a); }
      if (d.loan && (!d.per_child || p.kids)) { p.debts.push({ id: 'db' + S.round + p.id, name: 'הלוואה צרכנית', amount: d.loan, pay: d.pay }); log(S, p, 'נוצר חוב חדש', 0); }
      S.phase = 'end'; return;
    }
    if (t === 'market') { const m = draw(S, C, 'market'); S.card = { deck: 'market', id: m.id }; applyMarketAuto(S, C, m); S.phase = 'market'; return; }
    if (t === 'charity') { S.phase = 'charity'; return; }
    if (t === 'baby') { if (p.kids < C.rules.max_kids) { p.kids++; stat(p, 'kid', 0); log(S, p, C.mode === 'kids' ? 'אימץ חיית מחמד' : 'נולד ילד', 0); } S.phase = 'end'; return; }
    if (t === 'down') { const e = calc(p).exp; pay(S, C, p, e, 'פיטורים'); stat(p, 'down', e); p.down = C.rules.down_turns; S.phase = 'end'; return; }
    S.phase = 'end';
  }
  function landFT(S, C, p) {
    const b = C.ft_board[p.pos];
    if (b.t === 'deal') { S.card = { deck: 'ft_deals', id: C.ft_deals[b.deal].id, idx: b.deal }; S.phase = 'ftdeal'; return; }
    if (b.t === 'dream') {
      if (b.dream === p.dream) { S.card = { deck: 'dreams', idx: b.dream }; S.phase = 'dream'; return; }
      S.players.forEach(o => { if (o !== p && o.dream === b.dream && o.dreamMul < 2) { o.dreamMul = 2; log(S, o, 'החלום נתפס: המחיר כפול', 0); } });
      S.phase = 'end'; return;
    }
    if (b.t === 'charity') { S.phase = 'ftcharity'; return; }
    if (b.t === 'lawsuit' || b.t === 'audit') { const v = Math.floor(p.cash / 2); p.cash -= v; log(S, p, b.t === 'lawsuit' ? 'תביעה' : 'ביקורת מס', -v); }
    if (b.t === 'divorce') { log(S, p, 'גירושין', -p.cash); p.cash = 0; }
    if (b.t === 'health') { const d = die(S); if (d >= 4) { log(S, p, 'הוצאה רפואית', -p.cash); p.cash = 0; } }
    if (b.t === 'partner' || b.t === 'repairs') {
      const biz = p.ft.biz.filter(x => x.cf > 0).sort((a, c) => a.cf - c.cf)[0];
      if (biz) {
        if (b.t === 'repairs' && p.cash >= biz.cf * 10) { p.cash -= biz.cf * 10; log(S, p, 'תיקונים', -biz.cf * 10); }
        else { p.ft.biz = p.ft.biz.filter(x => x !== biz); p.ft.cfday -= biz.cf; log(S, p, 'איבד עסק', 0); }
      }
    }
    S.phase = 'end';
  }
  function applyMarketAuto(S, C, m) {
    S.players.forEach(p => {
      if (p.fast) return;
      if (m.effect === 'cf_change') p.assets.forEach(a => { if (m.targets.includes(a.cat)) { a.cf += m.amount; log(S, p, 'שינוי תזרים בעסק', 0); } });
      if (m.effect === 'forced_sale') p.assets.filter(a => m.targets.includes(a.cat)).forEach(a => { const v = N(a.down) * (m.mult || 2); p.cash += v; p.assets = p.assets.filter(x => x !== a); stat(p, 'sell', v); log(S, p, 'שותפות נמכרה', v); });
    });
  }
  const marketOffer = (m, a) => m.effect === 'offer_per_unit' ? m.offer * N(a.units || 1) * (a.cat === 'gold' ? 0 : 1) : (a.cat === 'gold' ? N(m.offer) * N(a.qty || 1) : N(m.offer));

  /* ---------- actions ---------- */
  function act(S, C, pid, type, a) {
    a = a || {};
    const p = S.players.find(x => x.id === pid); if (!p || p.quit) return { err: 'אין שחקן' };
    if (S.winner) return { err: 'המשחק הסתיים' };
    const mine = S.players[S.cur] === p, card = S.card && (S.card.deck === 'small' || S.card.deck === 'big') ? C[S.card.deck].find(x => x.id === S.card.id) : null;
    switch (type) {
      case 'roll': {
        if (!mine || S.phase !== 'roll') return { err: 'לא התור שלך' };
        if (p.down > 0) { p.down--; log(S, p, 'מפסיד תור (פיטורים)', 0); S.phase = 'end'; return next(S, C); }
        let n = p.fast ? 2 : 1;
        if (p.charity > 0) { n = Math.max(1, Math.min(p.fast ? 3 : 2, N(a.dice) || (p.fast ? 3 : 2))); p.charity--; }
        S.dice = Array.from({ length: n }, () => die(S)); p.turns++;
        move(S, C, p, S.dice.reduce((s, d) => s + d, 0)); return { ok: 1 };
      }
      case 'deal': {
        if (!mine || S.phase !== 'opp') return { err: 'לא עכשיו' };
        const d = draw(S, C, a.size === 'big' ? 'big' : 'small'); S.card = { deck: a.size === 'big' ? 'big' : 'small', id: d.id };
        if (d.kind === 'split' || d.kind === 'rsplit') { S.players.forEach(o => o.stocks.forEach(x => { if (x.sym === d.sym) x.qty = d.kind === 'split' ? x.qty * 2 : Math.floor(x.qty / 2); })); S.players.forEach(o => o.stocks = o.stocks.filter(x => x.qty > 0)); log(S, p, d.kind === 'split' ? 'פיצול מניה' : 'איחוד מניה', 0); S.phase = 'end'; }
        else if (d.kind === 'damage') { const own = p.assets.some(x => d.target === 'rental' ? ['condo', 'house', 'bighouse', 'duplex', 'plex', 'apartment'].includes(x.cat) : x.cat === d.target); if (own) pay(S, C, p, d.amount, 'נזק לנכס'); S.phase = 'end'; }
        else S.phase = 'deal';
        return { ok: 1, card: d };
      }
      case 'buy': {
        if (S.phase !== 'deal' || !card) return { err: 'אין עסקה' };
        const isStock = ['stock', 'fund', 'pref', 'bond'].includes(card.kind);
        if (!mine && !(isStock && card.buy === 'everyone')) return { err: 'רק מי שמשך את הקלף' };
        if (isStock) {
          const q = Math.floor(N(a.qty)); if (q <= 0) return { err: 'כמות' };
          const cost = q * card.price; if (p.cash < cost) return { err: 'short', short: cost - p.cash };
          p.cash -= cost; p.stocks.push({ sym: card.sym, qty: q, price: card.price, div: card.div || 0 }); stat(p, 'stock', cost); log(S, p, 'קנה ' + q + ' ' + (card.name || card.sym), -cost);
          if (mine) S.phase = 'end'; return { ok: 1 };
        }
        if (p.cash < card.down) return { err: 'short', short: card.down - p.cash };
        p.cash -= card.down; p.assets.push({ id: card.id + '_' + S.round + '_' + p.id, cat: card.cat, name: card.name, cost: card.cost, down: card.down, mort: card.mort, cf: card.cf, units: card.units, qty: card.qty });
        stat(p, 'buy', card.down); log(S, p, 'קנה ' + card.name, -card.down); S.phase = 'end'; return { ok: 1 };
      }
      case 'sell_stock': {
        if (S.phase !== 'deal' || !card || !card.sym || !card.price) return { err: 'אין מחיר' };
        let q = Math.floor(N(a.qty)); const have = p.stocks.filter(x => x.sym === card.sym).reduce((s, x) => s + x.qty, 0); if (q <= 0 || q > have) return { err: 'כמות' };
        const got = q * card.price; p.cash += got;
        for (const x of p.stocks) { if (x.sym !== card.sym || !q) continue; const t = Math.min(q, x.qty); x.qty -= t; q -= t; }
        p.stocks = p.stocks.filter(x => x.qty > 0); stat(p, 'sell', got); log(S, p, 'מכר ' + (card.name || card.sym), got); return { ok: 1 };
      }
      case 'sell_asset': {
        if (S.phase !== 'market') return { err: 'אין קלף שוק' };
        const m = C.market.find(x => x.id === S.card.id), as = p.assets.find(x => x.id === a.id);
        if (!as || !m.targets.includes(as.cat) || !['offer', 'offer_per_unit', 'sale_cf_drop'].includes(m.effect)) return { err: 'לא מתאים' };
        const o = marketOffer(m, as), net = o - N(as.mort); p.cash += net; p.assets = p.assets.filter(x => x !== as); stat(p, 'sell', net); log(S, p, 'מכר ' + as.name, net);
        if (p.cash < 0) loan(S, C, p, -p.cash); return { ok: 1 };
      }
      case 'donate': {
        if (!mine || (S.phase !== 'charity' && S.phase !== 'ftcharity')) return { err: 'לא עכשיו' };
        const v = S.phase === 'ftcharity' ? C.rules.ft_charity : Math.round(calc(p).inc * C.rules.charity_pct);
        if (p.cash < v) return { err: 'short', short: v - p.cash };
        p.cash -= v; p.charity = C.rules.charity_turns; stat(p, 'charity', v); log(S, p, 'תרומה', -v); S.phase = 'end'; return { ok: 1 };
      }
      case 'loan': { if (p.fast) return { err: 'אין הלוואות במסלול המהיר' }; loan(S, C, p, N(a.amount) || C.rules.loan_unit); return { ok: 1 }; }
      case 'repay': {
        if (a.what === 'loan') { const v = Math.min(p.loan, Math.floor(N(a.amount) / C.rules.loan_unit) * C.rules.loan_unit); if (v <= 0 || p.cash < v) return { err: 'סכום' }; p.cash -= v; p.loan -= v; stat(p, 'repay', v); log(S, p, 'החזר הלוואה', -v); return { ok: 1 }; }
        if (LK.includes(a.what)) { const v = p.liab[a.what]; if (!v || p.cash < v) return { err: 'סכום' }; p.cash -= v; p.liab[a.what] = 0; p.exp[a.what] = 0; stat(p, 'repay', v); log(S, p, 'סגירת חוב', -v); return { ok: 1 }; }
        const d = p.debts.find(x => x.id === a.what); if (!d || p.cash < d.amount) return { err: 'סכום' }; p.cash -= d.amount; p.debts = p.debts.filter(x => x !== d); stat(p, 'repay', d.amount); log(S, p, 'סגירת חוב', -d.amount); return { ok: 1 };
      }
      case 'enter_fast': {
        const c = calc(p); if (p.fast || c.pas <= c.exp) return { err: 'עוד לא' };
        const base = c.pas * C.rules.ft_mult; p.fast = true; p.pos = 0; p.charity = 0; p.down = 0; p.ft = { base, cfday: base, biz: [] }; p.cash += base; p.escapedAt = p.turns; stat(p, 'fast', 0); log(S, p, 'יצא ממרוץ העכברים', base); return { ok: 1 };
      }
      case 'ftbuy': {
        if (!mine || S.phase !== 'ftdeal') return { err: 'לא עכשיו' };
        const d = C.ft_deals[S.card.idx]; if (p.cash < d.cost) return { err: 'short', short: d.cost - p.cash };
        p.cash -= d.cost; let cf = d.once ? 0 : d.value, once = 0;
        if (d.dice_min) { const r = die(S); S.dice = [r]; const ok = r >= d.dice_min; if (d.once) once = ok ? d.value : 0; else cf = ok ? d.value : 0; }
        p.cash += once; p.ft.biz.push({ name: d.name, cost: d.cost, cf }); p.ft.cfday += cf; stat(p, 'buy', d.cost); log(S, p, 'קנה ' + d.name, once - d.cost);
        if (p.ft.cfday - p.ft.base >= C.rules.ft_goal) win(S, p, 'goal');
        S.phase = 'end'; return { ok: 1 };
      }
      case 'buydream': {
        if (!mine || S.phase !== 'dream') return { err: 'לא עכשיו' };
        const price = C.dreams[p.dream].price * p.dreamMul; if (p.cash < price) return { err: 'short', short: price - p.cash };
        p.cash -= price; log(S, p, 'קנה את החלום', -price); win(S, p, 'dream'); return { ok: 1 };
      }
      case 'pass': { if (!mine) return { err: 'לא התור שלך' }; if (['opp', 'deal', 'market', 'charity', 'ftcharity', 'ftdeal', 'dream'].includes(S.phase)) S.phase = 'end'; return { ok: 1 }; }
      case 'end': { if (!mine || S.phase !== 'end') return { err: 'לא עכשיו' }; return next(S, C); }
    }
    return { err: 'פעולה לא מוכרת' };
  }
  function win(S, p, how) { p.won = true; S.winner = { id: p.id, how }; S.phase = 'over'; stat(p, 'win', 0); log(S, p, 'ניצח!', 0); }
  function next(S, C) { S.card = null; S.dice = []; let k = 0; do { S.cur = (S.cur + 1) % S.players.length; if (S.cur === 0) S.round++; } while (S.players[S.cur].quit && ++k < S.players.length); S.phase = 'roll'; S.turnAt = Date.now(); return { ok: 1 }; }
  // a player leaves the game for good; if one player is left, they win
  function quit(S, C, pid) { const p = S.players.find(x => x.id === pid); if (!p || p.quit || S.winner) return; p.quit = true; log(S, p, 'פרש מהמשחק', 0); const left = S.players.filter(x => !x.quit); if (left.length === 1) { win(S, left[0], 'quit'); return; } if (S.players[S.cur] === p) next(S, C); }

  /* ---------- simple bot ---------- */
  function bot(S, C) {
    const p = S.players[S.cur], c = calc(p), u = C.rules.loan_unit, sc = C.scale || 1, safe = x => calc(p).cf - Math.ceil(x / u) * u / 10 > 200 * sc;
    if (S.phase === 'roll') { if (!p.fast && c.pas > c.exp) act(S, C, p.id, 'enter_fast'); return act(S, C, p.id, 'roll', { dice: 3 }); }
    if (S.phase === 'opp') return act(S, C, p.id, 'deal', { size: p.cash > 8000 * sc || (c.cf > 2000 * sc) ? 'big' : 'small' });
    if (S.phase === 'deal') {
      const d = C[S.card.deck].find(x => x.id === S.card.id);
      S.players.forEach(o => { if (o.bot && d.sym && d.high && d.price >= d.high) { const q = o.stocks.filter(x => x.sym === d.sym).reduce((s, x) => s + x.qty, 0); if (q) act(S, C, o.id, 'sell_stock', { qty: q }); } });
      if (d.kind === 'asset' && d.cf > 0 && (d.down <= p.cash || safe(d.down - p.cash))) { if (d.down > p.cash) act(S, C, p.id, 'loan', { amount: d.down - p.cash }); return act(S, C, p.id, 'buy'); }
      if (['stock', 'fund'].includes(d.kind) && d.low && d.price <= d.low && p.cash > 1000 * sc) return act(S, C, p.id, 'buy', { qty: Math.floor(p.cash * 0.6 / d.price) || 1 });
      if (['pref', 'bond'].includes(d.kind) && p.cash > d.price * 3) return act(S, C, p.id, 'buy', { qty: Math.floor(p.cash * 0.5 / d.price) });
      return act(S, C, p.id, 'pass');
    }
    if (S.phase === 'market') {
      const m = C.market.find(x => x.id === S.card.id);
      S.players.filter(o => o.bot).forEach(o => o.assets.filter(a => m.targets.includes(a.cat)).forEach(a => { const off = marketOffer(m, a); if (off - a.mort >= Math.max(2 * a.down, a.cf * 24)) act(S, C, o.id, 'sell_asset', { id: a.id }); }));
      return act(S, C, p.id, 'pass');
    }
    if (S.phase === 'charity' || S.phase === 'ftcharity') { const v = S.phase === 'ftcharity' ? C.rules.ft_charity : c.inc * C.rules.charity_pct; return v * 4 < p.cash ? act(S, C, p.id, 'donate') : act(S, C, p.id, 'pass'); }
    if (S.phase === 'ftdeal') { const d = C.ft_deals[S.card.idx]; return p.cash >= d.cost && (!d.dice_min || p.cash > d.cost * 3) ? act(S, C, p.id, 'ftbuy') : act(S, C, p.id, 'pass'); }
    if (S.phase === 'dream') { const r = act(S, C, p.id, 'buydream'); return r.err ? act(S, C, p.id, 'pass') : r; }
    if (S.phase === 'end') {
      if (!p.fast) { if (p.loan && p.cash > p.loan + 3000 * sc) act(S, C, p.id, 'repay', { what: 'loan', amount: p.loan }); }
      return act(S, C, p.id, 'end');
    }
  }

  return { create, act, calc, bot, quit, EK, LK };
})();
if (typeof module !== 'undefined') module.exports = RR;
