/* Hamster-wheel board view: a mouse runs in a wheel, the pizza of spaces turns behind it.
   No dice shown: the mouse simply runs the number of spaces. Same API as before: sync(S), play(S, prev, done). */
function Wheel(el, C, colors) {
  const NS = 'http://www.w3.org/2000/svg', reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COL = { opp: '#2e8b57', doodad: '#c8202f', market: '#1f4e9c', pay: '#e0a100', charity: '#d4537e', baby: '#00a383', down: '#5b5b5b',
    deal: '#2e8b57', dream: '#7b4fc9', cfday: '#e0a100', lawsuit: '#444', audit: '#444', divorce: '#444', health: '#444', partner: '#444', repairs: '#444' };
  const TXT = { opp: 'הזדמנות', doodad: 'הוצאה', market: 'שוק', pay: 'משכורת', charity: 'צדקה', baby: 'ילד', down: 'פיטורים',
    deal: 'עסק', dream: 'חלום', cfday: 'יום תזרים', lawsuit: 'תביעה', audit: 'ביקורת מס', divorce: 'גירושין', health: 'בריאות', partner: 'שותף רע', repairs: 'תיקונים' };
  const ICO = { opp: '💼', doodad: '🛍', market: '📈', pay: '💵', charity: '❤', baby: '🍼', down: '📉' };
  const BUB = { opp: 'הזדמנות! עסקה קטנה או גדולה?', doodad: 'הוצאה מותרת…', market: 'קלף שוק!', pay: 'יום משכורת!', charity: 'רוצה לתרום?', baby: 'נולד ילד!', down: 'פיטורים…',
    deal: 'עסק למכירה!', dream: 'משבצת חלום!', cfday: 'יום תזרים!', lawsuit: 'תביעה…', audit: 'ביקורת מס…', divorce: 'גירושין…', health: 'הוצאה רפואית?', partner: 'שותף רע…', repairs: 'תיקונים…' };
  if (C.mode === 'kids') { TXT.baby = 'חיית מחמד'; BUB.baby = 'אימצת חיית מחמד!'; ICO.baby = '🐶'; TXT.pay = 'דמי כיס'; BUB.pay = 'דמי כיס!'; TXT.down = 'חופש'; BUB.down = 'אין עבודה החודש…'; }
  el.innerHTML = `<div class="wh"><svg viewBox="0 0 400 400" aria-hidden="true"><defs><radialGradient id="rim" cx=".5" cy=".5" r=".5"><stop offset=".9" stop-color="#ffe08a"/><stop offset="1" stop-color="#b7791f"/></radialGradient><radialGradient id="glass" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff55"/><stop offset=".6" stop-color="#ffffff10"/><stop offset="1" stop-color="#ffffff00"/></radialGradient></defs><g class="disk"></g><g class="hot"></g>
<path d="M200 2 l-11 -0 l11 18 l11 -18z" fill="#f2b705" stroke="#5b4300" stroke-width="2"/>
<g class="stand"><path d="M155 300 L200 205 L245 300" fill="none" stroke="#8a6d3b" stroke-width="10" stroke-linecap="round"/><rect x="140" y="296" width="120" height="10" rx="5" fill="#6b5330"/></g>
<g class="wheel"><circle cx="200" cy="205" r="82" fill="url(#glass)" stroke="#e3eaee" stroke-width="8"/><circle cx="200" cy="205" r="86" fill="none" stroke="#90a4ae" stroke-width="2"/><circle cx="200" cy="205" r="72" fill="none" stroke="#b0bec5" stroke-width="3"/>
<g class="spokes">${Array.from({ length: 12 }, (_, i) => `<line x1="200" y1="205" x2="${200 + 72 * Math.cos(i * Math.PI / 6)}" y2="${205 + 72 * Math.sin(i * Math.PI / 6)}" stroke="#b0bec5" stroke-width="2"/>`).join('')}</g>
<circle cx="200" cy="205" r="8" fill="#90a4ae"/></g>
<g transform="translate(200 262)"><g class="mouse">
<path class="tail" d="M28 2 q22 -4 30 -22" fill="none" stroke="#f4a3b4" stroke-width="3" stroke-linecap="round"/>
<g class="legs"><line class="l1" x1="-12" y1="6" x2="-16" y2="16" stroke="#7b7b7b" stroke-width="4" stroke-linecap="round"/><line class="l2" x1="12" y1="6" x2="16" y2="16" stroke="#7b7b7b" stroke-width="4" stroke-linecap="round"/><line class="l2" x1="-4" y1="7" x2="-8" y2="17" stroke="#6b6b6b" stroke-width="4" stroke-linecap="round"/><line class="l1" x1="20" y1="5" x2="24" y2="15" stroke="#6b6b6b" stroke-width="4" stroke-linecap="round"/></g>
<ellipse cx="4" cy="-2" rx="28" ry="15" fill="#9e9e9e"/><ellipse cx="6" cy="2" rx="18" ry="8" fill="#bdbdbd"/>
<circle cx="-26" cy="-9" r="12" fill="#9e9e9e"/><circle cx="-24" cy="-22" r="7" fill="#f4a3b4" stroke="#9e9e9e" stroke-width="3"/>
<circle cx="-32" cy="-11" r="3" fill="#111"/><circle cx="-31" cy="-12" r="1" fill="#fff"/><circle cx="-27" cy="-4" r="3" fill="#f8bbd0" opacity=".8"/><circle cx="-38" cy="-6" r="3" fill="#f06292"/>
<path d="M-38 -6 l-12 -4 M-38 -5 l-12 1 M-38 -4 l-11 5" stroke="#555" stroke-width="1.2" stroke-linecap="round"/></g></g></svg>
<div class="bub" hidden></div></div>`;
  const svg = el.querySelector('svg'), disk = svg.querySelector('.disk'), hot = svg.querySelector('.hot'), spokes = svg.querySelector('.spokes'), mouse = svg.querySelector('.mouse'), bub = el.querySelector('.bub');
  let board = null, nTiles = 0, rot = 0, spin = 0, lastKey = '';
  const pt = (a, r) => [200 + r * Math.sin(a), 200 - r * Math.cos(a)];
  function slicePath(k, R) { const w = Math.PI * 2 / nTiles, a0 = k * w - w / 2, a1 = k * w + w / 2, [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R); return `M200 200 L${x0} ${y0} A${R} ${R} 0 0 1 ${x1} ${y1}Z`; }
  function build(fast) {
    const B = fast ? C.ft_board.map(b => b.t) : C.board; if (board === B) return; board = B; nTiles = B.length;
    const small = nTiles > 30;
    disk.innerHTML = `<circle cx="200" cy="200" r="199" fill="url(#rim)" stroke="#7a5200" stroke-width="3"/>` + Array.from({ length: 36 }, (_, j) => { const [x, y] = pt(j * Math.PI / 18, 193.5); return `<circle class="bulb${j % 2}" cx="${x}" cy="${y}" r="3" fill="#fff6c2"/>`; }).join('') + B.map((t, k) => {
      const a = k * 360 / nTiles;
      return `<path d="${slicePath(k, 188)}" fill="${COL[t]}" stroke="#f6e2b3" stroke-width="2"/><text x="200" y="${small ? 26 : 34}" transform="rotate(${a} 200 200)" text-anchor="middle" font-size="${small ? 8 : 12}" font-weight="700" fill="${t === 'pay' || t === 'cfday' ? '#2b2000' : '#fff'}" font-family="Rubik,Arial">${TXT[t]}</text>${ICO[t] ? `<text x="200" y="${small ? 40 : 52}" transform="rotate(${a} 200 200)" text-anchor="middle" font-size="13">${ICO[t]}</text>` : ''}<g class="dots" data-k="${k}" transform="rotate(${a} 200 200)"></g>`;
    }).join('');
  }
  const setRot = () => { disk.setAttribute('transform', `rotate(${rot} 200 200)`); };
  function dots(S) {
    disk.querySelectorAll('.dots').forEach(g => g.innerHTML = '');
    const cur = S.players[S.cur];
    S.players.forEach((p, i) => { if (!!p.fast !== !!cur.fast) return; const g = disk.querySelector(`.dots[data-k="${p.pos}"]`); if (!g) return; const n = g.childElementCount; g.insertAdjacentHTML('beforeend', `<circle cx="${188 + n * 11}" cy="${nTiles > 30 ? 50 : 68}" r="5" fill="${colors[i % colors.length]}" stroke="#fff" stroke-width="2"/>`); });
  }
  function highlight(k) { hot.innerHTML = k == null ? '' : `<path d="${slicePath(0, 196)}" fill="none" stroke="#fff6c2" stroke-width="5" class="glow"/>`; }
  const anim = (ms, fn) => new Promise(res => { if (reduce) { fn(1); return res(); } const t0 = performance.now(); const f = t => { const k = Math.min(1, (t - t0) / ms); fn(k); k < 1 ? requestAnimationFrame(f) : res(); }; requestAnimationFrame(f); });
  const target = pos => -pos * 360 / nTiles;
  function showBubble(t) { bub.textContent = BUB[t] || ''; bub.hidden = false; bub.classList.remove('pop'); void bub.offsetWidth; bub.classList.add('pop'); }
  return {
    sync(S) { const p = S.players[S.cur]; if (p.fast) return; const key = S.cur + ':' + p.pos; if (key === lastKey) return dots(S); lastKey = key; build(p.fast); const tg = target(p.pos); rot = tg + 360 * Math.round((rot - tg) / 360); setRot(); dots(S); highlight(0); bub.hidden = true; },
    async play(S, prev, done) {
      const p = S.players[S.cur], pv = prev[S.cur];
      if (pv.fast !== p.fast) { this.sync(S); return done && done(); }
      build(p.fast); bub.hidden = true; highlight(null);
      const steps = S.dice.reduce((a, b) => a + b, 0), from = rot, to = rot - steps * 360 - steps * 360 / nTiles, s0 = spin;
      mouse.classList.add('run');
      await anim(Math.min(2600, 900 + steps * 280), k => { const e = 1 - Math.pow(1 - k, 3); const pr = rot; rot = from + (to - from) * e; setRot(); if (Math.floor(pr / (360 / nTiles)) !== Math.floor(rot / (360 / nTiles)) && window.RRplay) window.RRplay('tick'); spin = s0 - steps * 300 * e; spokes.setAttribute('transform', `rotate(${spin} 200 205)`); });
      mouse.classList.remove('run'); lastKey = S.cur + ':' + p.pos; dots(S); highlight(0);
      const t = p.fast ? C.ft_board[p.pos].t : C.board[p.pos];
      await new Promise(r => setTimeout(r, reduce ? 0 : 450)); showBubble(t);
      setTimeout(() => done && done(), reduce ? 0 : 600);
    }
  };
}
if (typeof module !== 'undefined') module.exports = Wheel;
