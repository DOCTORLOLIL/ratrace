/* Points, badges and titles. The server keeps the totals; this file holds the shared rules:
   which badge a game event earns, and the names, icons and titles shown on screen. */
const RRScore = (() => {
  const B = {
    winDream: { n: 'ניצחון בחלום', i: '⭐', p: 90 },
    winGoal: { n: 'ניצחון ביעד', i: '🏆', p: 100 },
    winQuitFast: { n: 'ניצחון בפרישה (מהיר)', i: '🥈', p: 70 },
    winQuitRace: { n: 'ניצחון בפרישה (מרוץ)', i: '🥉', p: 40 },
    escaped: { n: 'יצא מהמרוץ', i: '🚀', p: 30 },
    finished: { n: 'סיים משחק', i: '🏁', p: 30 },
    helper: { n: 'עוזר', i: '❤️', p: 5 },
    saver: { n: 'חסכן', i: '🐷', p: 10 },
    firstOut: { n: 'ראשון בחוץ', i: '🥇', p: 20 },
    streak: { n: 'רצף ניצחונות', i: '🔥', p: 5 },
    daily: { n: 'בונוס יומי', i: '☀️', p: 5 }
  };
  const TITLES = [[0, 'עכבר במרוץ'], [100, 'חוסך מתחיל'], [300, 'משקיע צעיר'], [700, 'בעל נכסים'], [1500, 'יזם'], [3000, 'משקיע ממולח'], [6000, 'חופשי כלכלית'], [12000, 'מיליונר'], [25000, 'אגדת הכסף']];
  const title = pts => { let t = TITLES[0][1]; for (const [m, n] of TITLES) if (pts >= m) t = n; return t; };
  const vsCpu = S => S.players.some(p => p.bot && !p.uid);
  const card = (p, key) => ({ pid: p.uid, who: p.name, key, name: B[key].n, icon: B[key].i, pts: B[key].p });
  // badges earned during play, from the new log lines (charity, first one out of the race)
  function liveAwards(S, entries) {
    S.sc = S.sc || { firstOut: null, ended: false };
    if (vsCpu(S)) return [];
    const out = [];
    for (const e of entries) {
      const p = S.players.find(x => x.id === e.p); if (!p || !p.uid) continue;
      if (e.text === 'תרומה') out.push(card(p, 'helper'));
      if (e.text === 'יצא ממרוץ העכברים' && !S.sc.firstOut) { S.sc.firstOut = p.id; out.push(card(p, 'firstOut')); }
    }
    return out;
  }
  // badges at the end of the game (the server adds streak and daily bonus itself)
  function endAwards(S) {
    if (!S.winner || vsCpu(S)) return [];
    const out = [];
    for (const p of S.players) {
      if (!p.uid) continue;
      if (p.id === S.winner.id) { const h = S.winner.how; out.push(card(p, h === 'dream' ? 'winDream' : h === 'goal' ? 'winGoal' : p.fast ? 'winQuitFast' : 'winQuitRace')); }
      else if (!p.quit) { if (p.escapedAt != null) out.push(card(p, 'escaped')); out.push(card(p, 'finished')); }
      if (!p.quit && !p.loan) out.push(card(p, 'saver'));
    }
    return out;
  }
  return { B, TITLES, title, liveAwards, endAwards, vsCpu };
})();
if (typeof module !== 'undefined') module.exports = RRScore;
