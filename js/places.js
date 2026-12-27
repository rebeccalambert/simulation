// Going out, meeting people, and moving house.
import { ACTIONS, HOMES, JOBS, VENUES } from './data.js';
import { me, P, rel, has, age, chance, int, pick, clamp, fx, log, story, later, others, partner, wantsRomance, makeNpc, startAct, moveHome, weighted, book, enough } from './sim.js';
import { is, price, focusOff } from './twists.js';
import { hours } from './career.js';
import { lives, sendAway, spouse, kidsHome, fillRoom, setRent, isKin } from './family.js';

export const venue = S => (S.at ? VENUES[S.at] : null);
export const present = S => (S.at ? Object.values(S.people).filter(q => q.alive && q.where === 'venue' && q.id !== S.playerId) : []);
const seen = (S, q) => !!rel(S, me(S), q).known;

// When a trip fits around today's shift. null = it doesn't.
export function outStart(S, id, shift) {
  const v = VENUES[id]; let t = id === 'bar' ? 1110 : 1020;
  if (shift) t = shift[0] >= 850 ? (id === 'bar' ? shift[1] + 15 : 570) : Math.max(shift[1] + 40, id === 'bar' ? v.open : 0);
  return t >= v.open - 20 && t <= v.close - 60 ? t : null;
}
export function placeBlocked(S, id, sick) {
  const p = me(S), a = ACTIONS[VENUES[id].go], j = p.job && !sick && hours(p.job);
  return focusOff(S, 'out') || (id === 'bar' && S.vice?.barred > S.day ? 'You\'re barred for now' : null) || (p.money < price(S, VENUES[id].go) ? `You need $${a.cost}` : null) || (outStart(S, id, j ? [j.start, j.end] : null) == null ? 'Doesn\'t fit around work today' : null);
}

// ---------- who's there ----------
function regulars(S, id) { // people you might meet: they have lives, whether or not you ever talk to them
  const p = me(S); S.regulars ??= {}; let list = (S.regulars[id] || []).filter(x => P(S, x)?.alive && !seen(S, P(S, x)));
  for (const x of list) if (Math.abs(age(S, P(S, x)) - age(S, p)) > 14) forget(S, P(S, x));
  list = list.filter(x => P(S, x)); const v = VENUES[id];
  while (list.length < 4) { const q = makeNpc(S, v.role); q.skills[v.skill] = int(S, 20, 65); if (id === 'bar' && chance(S, .4)) q.habit = int(S, 20, 45); list.push(q.id); }
  return (S.regulars[id] = list);
}
function forget(S, q) { if (q.partner && P(S, q.partner)) P(S, q.partner).partner = null; delete S.people[q.id]; delete S.rels[q.id]; for (const r of Object.values(S.rels)) delete r[q.id]; }
const drawn = (q, id) => ({ gym: q.skills.fitness > 28 || has(q, 'hothead') || has(q, 'ambitious'), school: q.skills.smarts > 28 || has(q, 'ambitious') || has(q, 'anxious'), bar: q.habit > 15 || has(q, 'reckless') || has(q, 'romantic') }[id]);
function arrive(S, q, spread) { q.where = 'venue'; q.act = null; q.queue = []; const O = venue(S).objs; const spots = Object.values(O); q.pos = spread ? (o => ({ f: o.f, x: clamp(o.x + int(S, -14, 14), 20, 330) }))(pick(S, spots)) : { f: O.door.f, x: O.door.x }; q.needs.social = Math.min(q.needs.social, 50); }
export function enterVenue(S, id) {
  const p = me(S); S.at = id; S.arrived = S.minute; p.where = 'venue'; p.act = null; p.needs.energy = Math.max(p.needs.energy, 24); /* a second wind */ const d = venue(S).objs.door; p.pos = { f: d.f, x: d.x };
  const free = q => q.where === 'away' && !q.busyWith && !S.visits[q.id];
  let n = 0; for (const q of others(S)) if (n < 3 && free(q) && seen(S, q) && chance(S, drawn(q, id) ? .42 : .13)) { arrive(S, q, true); n++; }
  const pool = regulars(S, id).slice(); for (let i = int(S, 2, 3); i > 0 && pool.length; i--) { const q = P(S, pool.splice(int(S, 0, pool.length - 1), 1)[0]); if (free(q)) arrive(S, q, true); }
  const known = present(S).filter(q => seen(S, q)); log(S, `${venue(S).name}. ${known.length ? `${known.map(q => q.name).join(' and ')} ${known.length > 1 ? 'are' : 'is'} here.` : 'Nobody you know.'}`);
  if (is(S, 'bug')) { fx(S, p, { health: -12 }); log(S, 'Somebody coughs directly into your evening.', 'bad'); }
  if (is(S, 'drinks') && id === 'bar' && !S.twist.done) { S.twist.done = true; fx(S, p, { perf: 8, social: 12 }); log(S, 'Everyone from work is here. Your boss has a tie round their head. It\'s noted that you came.', 'good'); }
}
export function leaveVenue(S) { for (const q of present(S)) sendAway(q); S.at = null; }
export function venueMinute(S) {
  const p = me(S), v = venue(S); if (!v || p.where !== 'venue') return;
  if (S.minute >= v.close) { if (p.act?.id !== 'leave') { p.queue = []; p.act = null; log(S, `${v.name} is closing.`); startAct(S, p, 'leave'); } return; }
  if (S.minute % 45) return; const here = present(S);
  const idle = here.filter(q => !q.act?.soc && q.act?.id !== 'listen' && p.act?.who !== q.id && !p.queue.some(x => x.who === q.id));
  if (here.length > 3 && idle.length && chance(S, .4)) sendAway(pick(S, idle));
  else if (here.length < 6 && chance(S, .4)) { const c = regulars(S, S.at).map(x => P(S, x)).concat(others(S).filter(q => seen(S, q) && drawn(q, S.at))).filter(q => q.where === 'away' && !q.busyWith && !S.visits[q.id]); if (c.length) arrive(S, pick(S, c)); }
}
export function venueDecide(S, p) {
  const mine = p.id === S.playerId, v = venue(S), n = p.needs, list = [], done = id => p.acts?.[id] || 0;
  if (mine && (S.minute - S.arrived > 210 || n.energy < 6 || (n.hunger < 6 && p.money < 10))) return startAct(S, p, 'leave');
  for (const id of v.acts) { const a = ACTIONS[id]; if (id === 'smokeBar') continue; if (a.cost && (p.money < a.cost + (mine ? 30 : 0) || a.cost > 15)) continue; if (id === 'round' && (has(p, 'anxious') || (mine && enough(S)))) continue; list.push([[id], (.5 + (id === 'round' ? .5 + p.habit / 50 : 0) + (a.fx.hunger > 0 ? ((100 - n.hunger) / 100) ** 2 * 2 : 0)) / (1 + done(id) * .6)]); }
  for (const q of Object.values(S.people)) {
    if (q === p || q.where !== 'venue' || !q.alive || q.act?.soc || q.act?.id === 'listen' || q.act?.block) continue; const r = rel(S, p, q), w = .25 + ((100 - n.social) / 100) ** 2;
    if (!r.known) { list.push([['introduce', q.id], w * (p.skills.charm > 20 ? .9 : .5) * (has(p, 'anxious') ? .3 : 1)]); continue; }
    if (r.aff < -18) { list.push([['argue', q.id], has(p, 'hothead') ? .9 : .12]); continue; }
    list.push([['chat', q.id], w], [['joke', q.id], w * .8]); if (wantsRomance(S, p, q) && r.attr > 35 && (!p.partner || p.partner === q.id || (has(p, 'romantic') && p.stress > 60))) list.push([['flirt', q.id], w * r.attr / 80]);
  }
  const c = weighted(S, list) || [mine ? 'leave' : v.acts[0]]; startAct(S, p, c[0], { who: c[1] });
}
export function introduce(S, a, b) {
  const x = rel(S, a, b), y = rel(S, b, a), like = a.traits.some(t => b.traits.includes(t)); const ok = chance(S, clamp(.42 + a.skills.charm / 170 + (like ? .18 : 0) - (a.stress > 75 ? .15 : 0), .1, .95));
  x.known = y.known = true; x.last = y.last = S.day; const g = ok ? int(S, 7, 13) + (like ? 4 : 0) : int(S, -4, 1); x.aff = clamp(x.aff + g, -100, 100); y.aff = clamp(y.aff + g, -100, 100); y.mem.unshift({ d: S.day, t: `meeting you at ${venue(S)?.the || 'a party'}`, w: g || 1 }); return { ok, like };
}
// "You two should meet."
export function setUp(S, a, b, c) {
  const x = rel(S, b, c), y = rel(S, c, b), like = b.traits.some(t => c.traits.includes(t)); x.known = y.known = true; const g = (like ? 14 : 4) + int(S, -6, 8); x.aff = clamp(x.aff + g, -100, 100); y.aff = clamp(y.aff + g, -100, 100);
  const spark = !b.partner && !c.partner && wantsRomance(S, b, c) && wantsRomance(S, c, b); if (spark) later(S, int(S, 2, 4), 'setupResult', b.id, { other: c.id, good: chance(S, .4 + (like ? .3 : 0) + a.skills.charm / 400) });
  return spark;
}
// What two other people think of each other, if you'd know.
export function ties(S, q) {
  const out = []; for (const o of others(S)) { if (o === q || !seen(S, o)) continue; const r = S.rels[q.id]?.[o.id]; if (!r) continue; if (q.partner === o.id) out.push(`With ${o.name}`); else if (isKin(q, o)) out.push(`Related to ${o.name}`); else if (r.known && r.aff > 14) out.push(`Gets on with ${o.name}`); else if (r.known && r.aff < -12) out.push(`Can't stand ${o.name}`); } return out;
}

// ---------- moving house ----------
export const deposit = (S, id) => HOMES[id].deposit;
export function homeReason(S, id) {
  const p = me(S); return S.home === id ? 'You live here' : S.strikes ? 'Not while you\'re behind on rent' : id === 'loft' && S.record ? 'They ran a background check' : id !== 'apartment' && !p.job ? 'They want proof of income' : p.money < deposit(S, id) ? `You need $${deposit(S, id)}` : p.where !== 'home' || p.act?.block ? 'Not while you\'re out' : null;
}
export function moveTo(S, id) {
  if (homeReason(S, id)) return false; const p = me(S), up = HOMES[id].rent > HOMES[S.home].rent; p.money -= deposit(S, id); book(S, 'Moving in'); moveHome(S, id); fx(S, p, { energy: -18, stress: up ? -14 : 6, fun: up ? 25 : 0 });
  story(S, `Moved into ${HOMES[id].name}`); log(S, up ? `${HOMES[id].name}. You keep opening doors just because there are doors.` : `Smaller, cheaper, yours. ${HOMES[id].name}.`, up ? 'good' : ''); setRent(S); fillRoom(S); return true;
}
