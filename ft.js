/* Fast-track view: a golden racetrack of spaces around the board. Tokens hop space by space.
   API like the wheel: sync(S), play(S, prev, done). */
function Track(el, C, colors) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COL = { deal: '#2e8b57', dream: '#7b4fc9', cfday: '#e0a100', charity: '#d4537e', lawsuit: '#3d3d3d', audit: '#3d3d3d', divorce: '#3d3d3d', health: '#3d3d3d', partner: '#3d3d3d', repairs: '#3d3d3d' };
  const ICO = { deal: '💼', dream: '⭐', cfday: '💰', charity: '❤', lawsuit: '⚖', audit: '📋', divorce: '💔', health: '🩺', partner: '🤝', repairs: '🔧' };
  const BUB = { deal: 'עסק למכירה!', dream: 'משבצת חלום!', cfday: 'יום תזרים!', charity: 'רוצה לתרום?', lawsuit: 'תביעה…', audit: 'ביקורת מס…', divorce: 'גירושין…', health: 'הוצאה רפואית?', partner: 'שותף רע…', repairs: 'תיקונים…' };
  const B = C.ft_board, n = B.length, W = 400, H = 280, r = 104, cx1 = 120, cx2 = 280, cy = 140;
  // stadium perimeter: top straight (right→left), left half circle, bottom straight, right half circle
  const L1 = cx2 - cx1, arc = Math.PI * r, P = 2 * L1 + 2 * arc;
  function at(d) {
    d = ((d % P) + P) % P;
    if (d < L1) return [cx2 - d, cy - r];
    d -= L1; if (d < arc) { const a = d / r; return [cx1 - r * Math.sin(a), cy - r * Math.cos(a)]; }
    d -= arc; if (d < L1) return [cx1 + d, cy + r];
    d -= L1; const a = d / r; return [cx2 + r * Math.sin(a), cy + r * Math.cos(a)];
  }
  const pos = k => at(k * P / n + L1 / 2);
  el.innerHTML = `<div class="tr"><svg viewBox="-16 -16 ${W + 32} ${H + 32}" aria-hidden="true">
<defs><linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset=".5" stop-color="#f2b705"/><stop offset="1" stop-color="#b7791f"/></linearGradient></defs>
<rect x="${cx1 - r - 16}" y="${cy - r - 16}" width="${L1 + 2 * r + 32}" height="${2 * r + 32}" rx="${r + 16}" fill="url(#gold)" stroke="#7a5200" stroke-width="3"/>
<rect x="${cx1 - r + 16}" y="${cy - r + 16}" width="${L1 + 2 * r - 32}" height="${2 * r - 32}" rx="${r - 16}" fill="#0b1a45"/>
${B.map((b, k) => { const [x, y] = pos(k); return `<g class="sp${k}"><circle cx="${x}" cy="${y}" r="12.5" fill="${COL[b.t]}" stroke="#fff6d6" stroke-width="2"/><text x="${x}" y="${y + 4.5}" text-anchor="middle" font-size="12">${ICO[b.t]}</text></g>`; }).join('')}
<g class="hot"></g><g class="toks"></g>
<text x="200" y="118" text-anchor="middle" font-size="24" font-weight="900" fill="#f2b705" font-family="Rubik,Arial">המסלול המהיר</text>
<text class="info" x="200" y="152" text-anchor="middle" font-size="16" font-weight="700" fill="#fff" font-family="Rubik,Arial"></text>
<g transform="translate(120 172)"><rect width="160" height="14" rx="7" fill="#ffffff22"/><rect class="prog" width="0" height="14" rx="7" fill="#f2b705"/></g>
</svg><div class="bub" hidden></div></div>`;
  const svg = el.querySelector('svg'), toks = svg.querySelector('.toks'), hot = svg.querySelector('.hot'), info = svg.querySelector('.info'), prog = svg.querySelector('.prog'), bub = el.querySelector('.bub');
  const M = v => '$' + Math.round(v).toLocaleString('en-US');
  let lastKey = '';
  function draw(S, over) {
    const groups = {};
    S.players.forEach((p, i) => { if (!p.fast) return; const k = over && over.i === i ? null : p.pos; if (k == null) return; (groups[k] = groups[k] || []).push(i); });
    let h = '';
    for (const k in groups) groups[k].forEach((i, j) => { const [x, y] = pos(+k); h += `<circle cx="${x + (j - (groups[k].length - 1) / 2) * 9}" cy="${y - 17}" r="7" fill="${colors[i % colors.length]}" stroke="#fff" stroke-width="2.5"/>`; });
    if (over) h += `<circle cx="${over.x}" cy="${over.y}" r="8" fill="${colors[over.i % colors.length]}" stroke="#fff" stroke-width="2.5"/>`;
    toks.innerHTML = h;
    const p = S.players[S.cur];
    if (p.fast) { info.textContent = `יום תזרים ${M(p.ft.cfday)} · יעד +${M(C.rules.ft_goal)}`; prog.setAttribute('width', Math.max(0, Math.min(160, (p.ft.cfday - p.ft.base) / C.rules.ft_goal * 160))); }
  }
  function highlight(k) { if (k == null) return hot.innerHTML = ''; const [x, y] = pos(k); hot.innerHTML = `<circle cx="${x}" cy="${y}" r="17" fill="none" stroke="#fff6c2" stroke-width="4" class="glow"/>`; }
  function showBubble(t) { bub.textContent = BUB[t] || ''; bub.hidden = false; bub.classList.remove('pop'); void bub.offsetWidth; bub.classList.add('pop'); }
  const wait = ms => new Promise(r => setTimeout(r, reduce ? 0 : ms));
  return {
    sync(S) { const p = S.players[S.cur]; if (!p.fast) return; const key = S.cur + ':' + p.pos; if (key !== lastKey) { lastKey = key; bub.hidden = true; } draw(S); highlight(p.pos); },
    async play(S, prev, done) {
      const p = S.players[S.cur], i = S.cur, from = prev[i].pos, steps = ((p.pos - from) % n + n) % n || S.dice.reduce((a, b) => a + b, 0);
      bub.hidden = true; highlight(null);
      for (let s = 1; s <= steps && !reduce; s++) {
        const [x0, y0] = pos(from + s - 1), [x1, y1] = pos(from + s), t0 = performance.now(), ms = Math.max(70, 160 - steps * 4);
        await new Promise(res => { const f = t => { const e = Math.min(1, (t - t0) / ms); draw(S, { i, x: x0 + (x1 - x0) * e, y: y0 + (y1 - y0) * e - 17 - Math.sin(e * Math.PI) * 12 }); e < 1 ? requestAnimationFrame(f) : res(); }; requestAnimationFrame(f); });
        if (window.RRplay) window.RRplay('tick');
      }
      lastKey = S.cur + ':' + p.pos; draw(S); highlight(p.pos);
      await wait(350); showBubble(B[p.pos].t);
      setTimeout(() => done && done(), reduce ? 0 : 600);
    }
  };
}
if (typeof module !== 'undefined') module.exports = Track;
