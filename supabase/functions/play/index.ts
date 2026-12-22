// Rat Race game server: every online move is checked and computed here.
// The phone sends only what it wants to do; dice, cards and points are decided by the server.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { RR, RR_CONTENT, RR_TEXTS, RR_version, RRScore } from './game.js';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const out = (o: unknown) => new Response(JSON.stringify(o), { headers: { ...CORS, 'Content-Type': 'application/json' } });
const AWAY_MS = 120000;
const rnd = (n: number) => Math.floor(Math.random() * n);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  let body: any; try { body = await req.json(); } catch { return out({ err: 'בקשה לא תקינה' }); }
  const { token, code, op } = body || {}; const a = body?.a || {};
  if (typeof token !== 'string' || typeof code !== 'string') return out({ err: 'בקשה לא תקינה' });

  const { data: ses } = await db.from('sessions').select('player_id').eq('token', token).maybeSingle();
  if (!ses) return out({ err: 'צריך להתחבר מחדש' });
  const me = ses.player_id as string;
  const { data: room } = await db.from('rooms').select('*').eq('code', code).maybeSingle();
  if (!room) return out({ err: 'אין חדר כזה' });
  const seats: any[] = room.seats || [];
  if (!seats.some((s) => s.pid === me)) return out({ err: 'אתה לא בחדר הזה' });
  const C = RR_version(RR_CONTENT, RR_TEXTS, room.mode);

  let S: any;
  if (op === 'start') {
    if (room.host !== me || room.status !== 'lobby') return out({ err: 'רק המארח מתחיל' });
    if (seats.length < 2) return out({ err: 'צריך לפחות 2 שחקנים' });
    const defs = seats.map((s, i) => ({ id: 'p' + i, uid: s.pid || null, name: s.name, bot: !!s.bot,
      prof: s.prof >= 0 && s.prof < C.professions.length ? s.prof : rnd(C.professions.length),
      dream: s.dream >= 0 && s.dream < C.dreams.length ? s.dream : rnd(C.dreams.length) }));
    S = RR.create(C, defs, (Math.random() * 4294967295) >>> 0);
    S.turnAt = Date.now(); S.sc = { firstOut: null, ended: false }; S.events = []; S.evn = 0;
  } else {
    if (room.status !== 'playing' || !room.state) return out({ err: 'המשחק לא פעיל' });
    const { data: sec } = await db.from('room_secrets').select('secret').eq('code', code).maybeSingle();
    S = { ...room.state, ...(sec?.secret || {}) };
  }
  const mine = S.players.find((p: any) => p.uid === me);
  const prevCur = S.cur, lb = S.log.length;
  let r: any = { ok: 1 };

  if (op === 'act') {
    const target = a.pid ? S.players.find((p: any) => p.id === a.pid) : mine;
    if (!target || target.uid !== me) return out({ err: 'זה לא השחקן שלך' });
    r = RR.act(S, C, target.id, String(a.type || ''), a.args || {});
    if (r.err) return out(r);
    if (target === S.players[prevCur] || S.players.indexOf(target) === prevCur) { target.away = false; target.missed = 0; }
  } else if (op === 'bot') {
    const cur = S.players[S.cur];
    if (S.winner || !(cur.bot || cur.away)) return out({ err: 'לא תור של המחשב' });
    RR.bot(S, C);
  } else if (op === 'away') {
    const cur = S.players[S.cur];
    if (S.winner || cur.bot || cur.away || cur.uid === me || Date.now() - (S.turnAt || 0) < AWAY_MS) return out({ err: 'עוד לא' });
    cur.away = true;
  } else if (op === 'quit') {
    if (!mine || mine.quit) return out({ err: 'כבר יצאת' });
    RR.quit(S, C, mine.id);
  } else if (op !== 'start') return out({ err: 'פעולה לא מוכרת' });

  // a player the computer covered for: count the missed turn; after 3 they are out
  if (S.cur !== prevCur || S.winner) {
    const pp = S.players[prevCur];
    if (pp && pp.away && !S.winner) { pp.away = false; pp.missed = (pp.missed || 0) + 1; if (pp.missed >= 3) RR.quit(S, C, pp.id); }
    if (S.cur !== prevCur) S.turnAt = Date.now();
  }

  // badges: during play (charity, first one out) and at the end of the game
  S.sc = S.sc || { firstOut: null, ended: false }; S.events = S.events || []; S.evn = S.evn || 0;
  const ev = (pid: string, key: string, pts: number) => { S.evn++; S.events.push({ n: S.evn, pid, key, pts }); if (S.events.length > 30) S.events.shift(); };
  const ne = S.log.length >= lb ? S.log.slice(lb) : S.log.slice(-5);
  for (const x of RRScore.liveAwards(S, ne)) { await db.rpc('srv_badge', { p: x.pid, k: x.key, n: x.pts }); ev(x.pid, x.key, x.pts); }
  let status = 'playing';
  if (S.winner && !S.sc.ended) {
    S.sc.ended = true; status = 'over';
    const cpu = RRScore.vsCpu(S), w = S.players.find((p: any) => p.id === S.winner.id);
    if (!cpu) for (const x of RRScore.endAwards(S)) { await db.rpc('srv_badge', { p: x.pid, k: x.key, n: x.pts }); ev(x.pid, x.key, x.pts); }
    const { data: extra } = await db.rpc('srv_end', { p_pids: S.players.filter((p: any) => p.uid).map((p: any) => p.uid), p_winner: w?.uid || null, p_cpu: cpu });
    for (const x of (extra || [])) ev(x.pid, x.key, x.pts);
  } else if (S.winner) status = 'over';

  // dice seed and card decks stay on the server
  const { rs, decks, ...pub } = S;
  const nv = room.ver + 1;
  const { data: upd } = await db.from('rooms').update({ state: pub, ver: nv, status, scored: status === 'over', updated_at: new Date().toISOString() }).eq('code', code).eq('ver', room.ver).select('code');
  if (!upd || !upd.length) return out({ err: 'stale' });
  await db.from('room_secrets').upsert({ code, secret: { rs, decks } });
  return out({ ok: 1, ver: nv, state: pub, r });
});
