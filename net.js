/* Server connection (Supabase project "ratrace"): sign-in with name + 4 digits, rooms, live game sync, scores. */
const NET = (() => {
  const URL = 'https://tmgawnzgjmkqgtjoesui.supabase.co', KEY = 'sb_publishable_OK4NE0mtuL1gnnJFY0oRvQ_4q4VFrjk';
  let sb = null, chan = null;
  const ok = () => { if (!sb && window.supabase) sb = window.supabase.createClient(URL, KEY); return !!sb; };
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } };
  const N = { token: ls('rr.token'), me: null };
  async function rpc(fn, args) {
    if (!ok()) return { err: 'אין חיבור לשרת' };
    try { const { data, error } = await sb.rpc(fn, args); if (error) return { err: 'שגיאת שרת' }; return data ?? {}; } catch (e) { return { err: 'אין חיבור לאינטרנט' }; }
  }
  N.login = async (name, pin) => { const r = await rpc('rr_login', { p_name: name, p_pin: pin }); if (r.token) { N.token = r.token; N.me = r.me; ls('rr.token', r.token); } return r; };
  N.logout = () => { N.token = null; N.me = null; ls('rr.token', null); };
  N.refresh = async () => { if (!N.token) return null; const r = await rpc('rr_me', { p_token: N.token }); if (r && r.id) N.me = r; else if (r && !r.err) N.logout(); return N.me; };
  N.board = async () => { if (!ok()) return { err: 'אין חיבור לשרת' }; try { const { data, error } = await sb.rpc('rr_leaderboard', { p_limit: 100 }); return error ? { err: 'שגיאת שרת' } : data; } catch (e) { return { err: 'אין חיבור לאינטרנט' }; } };
  N.createRoom = mode => rpc('rr_create_room', { p_token: N.token, p_mode: mode });
  N.join = code => rpc('rr_join', { p_token: N.token, p_code: code });
  N.seat = (code, prof, dream) => rpc('rr_seat', { p_token: N.token, p_code: code, p_prof: prof, p_dream: dream });
  N.bot = (code, add) => rpc('rr_bot', { p_token: N.token, p_code: code, p_add: add });
  N.push = (code, ver, state, status) => rpc('rr_push', { p_token: N.token, p_code: code, p_ver: ver, p_state: state, p_status: status || null });
  N.match = mode => rpc('rr_match', { p_token: N.token, p_mode: mode });
  N.unmatch = () => rpc('rr_unmatch', { p_token: N.token });
  N.finish = (code, awards, winner) => rpc('rr_finish', { p_token: N.token, p_code: code, p_awards: awards.map(a => ({ pid: a.pid, key: a.key })), p_winner: winner || null });
  N.live = (code, pid, key) => rpc('rr_award_live', { p_token: N.token, p_code: code, p_pid: pid, p_key: key });
  N.cpuGame = won => N.token ? rpc('rr_cpu_game', { p_token: N.token, p_won: !!won }) : null;
  N.room = async code => { if (!ok()) return null; try { const { data } = await sb.from('rooms').select('*').eq('code', code).maybeSingle(); return data; } catch (e) { return null; } };
  N.listen = (code, cb) => {
    N.stop(); if (!ok()) return;
    chan = sb.channel('room-' + code).on('postgres_changes', { event: '*', schema: 'public', table: 'rooms', filter: 'code=eq.' + code }, p => p.new && cb(p.new)).subscribe();
  };
  N.stop = () => { if (chan && sb) { sb.removeChannel(chan); chan = null; } };
  N.saveRoom = code => ls('rr.online', code || null);
  N.savedRoom = () => ls('rr.online');
  return N;
})();
