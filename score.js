/* Points, badges and titles across games. Profiles are kept per player name on this device for now
   (moving to the server in stage 4). Games with a computer player give no points: they only count
   games and wins against the computer. */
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
    daily: { n: 'בונוס יומי', i: '☀', p: 5 }
  };
  const TITLES = [[0, 'עכבר במרוץ'], [100, 'חוסך מתחיל'], [300, 'משקיע צעיר'], [700, 'בעל נכסים'], [1500, 'יזם'], [3000, 'משקיע ממולח'], [6000, 'חופשי כלכלית'], [12000, 'מיליונר'], [25000, 'אגדת הכסף']];
  const title = pts => { let t = TITLES[0][1]; for (const [m, n] of TITLES) if (pts >= m) t = n; return t; };
  const KEY = 'rr.profiles';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  const save = P => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { } };
  const prof = (P, name) => P[name] || (P[name] = { name, pts: 0, badges: {}, games: 0, wins: 0, streak: 0, lastDay: '', cpu: { games: 0, wins: 0 } });
  const today = () => new Date().toISOString().slice(0, 10);
  const vsCpu = S => S.players.some(p => p.bot);
  // award to one player: returns announcement
  function give(P, S, p, key) {
    const pr = prof(P, p.name), b = B[key];
    pr.pts += b.p; pr.badges[key] = (pr.badges[key] || 0) + 1;
    S.sc.got[p.id] = (S.sc.got[p.id] || 0) + b.p;
    return { who: p.name, key, name: b.n, icon: b.i, pts: b.p };
  }
  // call after every action with the new log entries; returns announcements
  function onLog(S, entries) {
    S.sc = S.sc || { firstOut: null, ended: false, got: {} };
    if (vsCpu(S)) return [];
    const P = load(), out = [];
    for (const e of entries) {
      const p = S.players.find(x => x.id === e.p); if (!p) continue;
      if (e.text === 'תרומה') out.push(give(P, S, p, 'helper'));
      if (e.text === 'יצא ממרוץ העכברים' && !S.sc.firstOut) { S.sc.firstOut = p.id; out.push(give(P, S, p, 'firstOut')); }
    }
    if (out.length) save(P);
    return out;
  }
  // call once when the game ends. how: 'dream' | 'goal' | 'quit' (opponent left)
  function onEnd(S) {
    S.sc = S.sc || { firstOut: null, ended: false, got: {} };
    if (S.sc.ended || !S.winner) return []; S.sc.ended = true;
    const P = load(), out = [], d = today();
    if (vsCpu(S)) {
      S.players.filter(p => !p.bot).forEach(p => { const pr = prof(P, p.name); pr.cpu.games++; if (p.id === S.winner.id) pr.cpu.wins++; });
      save(P); return [];
    }
    for (const p of S.players) {
      const pr = prof(P, p.name), won = p.id === S.winner.id;
      pr.games++;
      if (won) {
        const how = S.winner.how;
        out.push(give(P, S, p, how === 'dream' ? 'winDream' : how === 'goal' ? 'winGoal' : p.fast ? 'winQuitFast' : 'winQuitRace'));
        pr.wins++; pr.streak++; if (pr.streak >= 2) out.push(give(P, S, p, 'streak'));
      } else {
        pr.streak = 0;
        if (p.escapedAt != null) out.push(give(P, S, p, 'escaped'));
        if (!p.quit) out.push(give(P, S, p, 'finished'));
      }
      if (!p.loan) out.push(give(P, S, p, 'saver'));
      if (pr.lastDay !== d) { pr.lastDay = d; out.push(give(P, S, p, 'daily')); }
    }
    save(P); return out;
  }
  const board = () => Object.values(load()).sort((a, b) => b.pts - a.pts);
  return { B, TITLES, title, onLog, onEnd, board, load };
})();
if (typeof module !== 'undefined') module.exports = RRScore;
