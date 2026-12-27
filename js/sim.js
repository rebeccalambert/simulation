// The simulation. Pure state in, state out: no DOM, no timers, seeded randomness.
import { NEEDS, SKILLS, TRAITS, JOBS, EDU, EDU_CREDITS, ACTIONS, SOCIALS, NAMES, LAST, PRONOUNS, LOOKS, HOMES, VENUES } from './data.js';
import { EVENTS } from './events.js';
import { noteStep, kinship, couldConceive, folk, minor, baby, spouse, kidsHome, lives, isKin, randomBody, settle, sendAway, kidBed, setRent, divorce, lost, marry, maybeConceive, tend, familyNight, familyMorning, fillRoom } from './family.js';
import { enterVenue, leaveVenue, venueMinute, venueDecide, introduce, setUp, outStart } from './places.js';
import { goalNight } from './goals.js';
import { newTwist, twistNight, focusOff, actOff, note, is, price, drain, effect, learning, freeEvening } from './twists.js';
import { decade } from './chapter-events.js';
import { NOT_OWNER, owner, hours, workplace, promoCheck, bluffShift, ownShift, careerNight, careerBrewing, mood } from './career.js';
import { partnerNight, partnerBrewing } from './partner.js';
import { arcNight, arcMinute, arcBrewing } from './storylines.js';
export { arcLines } from './storylines.js';
import { hb, bodyAct, bodyNight, bodyBrewing, smoker } from './body.js';
export { hb, bodyLines, relief, smoker } from './body.js';
import { freshVice, sip, soak, level, mixing, viceMinute, viceBrewing, sleepItOff, dryNight, getClean, deedReason, deedDone } from './vices.js';
import { noteWrong, overheard, grudgeNight } from './grudges.js';
export { DARES, SMASH, PERSONAL, fits, secretOf, wrongOf } from './grudges.js';
export { level, drunkWord, mixing, tolerance, pillRisk, oddsOf, takeOf, CRIMES, exes, plan } from './vices.js';
export { hours, workplace, owner, nextStep, needsNow, takings, bizWorth, closing, crewLine, careerReason, changeCareer, OPEN, TITLES } from './career.js';
export { mind, guest } from './partner.js';
export { twist } from './twists.js';
export const sickFree = S => is(S, 'strike') || is(S, 'bossaway');
export { present, placeBlocked, ties, homeReason, moveTo } from './places.js';
export { progress, setGoal, epitaph } from './goals.js';
export { folk, minor, baby, spouse, kids, kidsHome, childrenOf, lives, kinship, heirs, continueAs, switchTo, switchReason } from './family.js';

export const SAVE_VERSION = 1;
export const DAY_START = 420;    // 7:00
export const DAY_LIMIT = 1500;   // 1:00 the next morning: you pass out wherever you are
export const RENT_EVERY = 4;
export const DAYS_PER_YEAR = 2;

export const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

// ---------- randomness (mulberry32; its state lives in the save, so reloading never re-rolls) ----------
export function rnd(S) {
  S.rng = (S.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(S.rng ^ (S.rng >>> 15), 1 | S.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const chance = (S, p) => rnd(S) < p;
export const int = (S, a, b) => a + Math.floor(rnd(S) * (b - a + 1));
export const pick = (S, arr) => arr[Math.floor(rnd(S) * arr.length)];
export function weighted(S, items) { // items: [value, weight]
  let sum = 0; for (const i of items) sum += Math.max(0, i[1]);
  if (sum <= 0) return null;
  let r = rnd(S) * sum;
  for (const i of items) { r -= Math.max(0, i[1]); if (r <= 0) return i[0]; }
  return items[items.length - 1][0];
}

// ---------- lookups ----------
export const me = S => S.people[S.playerId];
export const P = (S, id) => S.people[id];
export const others = S => folk(S).filter(p => !minor(S, p)); // adults only; folk() is everyone
export const age = (S, p) => p.age0 + Math.floor((S.day - 1) / DAYS_PER_YEAR);
export const has = (p, t) => p.traits.includes(t) || p.hidden === t;
export const objs = S => HOMES[S.home].objs;
const around = (S, p) => (p.where === 'venue' ? VENUES[S.at] : HOMES[S.home]); // the building this person is standing in
export const roommate = S => { const r = S.roommateId && P(S, S.roommateId); return r && r.alive ? r : null; };
export const partner = (S, p = me(S)) => { const q = p.partner && P(S, p.partner); return q && q.alive ? q : null; };
export const jobTitle = j => j.id === 'own' ? `Owner of ${j.name}` : j.path === 'manage' ? (j.level >= 3 ? 'General manager' : 'Manager') : (j.level >= 3 ? 'Head ' : j.level === 2 ? 'Lead ' : j.level === 1 ? 'Senior ' : '') + (j.level ? JOBS[j.id].name.toLowerCase() : JOBS[j.id].name);
export const wage = j => j.id === 'own' ? Math.max(40, Math.round((j.books || []).reduce((a, b) => a + b, 0) / Math.max(1, (j.books || []).length))) : Math.round(JOBS[j.id].pay * (1 + 0.22 * j.level) * (j.path === 'manage' ? 1.15 : j.path === 'coast' ? .75 : 1));
export const rentIn = S => S.rentDay - S.day;
export const rel = (S, a, b) => {
  const k = a.id || a, j = b.id || b;
  S.rels[k] ??= {};
  return (S.rels[k][j] ??= { aff: 0, trust: 40, attr: 0, mem: [], last: 0 });
};
// The one gate for every kind of romance. Nobody under 18, no relatives, nobody who watched the other grow up.
export const wantsRomance = (S, p, q) => age(S, p) >= 18 && age(S, q) >= 18 && !isKin(p, q) && !((p.born != null || q.born != null) && Math.abs(age(S, p) - age(S, q)) > 7) && p.into.includes(q.pro);
export const gender = p => (p.pro === 'he' ? 'Male' : 'Female');

// ---------- writing to the world ----------
export function log(S, text, tone = '') { S.log.push({ d: S.day, m: Math.floor(S.minute), t: text, k: tone }); if (S.log.length > 140) S.log.splice(0, S.log.length - 140); }
export function story(S, text) { S.story.push({ age: age(S, me(S)), t: text }); }
export const pop = (S, id, text) => { (S.pops ??= []).push({ id, text }); };

export function remember(S, a, b, text, aff, trust = 0) { // a remembers something b did
  const r = rel(S, a, b);
  r.aff = clamp(r.aff + aff, -100, 100); r.trust = clamp(r.trust + trust);
  r.mem.unshift({ d: S.day, t: text, w: aff });
  if (r.mem.length > 10) { let i = r.mem.length - 1; let low = i; for (; i > 2; i--) if (Math.abs(r.mem[i].w) < Math.abs(r.mem[low].w)) low = i; r.mem.splice(low, 1); }
}
export function gain(S, p, skill, amt) {
  const before = Math.floor(p.skills[skill] / 10);
  p.skills[skill] = clamp(p.skills[skill] + amt * (1 - p.skills[skill] / 130) * (skill === 'smarts' && has(p, 'ambitious') ? 1.15 : 1));
  if (p.id === S.playerId && Math.floor(p.skills[skill] / 10) > before) { log(S, `You got noticeably better: ${skill} ${Math.floor(p.skills[skill])}.`, 'good'); pop(S, p.id, '⬆️'); }
}
// The day's money, line by line. book() files whatever changed since the last call, so the night report always adds up.
const worth = S => me(S).money - S.debt - S.shark;
export function book(S, t) {
  const n = Math.round(worth(S) - (S.mark ?? worth(S))); S.mark = worth(S); if (!n) return; S.ledger ??= [];
  const x = S.ledger.find(l => l.t === t && !l.move); if (x) x.n += n; else S.ledger.push({ t, n });
}
// Bills you cannot cover land on the credit card.
export function charge(S, amt) { const p = me(S); const cash = Math.min(p.money, amt); p.money -= cash; S.debt += amt - cash; return amt - cash; }
export function fx(S, p, o) {
  for (const [k, v] of Object.entries(o)) {
    if (NEEDS.includes(k)) p.needs[k] = clamp(p.needs[k] + v);
    else if (SKILLS.includes(k)) gain(S, p, k, v);
    else if (k === 'stress') p.stress = clamp(p.stress + (v > 0 ? v * (has(p, 'anxious') ? 1.25 : 1) : v), 0, 100);
    else if (k === 'health' || k === 'habit') p[k] = clamp(p[k] + v);
    else if (k === 'money') { if (v < 0 && p.id === S.playerId) charge(S, -v); else p.money = Math.max(0, p.money + v); }
    else if (k === 'perf') { if (p.job) p.job.perf = clamp(p.job.perf + v); }
  }
}
export function later(S, days, id, who = null, data = null) { S.sched.push({ d: S.day + days, id, who, data }); }
export function trigger(S, id, who = null, data = null) { S.pending.push({ id, who, data }); }
export function loseJob(S, why) { const p = me(S); if (!p.job) return; story(S, `${why} (${JOBS[p.job.id].name}, ${workplace(p.job)})`); p.job = null; S.blocks = S.blocks.filter(b => b.act !== 'work'); if (p.act?.id === 'work') { p.act = null; p.where = 'home'; p.pos = { f: objs(S).door.f, x: objs(S).door.x }; } }
export const onShift = S => !!me(S).job && me(S).act?.id === 'work';
export const shiftLeft = S => !!me(S).job && (onShift(S) || S.blocks.some(b => b.act === 'work' && !b.done));
export function walkOut(S) { const p = me(S); S.blocks = S.blocks.filter(b => b.done || b.act !== 'work'); if (onShift(S)) { p.act = null; p.where = 'home'; p.pos = { f: objs(S).door.f, x: objs(S).door.x }; } }
export function setPartner(S, a, b) { a.partner = b.id; b.partner = a.id; if (a.id === S.playerId) { S.suspicion = 0; story(S, `Got together with ${b.name}`); } }
export function split(S, a, b) {
  a.partner = null; b.partner = null; S.suspicion = 0; if (S.engaged) S.engaged = null; S.affair = S.affair === b.id ? null : S.affair;
  if (a.id === S.playerId || b.id === S.playerId) { const o = a.id === S.playerId ? b : a; o.ex = true; if (o.spouse) divorce(S, o); else story(S, `Broke up with ${o.name}`); fx(S, me(S), { stress: 18, fun: -20 }); }
}
// Pay down what you owe whenever you like. what: 'debt' (the card) or 'shark' (Sunshine Cash). Returns what was paid.
export function payOff(S, what, amt) {
  const p = me(S); if (!['debt', 'shark'].includes(what) || S.dead) return 0; const n = Math.max(0, Math.min(Math.floor(amt) || 0, p.money, S[what])); if (!n) return 0;
  p.money -= n; S[what] -= n; (S.ledger ??= []).push({ t: what === 'debt' ? 'Paid off your card' : 'Paid Sunshine Cash', n: -n, move: true });
  if (!S[what]) { if (what === 'shark') S.sched = S.sched.filter(e => e.id !== 'shark'); fx(S, p, { stress: -8 }); log(S, what === 'debt' ? 'The card is at zero. You check twice.' : 'Sunshine Cash is paid. The man almost smiles.', 'good'); }
  return n;
}
export function skipDays(S, n, reason) { S.skip = { n, reason }; }
export function moveHome(S, home) {
  if (S.at) leaveVenue(S);
  S.home = home; S.broken = null; S.strikes = 0; S.rentDay = S.day + RENT_EVERY;
  if (home !== 'apartment' || roommate(S)) { const r = roommate(S); if (r) sendAway(r); S.roommateId = null; }
  S.visits = {};
  for (const p of Object.values(S.people)) if (p.id !== S.playerId && p.alive) { if (lives(S, p)) settle(S, p); else if (p.where !== 'away') sendAway(p); }
  setRent(S);
  const p = me(S); p.where = 'home'; p.act = null; p.queue = []; p.pos = { f: objs(S).door.f, x: objs(S).door.x };
}
export function moveIn(S, p) { S.roommateId = p.id; p.where = 'home'; p.act = null; p.pos = { f: objs(S).bed2.f, x: objs(S).bed2.x }; rel(S, me(S), p).known = true; setRent(S); }
export function die(S, cause, line) {
  if (S.dead) return;
  const p = me(S); p.alive = false; p.act = null;
  S.dead = { cause, line, age: age(S, p), day: S.day }; S.pending = []; S.phase = 'dead';
}
export function killNpc(S, q, cause) {
  if (!q.alive) return; q.alive = false; q.where = 'away'; q.act = null;
  const mate = partner(S, q) || (q.partner && P(S, q.partner)); if (mate) { mate.partner = null; if (mate.id !== S.playerId && mate.spouse === q.id) mate.spouse = null; } q.partner = null;
  if (me(S).parents?.includes(q.id)) { const w = q.spouse && P(S, q.spouse), n = Math.round(Math.max(0, q.money) * (w?.alive ? .35 : 1) / Math.max(1, Object.values(S.people).filter(k => k.alive && k.parents?.includes(q.id)).length)); if (n) { book(S, 'Other'); me(S).money += n; book(S, `What ${q.name} left you`); log(S, `${q.name} left you $${n}.`, 'good'); } }
  if (S.affair === q.id) S.affair = null; if (S.roommateId === q.id) S.roommateId = null; delete S.visits[q.id]; lost(S, q);
  if (rel(S, me(S), q).known && !kinship(S, q) && Math.abs(rel(S, me(S), q).aff) < 9 && !q.ex) (S.news ??= []).push(`${q.name} died. You didn't know them well enough to know what to do with that.`);
  else if (rel(S, me(S), q).known) { story(S, `${q.name} died. ${cause}`); S.pending.push({ id: 'funeral', who: q.id, data: { cause } }); }
}

// ---------- making people ----------
const randTraits = S => { const keys = Object.keys(TRAITS); const a = pick(S, keys); let b; do b = pick(S, keys); while (b === a || TRAITS[a].opposite === b); return [a, b]; };
export function hiddenTrait(S, traits) { return pick(S, Object.keys(TRAITS).filter(t => !traits.includes(t) && !traits.some(x => TRAITS[x].opposite === t))); }
export function makePerson(S, o) {
  const id = 'p' + (S.nextId++);
  const p = {
    id, name: '', last: pick(S, LAST), pro: 'they', role: '', age0: 20, look: {}, traits: [], hidden: null, revealed: false, into: ['she', 'he', 'they'],
    needs: { hunger: 80, energy: 95, fun: 65, social: 60 }, health: 88, stress: 18, habit: 0,
    skills: { smarts: 6, charm: 6, fitness: 6, handiness: 6 }, edu: 0, credits: 0, money: 200, job: null,
    partner: null, alive: true, where: 'away', pos: { f: 0, x: 60 }, act: null, queue: [], ...o,
  };
  S.people[id] = p; return p;
}
export function makeNpc(S, role, o = {}) {
  const pro = pick(S, ['she', 'he']);
  const used = Object.values(S.people).map(p => p.name);
  const pool = [...NAMES[pro], ...NAMES.they].filter(n => !used.includes(n));
  const my = me(S);
  const p = makePerson(S, {
    pro, name: pool.length ? pick(S, pool) : pick(S, NAMES[pro]) + ' ' + 'II', role, body: randomBody(S, pro), age0: Math.max(18, age(S, my) + int(S, 0, 7)) - Math.floor((S.day - 1) / DAYS_PER_YEAR),
    look: { skin: pick(S, LOOKS.skin), hair: pick(S, LOOKS.hair), style: pick(S, LOOKS.style), shirt: pick(S, LOOKS.shirt) },
    traits: randTraits(S), habit: chance(S, .25) ? int(S, 15, 40) : 0, stress: int(S, 10, 45),
    into: pick(S, [['she', 'he', 'they'], ['she', 'he', 'they'], ['she', 'they'], ['he', 'they']]), ...o,
  });
  for (const s of SKILLS) p.skills[s] = int(S, 5, 45);
  p.edu = o.edu ?? (chance(S, .15) ? 2 : chance(S, .3) ? 1 : 0); p.credits = p.edu ? EDU_CREDITS[p.edu - 1] : 0;
  p.job = { id: pick(S, ['dish', 'barista', 'warehouse', 'call', 'bartender', 'office']), perf: int(S, 35, 75), level: 0, days: 0 };
  // attraction is decided by chemistry, not by the player
  const a = rel(S, my, p), b = rel(S, p, my);
  a.attr = wantsRomance(S, my, p) ? int(S, 10, 70) : 0; b.attr = wantsRomance(S, p, my) && my.into.length ? int(S, 5, 65) : 0;
  return p;
}
export function newGame({ name, look, traits, into = ['she', 'he', 'they'], body = 'carry', pro = body === 'sire' ? 'he' : 'she', seed }) {
  const S = {
    v: SAVE_VERSION, rng: seed | 0, nextId: 1, day: 1, minute: DAY_START, phase: 'morning', playerId: null, people: {}, rels: {},
    home: 'apartment', rent: HOMES.apartment.rent, rentDay: 1 + RENT_EVERY, strikes: 0, debt: 0, shark: 0, sharkDay: 0, broken: null,
    suspicion: 0, affair: null, heat: 0, chain: {}, sched: [], pending: [], cd: {}, event: null, outcome: null, visits: {},
    blocks: [], wants: [], troubleAt: [], log: [], story: [], report: null, snap: null, dead: null, skip: null, drank: false, engaged: null, weddingDay: 0, neglect: 0, gen: 1, line: [], from: 18, goal: null, goalsDone: [], loveDays: 0, legacy: null, at: null, arrived: 0, regulars: {}, roommateId: null, motherAlive: true, pops: [], arcs: {}, arcsDone: [], arcAt: 0, drunk: 0, peak: 0, hung: 0, vice: freshVice(),
  };
  const p = makePerson(S, { name, look, traits: [...traits], pro, into, body, age0: 18, money: 150, role: 'you' });
  S.salt = Math.abs(seed | 0) % 60; S.playerId = p.id; p.hidden = hiddenTrait(S, traits); p.where = 'home'; p.pos = { f: 0, x: 80 };
  p.job = { id: 'dish', perf: 50, level: 0, days: 0 };
  for (const t of traits) { if (t === 'reckless') p.skills.charm += 3; if (t === 'ambitious') p.skills.smarts += 4; if (t === 'anxious') p.skills.smarts += 3; if (t === 'romantic') p.skills.charm += 4; if (t === 'hothead') p.skills.fitness += 4; if (t === 'loyal') p.skills.handiness += 3; }
  const mate = makeNpc(S, 'Roommate'); moveIn(S, mate); mate.job.id = pick(S, ['barista', 'warehouse', 'call']);
  const cast = [[mate, 12, 45], [makeNpc(S, 'Works with you'), 6, 40], [makeNpc(S, 'Next-door neighbor'), 4, 40], [makeNpc(S, 'Old friend from school'), 34, 62]];
  for (const [q, aff, trust] of cast) for (const [a, b] of [[p, q], [q, p]]) { const r = rel(S, a, b); r.aff = aff; r.trust = trust; r.known = true; }
  story(S, `Moved into ${HOMES.apartment.name} with ${mate.name} and $150`);
  beginDay(S);
  return S;
}

// ---------- wants ----------
const WANTS = [ // [trait or null, action, text, condition]
  ['lazy', 'nap', 'Take a nap'], ['lazy', 'tv', 'Watch TV instead of anything else'], ['ambitious', 'study', 'Learn something useful'], ['ambitious', 'gig', 'Make some money on the side'],
  ['anxious', 'shower', 'Take a very long shower'], ['anxious', 'walk', 'Get out of your own head: go for a walk'], ['reckless', 'gamble', 'Put $20 on something stupid'], ['reckless', 'bar', 'Go to The Wet Sock'],
  ['romantic', 'flirt', 'Flirt with {n}', 'crush'], ['jealous', 'deep', 'Find out what {n} is really thinking', 'close'], ['hothead', 'argue', 'Have it out with {n}', 'enemy'], ['hothead', 'workout', 'Lift something heavy, angrily'],
  ['loyal', 'deep', 'Check in on {n} properly', 'close'], ['loyal', 'chat', 'Catch up with {n}', 'close'],
  [null, 'play', 'Do something with {n}', 'kid'], ['romantic', 'propose', 'Ask {n} to marry you', 'marry'],
  [null, 'cook', 'Eat something that isn\'t from a packet'], [null, 'walk', 'See the sky'], [null, 'tv', 'Watch one episode'], [null, 'joke', 'Make {n} laugh', 'home'],
];
function makeWants(S) {
  const p = me(S), list = [];
  for (const [t, act, text, cond] of WANTS) {
    if (t && !has(p, t)) continue;
    let who = null;
    if (cond) {
      if (cond === 'kid') { const c = kidsHome(S).filter(k => !baby(S, k)); if (!c.length) continue; who = pick(S, c); }
      else if (cond === 'marry') { who = partner(S); if (!who || p.spouse || S.engaged || rel(S, p, who).aff < 45) continue; } else {
      const near = others(S).filter(q => q.where !== 'away' || cond !== 'home').filter(q => rel(S, p, q).known);
      const c = near.filter(q => { const r = rel(S, p, q); return cond === 'home' ? q.id === S.roommateId : cond === 'close' ? r.aff > 15 : cond === 'enemy' ? r.aff < 0 : wantsRomance(S, p, q) && r.attr > 30; });
      if (!c.length) continue; who = pick(S, c); }
    }
    list.push([{ act, who: who?.id || null, text: text.replace('{n}', who?.name || ''), trait: t, done: false }, t ? 3 : 1]);
  }
  const out = [];
  while (out.length < 2 && list.length) { const w = weighted(S, list); list.splice(list.findIndex(x => x[0] === w), 1); if (!out.some(o => o.act === w.act)) out.push(w); }
  if (p.habit > 45) out[1] = { act: 'drink', who: null, text: 'Drink. Just one. (It won\'t be one.)', trait: null, done: false };
  S.wants = out;
}
function satisfy(S, act, who) {
  for (const w of S.wants) if (!w.done && w.act === act && (!w.who || w.who === who)) { w.done = true; fx(S, me(S), { stress: -12, fun: 6 }); pop(S, S.playerId, '⭐'); log(S, `Got what you wanted: ${w.text.toLowerCase()}.`, 'good'); }
}

// ---------- the shape of a day ----------
export function beginDay(S, hold = false) {
  const p = me(S);
  if (S.at) leaveVenue(S);
  S.ledger = []; S.mark = worth(S); S.minute = DAY_START; S.phase = 'morning'; S.blocks = []; S.drank = false; S.visits = {}; S.report = null;
  p.where = 'home'; p.act = null; p.queue = []; p.acts = {}; p.pos = { f: objs(S).bed.f, x: objs(S).bed.x + 20 };
  for (const q of folk(S)) { q.acts = {}; if (lives(S, q)) settle(S, q); else sendAway(q); }
  S.snap = { money: p.money, debt: S.debt, shark: S.shark, health: p.health, stress: p.stress, perf: p.job?.perf ?? null, job: p.job?.id, skills: { ...p.skills }, logAt: S.log.length ? S.log[S.log.length - 1] : null, rels: Object.fromEntries(folk(S).map(q => [q.id, rel(S, q, p).aff])) };
  newTwist(S); makeWants(S);
  S.troubleAt = S.day === 1 ? [int(S, 800, 880)] : [int(S, 560, 1000)];
  if (S.day > 2 && chance(S, .4)) S.troubleAt.push(int(S, 1080, 1290));
  // things with a date on them
  if (S.day >= S.rentDay) {
    if (p.money >= S.rent) { p.money -= S.rent; S.strikes = 0; log(S, `Rent paid: $${S.rent}.`); book(S, 'Rent'); S.rentPaid = { d: S.day, n: S.rent, left: p.money }; S.rentDay = S.day + RENT_EVERY; }
    else trigger(S, 'rentLate');
  }
  familyMorning(S);
  const ch = decade(S); if (S.chapter == null) S.chapter = ch; else if (ch !== S.chapter) { S.chapter = ch; S.lean = null; if (ch > 1) trigger(S, 'chapter', null, { n: ch }); }
  if (S.debt > 0) { S.debt = Math.ceil(S.debt * 1.025); book(S, 'Interest on your card'); }
  if (S.debt > 900) trigger(S, 'debtCollector');
  if (S.shark > 0 && S.day >= S.sharkDay) trigger(S, 'shark');
  const due = S.sched.filter(e => e.d <= S.day); S.sched = S.sched.filter(e => e.d > S.day);
  for (const e of due) if (!e.who || P(S, e.who)?.alive || EVENTS[e.id].ghost) trigger(S, e.id, e.who, e.data);
  if (!hold) pump(S);
}

export function focusOptions(S) {
  const p = me(S);
  return ['work', 'hustle', 'practice', 'class', 'person', 'hunt', 'out', 'rest'].filter(f => f !== 'work' || p.job).map(id => ({
    id, against: p.traits.concat(p.revealed ? [p.hidden] : []).find(t => TRAITS[t].hates.includes(id)) || null, loves: p.traits.concat(p.revealed ? [p.hidden] : []).find(t => TRAITS[t].loves.includes(id)) || null,
    blocked: focusOff(S, id) || (id === 'hunt' && owner(S) ? 'You have a business to run' : null) || (id === 'class' && p.money < price(S, 'class') ? 'You need $40' : id === 'class' && p.edu >= 2 ? 'You already have a degree' : null), today: note(S, id),
  }));
}
export function setPlan(S, { focus, arg = null, sick = false }) {
  const p = me(S); let shift = null;
  if (p.job) {
    const j = hours(p.job);
    if (sick) { if (!sickFree(S)) fx(S, p, { perf: -9 }); log(S, owner(S) ? 'You called in sick, to yourself. You didn\'t believe you.' : 'Called in sick. You were not sick.'); p.job.missed = (p.job.missed || 0) + 1; }
    else { shift = [j.start, j.end]; S.blocks.push({ act: 'work', start: j.start, end: j.end }); }
  }
  const t = Object.keys(TRAITS).find(k => has(p, k) && TRAITS[k].hates.includes(focus));
  if (t) fx(S, p, { stress: 7 });
  const l = Object.keys(TRAITS).find(k => has(p, k) && TRAITS[k].loves.includes(focus));
  if (l) fx(S, p, { stress: -4 });
  S.focus = { id: focus, arg };
  const act = { hustle: 'hustle', practice: { smarts: 'study', charm: 'mirror', fitness: 'workout', handiness: 'tinker' }[arg], class: 'class', person: 'date', hunt: 'apply', out: VENUES[arg]?.go, rest: 'rest' }[focus];
  if (act) {
    const mins = focus === 'practice' ? 150 : focus === 'hunt' ? 60 : ACTIONS[act].mins;
    let start = !shift ? (['person', 'class'].includes(focus) ? 1080 : 600) : shift[0] >= 850 ? Math.max(500, shift[0] - mins - 50) : shift[1] + 55;
    if (focus === 'out') start = outStart(S, arg, shift);
    if (start != null) S.blocks.push({ act, arg, start, end: start + mins, focus: true });
  }
  S.blocks.sort((a, b) => a.start - b.start);
  S.phase = 'day';
}
const planFor = (S, q) => { if (!lives(S, q)) return null; if (minor(S, q)) return !is(S, 'snowday') && age(S, q) >= 5 && S.minute >= 510 && S.minute < 900 ? { end: 900 } : null; if (!q.job) return null; const j = JOBS[q.job.id]; return S.minute >= j.start && S.minute < j.end ? j : null; };

// ---------- acting ----------
export function startAct(S, p, id, o = {}) {
  const a = SOCIALS[id] || ACTIONS[id];
  p.act = { id, soc: !!SOCIALS[id], who: o.who || null, arg: o.arg || null, by: o.by || 'auto', phase: 'go', t: 0, mins: o.mins || a.mins, end: o.end || null, block: !!o.block };
}
export function reason(S, id, who = null) { // why the player cannot do this now, or null
  const p = me(S), a = ACTIONS[id];
  if (a?.deed) return deedReason(S, id, who);
  if (SOCIALS[id]) {
    const q = P(S, who), r = rel(S, p, q), r2 = r;
    if (!q.alive) return 'They\'re dead';
    const a = SOCIALS[id], y = age(S, q); if (minor(S, q) ? !a.kid || y < a.kid[0] || y > a.kid[1] : a.kid && !a.any) return 'Not with them';
    if (id === 'introduce') return r2.known ? 'You\'ve met' : null; if (!r2.known) return 'You haven\'t met';
    if (id === 'setup') return others(S).some(o => o !== q && rel(S, p, o).known && o.id !== p.partner) && q.id !== p.partner ? null : 'Nobody to introduce';
    if (['propose', 'trybaby'].includes(id) && level(S)) return 'Not until you\'re sober';
    if (id === 'propose') return p.partner !== q.id ? 'You\'re not together' : p.spouse ? 'Already married' : S.engaged ? 'Already engaged' : p.money < 120 ? 'A ring is $120' : null;
    if (id === 'trybaby') return p.partner !== q.id ? 'You\'re not together' : p.preg || q.preg ? 'Already expecting' : null;
    if (id === 'deep' && r.aff < 20) return 'You\'re not close enough';
    if (id === 'flirt' && !wantsRomance(S, p, q)) return 'Not your type';
    if (id === 'askout') return !wantsRomance(S, p, q) ? 'Not your type' : p.partner === q.id ? 'Already official' : p.partner ? 'You\'re with someone' : null;
    if (id === 'breakup' && p.partner !== q.id) return 'You\'re not together';
    return null;
  }
  if (p.where === 'venue' ? !a.out || !(id === 'leave' || VENUES[S.at].acts.includes(id)) : a.out) return p.where === 'venue' ? 'You\'re out' : 'Not here';
  if (actOff(S, id)) return actOff(S, id);
  if (p.money < price(S, id)) return `You need $${a.cost}`;
  if (a.from && S.minute < a.from) return 'Not open yet';
  if (a.until && S.minute > a.until) return 'Closed for today';
  if (id === 'apply' && owner(S)) return 'You have a business to run';
  if (id === 'fix' && !S.broken) return 'Nothing is broken. Yet';
  if (id === 'sleep' && S.minute < 1200) return 'Too early. Try a nap';
  if (id === 'adopt') return S.adopting ? 'You\'re on the list' : S.home === 'motel' ? 'They won\'t place a child at the Sleep Eazy' : !p.job ? 'You need a job first' : S.record ? 'Not with your record' : p.money < 300 ? 'You need $300' : age(S, p) < 21 ? 'You have to be 21' : p.where !== 'home' ? 'You\'re out' : null;
  if (id === 'bar' && S.vice.barred > S.day) return `You're barred for ${S.vice.barred - S.day} more day${S.vice.barred - S.day === 1 ? '' : 's'}`;
  if ((id === 'smoke' || id === 'smokeBar') && p.preg) return 'Not while you\'re pregnant'; if ((id === 'smoke' || id === 'smokeBar') && hb(p).today >= 6) return 'Your chest says no';
  if (id === 'patches') return hb(p).smoke < 10 ? 'You don\'t need these (yet)' : hb(p).patch > S.day ? 'You\'re wearing one' : null;
  if (id === 'group' && p.habit < 20 && hb(p).smoke < 20 && !(S.chain.pills > 1)) return 'You don\'t need this (yet)';
  if (a.away && !a.out && p.where !== 'home') return 'You\'re out';
  return null;
}
export function enqueue(S, id, o = {}) {
  const p = me(S);
  if (reason(S, id, o.who)) return false;
  // people sometimes just don't
  const tag = ACTIONS[id]?.tag;
  if (tag === 'effort' && !S.wants.some(w => w.act === id) && chance(S, (has(p, 'lazy') ? .16 : 0) + (p.stress > 80 ? .22 : 0) + (p.needs.energy < 12 ? .3 : 0))) {
    pop(S, p.id, '🙅'); log(S, `You meant to ${ACTIONS[id].name.toLowerCase()}. You didn't.`, 'bad'); return 'refused';
  }
  if (p.queue.length >= 3) p.queue.pop();
  p.queue.push({ id, ...o, by: 'you' });
  if (p.act && p.act.by === 'auto' && !p.act.block) finish(S, p, true);
  return true;
}
export function cancelAct(S) { const p = me(S); if (p.act && !p.act.block) finish(S, p, true); p.queue = []; }
export function invite(S, who) {
  const p = me(S), q = P(S, who), r = rel(S, q, p);
  if (S.visits[who] || q.where === 'home') return `${q.name} is already here.`;
  if (S.minute > 1260) return 'It\'s too late to invite anyone.';
  if (S.asked?.[who] === S.day) return `${q.name} already said no today.`;
  (S.asked ??= {})[who] = S.day;
  if (r.aff < -10) return `${q.name} left you on read. That's probably about ${r.mem.find(m => m.w < 0)?.t || 'something you did'}.`;
  if (!chance(S, .45 + r.aff / 130)) return pick(S, [`${q.name}: "ugh can't tonight"`, `${q.name} says they'd love to, in a way that means no.`]);
  S.visits[who] = { at: S.minute + 30, until: S.minute + 210 }; return `${q.name} is on the way.`;
}

function place(S, p) { // where the current action happens
  const O = around(S, p).objs, a = p.act;
  if (a.soc) { const q = P(S, a.who); if (!q || q.where !== p.where) return null; const side = p.pos.x <= q.pos.x ? -1 : 1; let x = q.pos.x + side * 30; if (x < 18) x = q.pos.x + 30; if (x > 340) x = q.pos.x - 30; return { f: q.pos.f, x }; }
  if (a.id === 'listen') return { ...p.pos };
  let o = ACTIONS[a.id].obj; if (o === 'bed' && minor(S, p)) { const b = kidBed(S, p); return { f: b.f, x: b.x }; } if (o === 'bed' && p.id === S.roommateId) o = 'bed2';
  if (o === 'bed' && (!lives(S, p) || p.id === S.guest)) o = 'sofa'; if (o === 'bed' && p.id === me(S).spouse) return { f: O.bed.f, x: O.bed.x + 13 };
  const at = O[o] || O.booth || O.door; return { f: at.f, x: at.x };
}
const WALK = 13;
function walk(S, p, to) {
  const goal = to.f === p.pos.f ? to.x : around(S, p).stairs;
  const d = goal - p.pos.x; p.face = d < 0 ? -1 : 1;
  if (Math.abs(d) <= WALK) { p.pos.x = goal; if (to.f !== p.pos.f) { p.pos.f += Math.sign(to.f - p.pos.f); return false; } return true; }
  p.pos.x += Math.sign(d) * WALK; return false;
}

function finish(S, p, aborted = false) {
  const a = p.act; p.act = null; if (!a) return;
  const mine = p.id === S.playerId;
  if (a.phase === 'do' && !a.soc && ACTIONS[a.id].away) { if (mine && S.at) leaveVenue(S); p.where = 'home'; p.pos = { f: objs(S).door.f, x: objs(S).door.x }; }
  if (a.soc) { const q = P(S, a.who); if (q?.act?.id === 'listen') q.act = null; }
  if (aborted || a.phase !== 'do') return;
  p.acts ??= {}; p.acts[a.id] = (p.acts[a.id] || 0) + 1;
  if (a.soc) { social(S, p, P(S, a.who), a.id, a.arg); if (mine) { if (a.by === 'you' && a.who === p.spouse && S.twist?.id === 'anniv') S.twist.done = true; book(S, SOCIALS[a.id]?.name || 'Other'); satisfy(S, a.id, a.who); } return; }
  if (!mine) { if (a.id === 'fix') { S.broken = null; log(S, `${p.name} fixed it, and will be mentioning that.`); } return; }
  if (ACTIONS[a.id].deed) return deedDone(S, a);
  satisfy(S, a.id, null); if (ACTIONS[a.id].venue) return enterVenue(S, ACTIONS[a.id].venue);
  if (a.id === 'gig') { const c = 16 + Math.round(p.skills.smarts * .4); p.money += c; book(S, 'Side work'); pop(S, p.id, `+$${c}`); }
  if (a.id === 'hustle') { const c = (34 + Math.round(p.skills.smarts * .6)) * (is(S, 'order') ? 2 : 1); p.money += c; book(S, 'Side work'); pop(S, p.id, `+$${c}`); log(S, `Hustled up $${c}.`, 'good'); }
  if (a.id === 'gamble') { if (chance(S, .31)) { p.money += 55; book(S, ACTIONS.gamble.name); pop(S, p.id, '+$55'); fx(S, p, { fun: 15, habit: 2 }); log(S, 'Won $55. This is how they get you.', 'good'); } else { pop(S, p.id, '📉'); fx(S, p, { stress: 5 }); } }
  if (a.id === 'cook' && chance(S, clamp(.24 - p.skills.handiness * .004 + (p.needs.energy < 15 ? .12 : 0) + (level(S) > 1 ? .25 : 0), .02, .65))) {
    fx(S, p, { hunger: -30, stress: 6 }); pop(S, p.id, '🔥');
    if ((p.needs.energy < 15 || level(S) > 1) && !(S.cd.kitchenFire > S.day) && chance(S, .3)) trigger(S, 'kitchenFire'); else log(S, 'Burned dinner. Ate it anyway.', 'bad');
  }
  bodyAct(S, a.id === 'smokeBar' ? 'smoke' : a.id);
  if (a.id === 'drink' || a.id === 'round') sip(S); if ({ snack: 1, cook: 1, takeout: 1, fries: 1, cafe: 1 }[a.id]) soak(S, a.id === 'cook' ? 16 : 10);
  if (a.id === 'group' || a.id === 'clinic') getClean(S, 2);
  if (level(S) > 1 && ACTIONS[a.id].tag === 'effort') { log(S, `You did it drunk. Hardly any of it went in.`, 'bad'); if (['workout', 'lift', 'run', 'tinker', 'fix', 'workshop'].includes(a.id) && chance(S, .3)) { fx(S, p, { health: -Math.min(8, Math.max(0, p.health - 6)), stress: 5 }); log(S, 'You were drunk, and you dropped something. It was heavy. It was on your foot.', 'bad'); } }
  if (a.id === 'fix') { if (chance(S, .45 + p.skills.handiness / 90)) { log(S, `Fixed the ${S.broken}. Actually fixed it.`, 'good'); S.broken = null; fx(S, p, { stress: -8 }); } else { log(S, `The ${S.broken} is still broken, and now it makes a noise.`, 'bad'); fx(S, p, { stress: 7 }); } }
  if (a.id === 'clinic') { if (S.chain.lump) { S.chain.lump = 0; S.chain.treated = true; log(S, 'They caught it early. You sat in the parking lot for a while.', 'good'); story(S, 'Caught an illness early'); } else log(S, 'Patched up at the clinic.'); }
  if (a.id === 'adopt') { S.adopting = true; log(S, 'You filled in forty pages. Now you wait.'); later(S, int(S, 3, 6), 'adoptAnswer'); }
  const studied = ['study', 'library'].includes(a.id) && a.by !== 'auto' && p.acts[a.id] === 1 && p.edu < 2 && !(p.acts.study && p.acts.library);
  if (a.id === 'class' || a.id === 'lecture' || studied) { p.credits += studied ? .25 : 1; const need = EDU_CREDITS[p.edu]; if (need && p.credits >= need) { p.edu++; log(S, `You earned a ${EDU[p.edu].toLowerCase()}!`, 'good'); story(S, `Earned a ${EDU[p.edu].toLowerCase()}`); fx(S, p, { stress: -20 }); } }
  if (a.id === 'round') { if (chance(S, .22) && Object.values(S.people).some(q => q.where === 'venue' && q !== p && !rel(S, p, q).known)) trigger(S, 'barMeet'); else if (chance(S, .1) && !(S.cd.barFight > S.day)) trigger(S, 'barFight'); }
  if (a.id === 'apply') interview(S, a.arg);
  if (a.id === 'date') { const q = P(S, a.arg); if (q?.alive) dateResult(S, q); }
}
export function jobOdds(S, id) {
  const p = me(S), j = JOBS[id]; let lack = 0; if (j.own) return 0;
  for (const [k, v] of Object.entries(j.req)) lack += Math.max(0, v - p.skills[k]);
  if ((j.edu || 0) > p.edu) return 0;
  return clamp(.78 - lack * .06 + p.skills.charm * .002 - (p.stress > 75 ? .15 : 0) - (p.habit > 50 ? .15 : 0) - (S.record ? .2 : 0) - (level(S) > 1 ? .25 : 0) + (is(S, 'fair') ? .22 : 0), 0, .95);
}
function interview(S, id) {
  const p = me(S), j = JOBS[id]; if (!j || owner(S)) return;
  if (chance(S, jobOdds(S, id))) { p.job = { id, perf: 50, level: 0, days: 0 }; log(S, `You got the job: ${j.name} at ${j.at}. You start tomorrow.`, 'good'); story(S, `Hired: ${j.name} at ${j.at}`); fx(S, p, { stress: -10 }); S.blocks = S.blocks.filter(b => b.done || b.act !== 'work'); pop(S, p.id, '🎉'); }
  else { log(S, `${j.at} went with someone else.`, 'bad'); fx(S, p, { stress: 9 }); pop(S, p.id, '📭'); }
}
function dateResult(S, q) {
  const p = me(S), r = rel(S, q, p), m = rel(S, p, q); const isP = p.partner === q.id;
  const free = freeEvening(S, q); if (S.twist?.id === 'anniv' && q.id === p.spouse) S.twist.done = true;
  if (minor(S, q)) { if (!free) charge(S, 20); book(S, `Day out with ${q.name}`); fx(S, q, { stress: -25 }); tend(S, q, p, free ? 55 : 38, (p.stress > 75 ? 5 : 12) + (free ? 8 : 0)); r.mem.unshift({ d: S.day, t: 'the day you spent together', w: 12 }); r.mem.length = Math.min(10, r.mem.length); log(S, `A whole day with ${q.name}. ${q.name} fell asleep on the bus home.`, 'good'); return; }
  const good = chance(S, clamp(.6 + r.aff / 300 + p.skills.charm / 300 - (p.stress > 70 ? .2 : 0) - (p.needs.energy < 25 ? .15 : 0) - (level(S) > 1 ? .25 : 0) + (free ? .2 : 0), .1, .95));
  if (!free) charge(S, 30); book(S, `Evening with ${q.name}`); r.last = m.last = S.day; r.known = m.known = true;
  if (good) { remember(S, q, p, 'a really good evening', isP ? 9 : 12, 6); m.aff = clamp(m.aff + 10, -100, 100); if (r.attr > 20 && m.attr > 20) { r.attr = clamp(r.attr + 6); m.attr = clamp(m.attr + 6); } log(S, `A genuinely good evening with ${q.name}.`, 'good'); if (isP || S.affair === q.id) maybeConceive(S, q, .16); }
  else { remember(S, q, p, pick(S, ['you checking your phone all night', 'that thing you said to the waiter', 'you talking about yourself for two hours']), -5); m.aff -= 3; fx(S, p, { stress: 6 }); log(S, `The evening with ${q.name} was a bit of a disaster.`, 'bad'); }
}

export function social(S, a, b, kind, arg = null) {
  if (!b) return; if (SOCIALS[kind].kid && minor(S, b) && !['chat', 'joke', 'deep', 'apology'].includes(kind)) return parenting(S, a, b, kind);
  if (minor(S, b)) { b.care = clamp(b.care + 8); soothe(S, b, 4); }
  if (kind === 'introduce') { const strangers = !rel(S, a, b).known, r = introduce(S, a, b), toYou = b.id === S.playerId, o = toYou ? a : b; for (const x of [a, b]) { fx(S, x, { social: 16 }); pop(S, x.id, r.ok ? '👋' : '😐'); } if (strangers && (toYou || a.id === S.playerId)) { gain(S, me(S), 'charm', .8); log(S, `${toYou ? `${a.name} came over and said hi` : `You met ${b.name}`}. ${r.ok ? r.like ? 'You\'re weirdly similar.' : TRAITS[o.traits[0]].blurb : 'It was a bit stiff.'}`, r.ok ? 'good' : ''); } return; }
  if (kind === 'setup') { const c = P(S, arg); if (!c?.alive || c === b) return; const spark = setUp(S, a, b, c); fx(S, a, { social: 12, fun: 6 }); pop(S, b.id, '🤝'); log(S, `You put ${b.name} in touch with ${c.name}. ${spark ? 'Something might happen there.' : 'As friends, at least.'}`); return; }
  const ra = rel(S, a, b), rb = rel(S, b, a); ra.last = rb.last = S.day; ra.known = rb.known = true;
  const mine = a.id === S.playerId, toMe = b.id === S.playerId, n = mine ? 'You' : a.name, m = toMe ? 'you' : b.name, you = mine ? 'you' : a.name;
  const lit = mine ? level(S) : 0; // tipsy helps. drunk doesn't, but it's louder
  let odds = clamp(.62 + rb.aff / 260 + a.skills.charm / 280 - b.stress / 420 - (a.stress > 75 ? .12 : 0) + [0, .08, -.08, -.2][lit], .08, .96);
  const both = (x, t = 0) => { ra.aff = clamp(ra.aff + x * .8, -100, 100); rb.aff = clamp(rb.aff + x, -100, 100); ra.trust = clamp(ra.trust + t); rb.trust = clamp(rb.trust + t); };
  const say = (t, k) => { if (mine || toMe) log(S, t, k); };
  const ok = chance(S, odds); const done = (g, bad) => { pop(S, a.id, ok ? g : bad); pop(S, b.id, ok ? g : bad); };
  fx(S, a, { social: 16 }); fx(S, b, { social: 14 });
  if (mine) gain(S, a, 'charm', .5); if (lit === 1) fx(S, a, { fun: 5 });
  if (lit > 1 && !ok && !minor(S, b) && ['chat', 'joke', 'gossip', 'deep'].includes(kind)) { remember(S, b, a, 'what you said when you were drunk', -8, -4); pop(S, b.id, '😠'); return say(`You were drunk, and you said the thing about ${m === 'you' ? 'them' : m}'s hair. It turned into an argument.`, 'bad'); }
  switch (kind) {
    case 'chat': both(ok ? 3 : -1, ok ? 1 : 0); done('🙂', '😐'); break;
    case 'joke': fx(S, a, { fun: 10 }); fx(S, b, { fun: ok ? 12 : 0 }); both(ok ? 4 : -3); done('😂', '😬'); if (!ok) say(`${n === 'You' ? 'Your' : n + '\'s'} joke did not land.`, 'bad'); break;
    case 'deep': if (ok) { both(8, 7); fx(S, a, { stress: -10 }); if (minor(S, b)) soothe(S, b, 14); else fx(S, b, { stress: -8 }); } else both(-2, -1); done('🫂', '🥶'); if (ok && mine) { maybeReveal(S, .12); overheard(S, 'deep', b); } break;
    case 'gossip': both(ok ? 4 : -2, ok ? 1 : -4); fx(S, a, { fun: 8 }); done('👀', '😒'); if (mine && ok) overheard(S, 'gossip', b); if (mine && chance(S, .22)) { const t = others(S).filter(q => q.id !== b.id && rel(S, a, q).known); if (t.length) later(S, int(S, 1, 2), 'gossipBack', pick(S, t).id, { via: b.name }); } break;
    case 'flirt': {
      const into = wantsRomance(S, b, a) && a.into.length && b.into.length;
      if (into && chance(S, clamp(.25 + rb.attr / 130 + rb.aff / 300 + a.skills.charm / 260 + (lit ? .08 : 0), .05, .95))) { both(3); rb.attr = clamp(rb.attr + (lit > 1 ? 10 : 7)); ra.attr = clamp(ra.attr + 5); pop(S, a.id, '😍'); pop(S, b.id, '😊'); fx(S, a, { fun: 12 }); }
      else { both(lit > 1 ? -11 : -4, lit > 1 ? -6 : -2); pop(S, a.id, '😶'); pop(S, b.id, '😬'); fx(S, a, { stress: 5 }); say(mine ? lit > 1 ? `You were drunk, and it came out as a poem. ${b.name} has asked you to stop.` : `${b.name} looked at you like a parking ticket.` : `${a.name} flirted at you. You changed the subject.`); }
      const pl = me(S); if (mine && pl.partner && pl.partner !== b.id) { const w = partner(S); S.suspicion = clamp(S.suspicion + (w && w.where === a.where ? 35 : 10) * (w && has(w, 'jealous') ? 1.5 : 1)); if (w && w.where === a.where) remember(S, w, pl, `you flirting with ${b.name} right there`, -16, -15); }
      break;
    }
    case 'askout': {
      const p = clamp((rb.attr - 25) / 60 + rb.aff / 130 + a.skills.charm / 300, 0, .95);
      if (rb.attr > 0 && !b.partner && chance(S, p)) { setPartner(S, a, b); both(14, 8); pop(S, a.id, '💞'); pop(S, b.id, '💞'); log(S, `You and ${b.name} are official.`, 'good'); fx(S, a, { stress: -15, fun: 20 }); }
      else { both(-5); fx(S, a, { stress: 14 }); pop(S, a.id, '💔'); log(S, b.partner ? `${b.name} is seeing ${P(S, b.partner).name}. Oh.` : `${b.name} said you were "like family."`, 'bad'); }
      break;
    }
    case 'apology': { const g = rb.mem.find(x => x.w < 0 && !x.s); if (!g) { both(1); break; } if (chance(S, .35 + rb.trust / 200 + a.skills.charm / 250)) { g.s = 1; rb.aff = clamp(rb.aff - g.w * .6, -100, 100); rb.trust = clamp(rb.trust + 5); pop(S, b.id, '🥹'); say(`${b.name} forgave you, mostly, for ${g.t}.`, 'good'); } else { pop(S, b.id, '🙄'); say(`${b.name} is not ready to hear it about ${g.t}.`); } break; }
    case 'borrow': if (rb.loan) { both(-6, -6); say(`"You still owe me from last time," says ${b.name}.`, 'bad'); } else if (chance(S, clamp(rb.aff / 90 + rb.trust / 260 - .1, 0, .9))) { a.money += 60; rb.loan = 60; pop(S, a.id, '+$60'); later(S, int(S, 4, 6), 'loanDue', b.id); say(`${b.name} lent you $60. They'll remember.`, 'good'); } else { both(-4, -3); fx(S, a, { stress: 6 }); say(`${b.name} says money's tight. It isn't.`, 'bad'); } break;
    case 'argue': { fx(S, a, { stress: has(a, 'hothead') ? -14 : 8 }); fx(S, b, { stress: 14 }); if (ok && rb.trust > 45) { both(-2, 5); say(`${n} and ${m} had it out. It actually cleared the air.`); pop(S, b.id, '😤'); } else { remember(S, b, a, mine ? 'a screaming match' : 'that argument', -13, -6); ra.aff -= 7; pop(S, a.id, '🤬'); pop(S, b.id, '🤬'); say(mine ? `Huge fight with ${b.name}.` : `${a.name} picked a fight with you.`, 'bad'); } break; }
    case 'insult': remember(S, b, a, pick(S, ['what you said about their life', 'being called a waste of rent', 'that crack about their family']), -22, -10); ra.aff -= 5; fx(S, b, { stress: 16 }); fx(S, a, { stress: -6 }); pop(S, b.id, '😢'); pop(S, a.id, '😈'); say(`You said something to ${b.name} that you can't take back.`, 'bad'); break;
    case 'propose': { a.money -= 120; if (chance(S, clamp((rb.aff - 25) / 70 + (rb.trust - 40) / 200 + (has(b, 'romantic') ? .15 : 0) - (has(b, 'reckless') ? .1 : 0), 0, .96))) { S.engaged = b.id; S.weddingDay = S.day + 2; both(14, 8); pop(S, a.id, '💍'); pop(S, b.id, '😭'); log(S, `${b.name} said yes. The wedding is in two days.`, 'good'); story(S, `Got engaged to ${b.name}`); fx(S, a, { stress: -15, fun: 25 }); } else { both(-6, -3); fx(S, a, { stress: 20 }); a.money += 70; pop(S, a.id, '💔'); log(S, `${b.name} said "not yet" and looked at the ring like it was a bill. The shop gave you $70 back.`, 'bad'); } break; }
    case 'trybaby': { if (!chance(S, clamp(.25 + rb.aff / 130 + (has(b, 'loyal') ? .15 : 0) - (has(b, 'reckless') ? .15 : 0), .05, .95))) { both(-3); pop(S, b.id, '😶'); log(S, `${b.name} isn't ready for a child. The question stays in the room.`, 'bad'); break; } both(4, 3); pop(S, a.id, '💞'); pop(S, b.id, '💞'); if (!couldConceive(S, a, b)) log(S, `You both want this. It can't happen the usual way for you two. There's an adoption agency across town.`); else { log(S, `You and ${b.name} decided to try.`, 'good'); maybeConceive(S, b, .45); } break; }
    case 'breakup': split(S, a, b); remember(S, b, a, 'you breaking up', -30, -15); log(S, `You ended it with ${b.name}.`, 'bad'); pop(S, b.id, '💔'); if (S.roommateId === b.id) later(S, 1, 'roommateLeaves', b.id); break;
  }
}
function parenting(S, a, k, kind) {
  const d = { hold: [22, 3, '🍼'], play: [20, 5, '🧸'], teach: [14, 3, '✏️'], scold: [2, -7, '😠'] }[kind], drunk = a.id === S.playerId && level(S) > 1, sour = (a.stress > 78 || drunk) && kind !== 'scold'; if (drunk) log(S, `${k.name} kept looking at you, and then at the door.`, 'bad');
  tend(S, k, a, d[0], sour ? 0 : d[1]); fx(S, a, { social: 8, stress: kind === 'hold' ? -2 : -4, energy: -3 }); fx(S, k, { fun: kind === 'play' ? 25 : 0, social: 15, stress: kind === 'scold' ? 8 : 0 }); soothe(S, k, { hold: 6, play: 12, teach: 4, scold: 0 }[kind]); pop(S, k.id, sour ? '😟' : d[2]);
  if (kind === 'teach' && k.taught !== S.day) { k.taught = S.day; k.school = clamp((k.school || 0) + 4); }
  if (kind === 'play') fx(S, a, { fun: 10 }); if (kind === 'teach') for (const s of ['smarts', 'handiness', 'charm']) gain(S, k, s, .5 + a.skills[s] / 60);
  if (kind === 'scold' && a.id === S.playerId) { log(S, `You told ${k.name} off. ${k.name} went very quiet.`); k.behave = S.day; }
}
export function maybeReveal(S, p) { const m = me(S); if (!m.revealed && chance(S, p)) trigger(S, 'reveal'); }

// ---------- autonomy: everyone, including you, runs on this ----------
function decide(S, p) {
  if (p.where === 'venue') return venueDecide(S, p);
  const mine = p.id === S.playerId, res = lives(S, p), n = p.needs, list = [];
  const u = k => ((100 - n[k]) / 100) ** 2;
  const done = id => (p.acts?.[id] || 0);
  const add = (id, w) => { const a = ACTIONS[id]; if (mine && (reason(S, id))) return; if (!mine && a.cost > 15) return; list.push([[id], w / (1 + done(id) * .8)]); };
  if (minor(S, p)) return kidDecide(S, p, u);
  if (res && (S.minute >= 1380 || (S.minute >= 1290 && n.energy < 40) || (S.minute >= 1200 && n.energy < 8))) { startAct(S, p, 'sleep'); return; }
  if (res) {
    if (n.hunger < 65) { add('snack', u('hunger') * (p.money < 25 ? 3 : 1.6)); add('cook', u('hunger') * 3.4 * (n.energy < 20 ? .4 : 1)); }
    if (n.energy < 45) { add('nap', u('energy') * (has(p, 'lazy') ? 3 : 1.4) * (S.minute < 1140 ? 1 : 0)); add('coffee', u('energy')); }
    if (has(p, 'lazy') && n.hunger < 55) add('takeout', u('hunger') * 1.6);
    add('shower', .12 + p.stress / 400); add('scroll', .15 + u('fun') * .6); add('walk', (p.stress / 100) ** 2 * .8 + (has(p, 'reckless') ? .1 : .05));
    if (has(p, 'hothead') || p.skills.fitness > 25) add('workout', .15 + p.stress / 500); if (has(p, 'ambitious')) add('study', .3);
    if (p.habit > 15 && S.minute > 900 && !(mine && enough(S))) add('drink', (p.habit / 100) ** 1.3 * 2.6 + (p.stress / 100) ** 2); if (has(p, 'reckless') && p.money > 60) add('gamble', .12);
  }
  add('tv', .15 + u('fun') * 1.8);
  for (const q of Object.values(S.people)) {
    if (q.id === p.id || q.where !== 'home' || !q.alive || q.act?.id === 'sleep' || q.act?.soc || q.act?.id === 'listen') continue;
    const r = rel(S, p, q), w = u('social') * 1.8 + .12; const so = (id, k) => list.push([[id, q.id], w * k]);
    if (minor(S, q)) { if (res && p.id !== S.roommateId) list.push([[baby(S, q) ? 'hold' : 'play', q.id], .15 + ((100 - q.care) / 100) ** 2 * (mine ? 1.3 : 1.6)]); continue; }
    if (r.aff < -18) { so('argue', (has(p, 'hothead') ? 1.4 : .25) * (1 + p.stress / 80)); continue; }
    so('chat', 1); so('joke', .7); if (r.aff > 30) so('deep', .5);
    const taken = p.partner && p.partner !== q.id;
    if (wantsRomance(S, p, q) && r.attr > 35 && (!taken || (has(p, 'romantic') && p.stress > 60))) so('flirt', (has(p, 'romantic') ? 1.1 : .4) * r.attr / 70);
  }
  const c = weighted(S, list); if (!c) return startAct(S, p, 'tv');
  startAct(S, p, c[0], { who: c[1] });
}

function kidDecide(S, p, u) {
  if (S.minute >= (age(S, p) > 12 ? 1350 : 1260)) return startAct(S, p, 'sleep');
  const list = [[['tv'], .3 + u('fun')], [['toys'], age(S, p) < 13 ? .5 + u('fun') : 0], [['scroll'], age(S, p) > 11 ? .5 : 0], [['snack'], u('hunger') * 3], [['study'], has(p, 'ambitious') && age(S, p) > 7 ? .4 : .05]];
  for (const q of Object.values(S.people)) if (q.id !== p.id && q.alive && q.where === 'home' && !baby(S, q) && !q.act?.soc && !q.act?.block && !['sleep', 'listen'].includes(q.act?.id) && lives(S, q)) list.push([[chance(S, .5) ? 'chat' : 'joke', q.id], .25 + u('social')]);
  const c = weighted(S, list); startAct(S, p, c[0], { who: c[1] });
}
// Left alone, you stop after a couple, unless stopping is the problem. You never mix drink with pills by accident.
export const enough = S => mixing(S) || level(S) > 2 || (S.drunk >= 20 && me(S).habit < 45);
function tick(S, p) {
  if (baby(S, p)) return;
  const mine = p.id === S.playerId, n = p.needs, away = p.where === 'out';
  n.hunger = clamp(n.hunger - .078); n.energy = clamp(n.energy - .058 * (mine ? drain(S) : 1)); n.fun = clamp(n.fun - .05); n.social = clamp(n.social - .042 * (has(p, 'loyal') || has(p, 'romantic') ? 1.2 : 1));
  let s = -.008; if (n.hunger < 20) s += .05; if (n.energy < 18) s += .04; if (n.fun < 18) s += .03; if (n.social < 15) s += .025;
  if (mine && S.debt + S.shark > 300) s += .008; if (mine && S.broken) s += .008;
  if (minor(S, p)) s = 0; // see worries()
  p.stress = clamp(p.stress + s * (has(p, 'anxious') && s > 0 ? 1.25 : 1)); if (n.hunger < 5) p.health = clamp(p.health - .015);
  // scheduled things outrank everything
  if (mine) {
    const b = S.blocks.find(b => !b.done && S.minute >= b.start);
    if (b && !(p.act?.block)) {
      if (S.at && !ACTIONS[b.act].away) { leaveVenue(S); p.act = null; p.where = 'home'; p.pos = { f: objs(S).door.f, x: objs(S).door.x }; }
      b.done = true; const mins = Math.max(20, b.end - S.minute);
      if (p.act) finish(S, p, true);
      if (b.act === 'date' && !P(S, b.arg)?.alive) return;
      const a = ACTIONS[b.act]; if (b.act === 'work' && is(S, 'strike')) fx(S, p, { energy: -15 }); if (p.money < price(S, b.act)) { log(S, `Couldn't afford it: ${a.name.toLowerCase()}.`, 'bad'); return; }
      startAct(S, p, b.act, { arg: b.arg, mins, end: b.act === 'work' ? b.end : null, by: 'plan', block: true }); if (b.act === 'work' && level(S) > 1) p.act.lit = 1;
      const q = b.act === 'date' && P(S, b.arg); if (q) { q.act = null; q.where = 'out'; q.busyWith = p.id; }
    }
  } else { const j = planFor(S, p); if (j && !['work', 'school'].includes(p.act?.id) && p.where === 'home') { finish(S, p, true); startAct(S, p, minor(S, p) ? 'school' : 'work', { end: j.end, by: 'plan', block: true }); } }
  if (p.busyWith) { if (!me(S).act || me(S).act.id !== 'date') { p.busyWith = null; if (lives(S, p)) { p.where = 'home'; p.pos = { f: objs(S).door.f, x: objs(S).door.x }; } else p.where = 'away'; } else return; }
  if (!p.act) { if (away) p.where = 'home'; if (mine && p.queue.length) { const q = p.queue.shift(); if (!reason(S, q.id, q.who)) startAct(S, p, q.id, q); else return; } else decide(S, p); }
  const a = p.act; if (!a) return; const d = a.soc ? SOCIALS[a.id] : ACTIONS[a.id];
  if (a.phase === 'go') {
    const to = place(S, p); if (!to) { p.act = null; return; }
    if (!walk(S, p, to)) return;
    a.phase = 'do'; a.t = 0;
    if (a.soc) { const q = P(S, a.who); p.face = q.pos.x < p.pos.x ? -1 : 1; if (q.act?.id === 'sleep' || q.act?.block) { p.act = null; return; } if (q.act?.by !== 'you') { finish(S, q, true); q.act = { id: 'listen', soc: false, who: p.id, by: 'auto', phase: 'do', t: 0, mins: a.mins + 2 }; q.face = -p.face; } return; }
    if (d.cost) { if (mine) { const c = price(S, a.id); if (p.money < c) { p.act = null; return; } p.money -= c; book(S, d.name); } else p.money = Math.max(0, p.money - d.cost); }
    if (d.away) { if (mine && S.at) leaveVenue(S); p.where = 'out'; }
    if (a.id === 'sleep' && mine) return S.minute >= 1200 ? endDay(S) : (p.act = null);
    return;
  }
  a.t++;
  if (!a.soc && d.fx) for (const [k, v] of Object.entries(d.fx)) { if (k === 'stress' && minor(S, p)) continue; const amt = v * (mine ? effect(S, a.id) : 1) / (a.block && a.id !== 'work' ? a.mins : d.mins); if (NEEDS.includes(k)) n[k] = clamp(n[k] + amt); else p[k] = clamp(p[k] + amt * (k === 'stress' && amt > 0 && has(p, 'anxious') ? 1.25 : 1)); }
  if (!a.soc && d.xp) for (const [k, v] of Object.entries(d.xp)) gain(S, p, k, v * (mine ? learning(S) * (level(S) > 1 ? .35 : 1) : 1) / d.mins);
  if (a.id === 'work') { n.energy = clamp(n.energy - .022); n.hunger = clamp(n.hunger + .04); n.social = clamp(n.social + .045); p.stress = clamp(p.stress + .012); }
  if (a.id === 'sleep' && !mine) return;
  if (a.end ? S.minute >= a.end : a.t >= a.mins) { if (a.id === 'work' && mine) shiftDone(S); finish(S, p); }
}
function shiftDone(S) {
  const p = me(S), j = p.job; if (!j) return; if (j.id === 'own') { const t = ownShift(S); pop(S, p.id, `${t < 0 ? '−' : '+'}$${Math.abs(t)}`); return; } const d = JOBS[j.id];
  let k = 1.5 + p.skills[d.uses] / 25; const why = [];
  if (p.act?.lit) { k -= 13; why.push('drunk'); }
  if (S.focus?.id === 'work') { k += is(S, 'bossaway') ? 0 : 7; fx(S, p, { stress: 8 }); }
  if (p.needs.energy < 14) { k -= 9; why.push('exhausted'); } if (p.stress > 75) { k -= 6; why.push('frazzled'); } if (p.habit > 50 || S.hung) { k -= p.habit > 50 ? 6 : 3 * S.hung; why.push('hungover'); } if (has(p, 'lazy')) k -= 2.5; const lost = bluffShift(S); if (lost) { k -= lost; why.push('out of your depth'); } if (j.crew) k += (mood(j) - 50) / 14; if (j.path === 'manage') fx(S, p, { stress: 4 }); if (is(S, 'visit')) k *= 2;
  j.perf = clamp(j.perf + k * (k > 0 ? (110 - j.perf) / 80 : 1)); j.days++; const w = Math.round(wage(j) * (is(S, 'double') ? 1.5 : 1)); if (is(S, 'double')) fx(S, p, { stress: 9, energy: -8 }); p.money += w; book(S, 'Work'); pop(S, p.id, `+$${w}`); gain(S, p, d.uses, 1);
  log(S, `Finished your shift: $${w}.${why.length ? ` You were ${why.join(' and ')}, and it showed.` : ''}`, why.length ? 'bad' : '');
  if (j.perf < 12) trigger(S, 'fired'); else if (j.perf < 28 && !j.warned) { j.warned = true; trigger(S, 'workWarning'); }
  else promoCheck(S);
}

// ---------- trouble ----------
// Things that hurt. They get rarer each time, and never come in a pile: a few days' peace after each one.
const HARSH = new Set(['crash', 'mugging', 'breakin', 'injury', 'flu', 'layoff', 'lump', 'mold']);
const HOME_ONLY = new Set(['breaks', 'mold', 'milk', 'party', 'roomieHatesYou', 'roomieShort', 'motelOut', 'babyNight', 'babyTalk', 'theyPropose', 'spouseMoney', 'exReturns', 'jealousYou', 'cheatedOn', 'dumped', 'neglect', 'intervention', 'hardQuestion', 'weekend', 'runaway', 'paternity', 'lump', 'flu']);
// These follow from what you did, so seeing them before doesn't let you off. Everything else gets much rarer each time.
const OWED = new Set(['police', 'overdose', 'blackout', 'intervention', 'dumped', 'neglect', 'cheatedOn', 'affairPush', 'suspicionBoils', 'runaway', 'custodyBack', 'motelOut', 'mold', 'theyPropose', 'babyTalk', 'reveal', 'babyNight', 'schoolCall', 'teenTrouble', 'bigExam']);
const SOBER = new Set(['tempted', 'exReturns', 'callEx', 'exMorning']); // nobody's night together starts with a drunk person
function rollTrouble(S) {
  const list = [], lean = { safe: .5, wild: 1.7 }[S.lean] || 1;
  const away = me(S).where !== 'home';
  for (const [id, e] of Object.entries(EVENTS)) {
    if ((away && (e.home || HOME_ONLY.has(id))) || (e.at && e.at !== S.at && !(e.at === 'any' && S.at))) continue;
    if (SOBER.has(id) && level(S)) continue;
    if (!e.w || (S.cd[id] && S.cd[id] > S.day) || (NOT_OWNER.has(id) && owner(S))) continue;
    const who = e.who ? e.who(S) : null; if (e.who && !who) continue;
    if (HARSH.has(id) && S.day - (S.lastHarsh ?? -9) < 4) continue;
    const n = S.seen?.[id] || 0, w = e.w(S, who) * (e.tempt ? lean : 1) / (HARSH.has(id) ? 1 + n * 1.1 : OWED.has(id) ? 1 + n * .45 : (1 + n) ** 2); if (w > 0) list.push([{ id, who: who?.id || null }, w]);
  }
  list.push([null, 2]); // sometimes nothing happens
  const c = weighted(S, list); if (c) { if (HARSH.has(c.id)) S.lastHarsh = S.day; trigger(S, c.id, c.who); }
}
export function pump(S) {
  while (!S.event && !S.outcome && !S.dead && S.pending.length) {
    const e = S.pending.shift(), def = EVENTS[e.id];
    if (e.who && !P(S, e.who)?.alive && !def.ghost) continue;
    if (SOBER.has(e.id) && level(S)) { S.sched.push({ d: S.day + 1, id: e.id, who: e.who, data: e.data }); continue; }
    if ((NOT_OWNER.has(e.id) && owner(S)) || (def.ok && !def.ok(S, P(S, e.who), e))) continue;
    S.cd[e.id] = S.day + (def.cd ?? 6); (S.seen ??= {})[e.id] = (S.seen[e.id] || 0) + 1; S.event = e; e.v = def.alts ? (S.seen[e.id] - 1 + (S.salt || 0)) % (def.alts.length + 1) : 0;
    noteWrong(S, e.id, P(S, e.who), e); def.enter?.(S, P(S, e.who), e);
  }
}
const shape = e => { const d = EVENTS[e.id]; return e.v && d.alts?.[e.v - 1] ? { ...d, ...d.alts[e.v - 1] } : d; }; // the version you got
export function viewEvent(S) {
  const e = S.event, d = shape(e), who = P(S, e.who), v = x => typeof x === 'function' ? x(S, who, e) : x;
  return { title: v(d.title), text: v(d.text), because: v(d.because) || null, who, forced: !!d.forced, mark: !!d.mark, choices: d.choices.map((c, i) => [c, i]).filter(([c]) => !c.if || c.if(S, who, e)).map(([c, i]) => ({ i, label: v(c.label), hint: v(c.hint) || '', off: c.off ? v(c.off) : null })) };
}
export function resolve(S, i) {
  const e = S.event, d = shape(e), who = P(S, e.who), c = d.choices[i];
  if (!c || (c.off && c.off(S, who, e)) || (c.if && !c.if(S, who, e))) return;
  S.event = null; const title = typeof d.title === 'function' ? d.title(S, who, e) : d.title; aftermath(S, title, () => c.run(S, who, e));
}
// Do a thing, then show what it did to you.
export function aftermath(S, title, run) {
  const p = me(S);
  const b = { money: p.money, debt: S.debt + S.shark, stress: p.stress, health: p.health, energy: p.needs.energy, perf: p.job?.perf, job: p.job?.id, aff: Object.fromEntries(folk(S).map(q => [q.id, rel(S, q, p).aff])) };
  book(S, 'Other');
  const text = run(); book(S, title); const out = [];
  const diff = (n, l, good, unit = '') => { n = Math.round(n); if (n) out.push({ t: `${l} ${n > 0 ? '+' : '−'}${unit}${Math.abs(n)}`, good: good ? n > 0 : n < 0 }); };
  diff(p.money - b.money, 'Cash', true, '$'); diff(S.debt + S.shark - b.debt, 'Debt', false, '$'); diff(p.stress - b.stress, 'Stress', false); diff(p.health - b.health, 'Health', true); diff(p.needs.energy - b.energy, 'Energy', true);
  if (p.job && b.job === p.job.id) diff(p.job.perf - b.perf, owner(S) ? 'Business' : 'Standing at work', true);
  for (const q of folk(S)) if (q.id in b.aff) diff(rel(S, q, p).aff - b.aff[q.id], q.name, true);
  log(S, `${title}: ${String(text).split(/(?<=[.!?])\s/)[0]}`, 'event');
  if (!S.dead) S.outcome = { title, text, deltas: out };
  if (p.health <= 0 && !S.dead) die(S, 'Your body gave out', 'You ran it into the ground, and the ground won.');
}
export function dismiss(S) { S.outcome = null; pump(S); if (!S.event && !S.dead && S.skip) doSkip(S); }

function doSkip(S) { // jail, hospital: days pass without you
  const { n, reason } = S.skip; S.skip = null; const p = me(S);
  for (let i = 0; i < n; i++) { for (const q of others(S)) { const r = rel(S, q, p); r.aff *= .97; } }
  if (p.job) { p.job.perf = clamp(p.job.perf - 14 * n); if (p.job.perf < 12) { if (owner(S)) trigger(S, 'bizBust'); else loseJob(S, 'Lost the job while away'); } }
  for (const k of kidsHome(S)) k.care = clamp(k.care - (spouse(S) ? 6 : 24) * n);
  p.needs = { hunger: 60, energy: 80, fun: 25, social: 30 }; p.habit = clamp(p.habit - 12 * n); getClean(S, n); S.drunk = S.peak = S.hung = 0; S.vice.calmDay = -9; log(S, `${n} days gone: ${reason}.`, 'bad');
  const from = S.day; S.day += n - 1; nightly(S); S.minute = DAY_START; S.phase = 'night'; report(S, from);
}

// ---------- one minute ----------
export function step(S) {
  if (S.phase !== 'day' || S.event || S.outcome || S.dead) return;
  S.minute++;
  const p = me(S);
  for (const [id, v] of Object.entries(S.visits)) {
    const q = P(S, id); if (!q?.alive) { delete S.visits[id]; continue; }
    if (q.where === 'away' && !q.busyWith && S.minute >= v.at && S.minute < v.until) { q.where = 'home'; q.pos = { f: objs(S).door.f, x: objs(S).door.x }; q.needs.social = 30; if (p.where === 'home') { log(S, `${q.name} came over.`); startAct(S, q, 'chat', { who: p.id }); } }
    if (S.minute >= v.until && !q.act?.soc) { q.where = 'away'; q.act = null; delete S.visits[id]; }
  }
  for (const q of Object.values(S.people)) { if (!q.alive || (q.where === 'away' && !q.busyWith)) continue; tick(S, q); if (S.phase !== 'day') return; }
  venueMinute(S); viceMinute(S);
  if (S.troubleAt.length && S.minute >= S.troubleAt[0]) { S.troubleAt.shift(); rollTrouble(S); }
  arcMinute(S);
  if (p.stress >= 98 && !(S.cd.snap > S.day)) { trigger(S, 'snap'); }
  if (p.health <= 0) return die(S, 'Your body gave out', 'You ran it into the ground, and the ground won.');
  if (S.minute >= DAY_LIMIT) { log(S, 'Passed out in your clothes at 1 am.', 'bad'); fx(S, p, { stress: 6 }); return endDay(S); }
  pump(S);
}

function endDay(S) {
  const p = me(S); if (p.act && p.act.id !== 'sleep') { finish(S, p, true); } if (S.at) leaveVenue(S); p.where = 'home'; p.queue = [];
  const hrs = Math.min(10, (DAY_START + 1440 - S.minute) / 60); S.slept = hrs;
  p.needs.energy = clamp(p.needs.energy + hrs * 10.4 * (p.stress > 70 ? .78 : 1) * (S.broken === 'heater' ? .85 : 1) * (S.drank && p.habit > 40 ? .85 : 1));
  p.needs.hunger = clamp(p.needs.hunger - 16);
  nightly(S); if (S.dead) return; sleepItOff(S, hrs); S.phase = 'night'; report(S);
}
// How hard you've lived. 1 = well. It decides how much time you get once you're old.
const wear = p => 1 + Math.max(0, 75 - p.health) / 35 + Math.max(0, p.stress - 45) / 45 + p.habit / 60 + Math.max(0, hb(p).wear - 15) / 70;
function nightly(S) {
  const p = me(S), n = p.needs, a = age(S, p);
  fx(S, p, { stress: (n.energy > 65 ? -13 : -3) }); for (const w of S.wants) if (!w.done) fx(S, p, { stress: 3 });
  p.health = clamp(p.health + (n.energy > 55 ? 2.4 : -1.2) + (n.hunger > 22 ? 1.6 : -2.5) - (p.stress > 80 ? 1.8 : 0) - p.habit / 28 + p.skills.fitness / 60 - (S.chain.lump ? 3.5 : 0) - Math.max(0, a - 50) * .07);
  if (!S.drank) { if (p.habit > 50) { fx(S, p, { stress: 9 }); log(S, 'You didn\'t drink today. Your hands noticed.'); } p.habit = clamp(p.habit - 1.6); }
  dryNight(S); bodyNight(S); if (S.suspicion > 0) S.suspicion = clamp(S.suspicion - 2); S.heat = clamp(S.heat - 2);
  if (S.affair && partner(S)) S.suspicion = clamp(S.suspicion + (has(partner(S), 'jealous') ? 11 : 6) * (p.spouse ? 1.6 : 1) * (S.vice.careful === S.affair ? .5 : 1)); grudgeNight(S);
  familyNight(S); partnerNight(S); careerNight(S); arcNight(S); goalNight(S); twistNight(S);
  if (S.lean) fx(S, p, { stress: S.lean === 'safe' ? 1.5 : -1.5 });
  if (S.chain.pills && S.day - (S.chain.pillsDay || 0) >= 5) { S.chain.pills--; S.chain.pillsDay = S.day; }
  if (S.home === 'loft') fx(S, p, { stress: -5, fun: 6 }); else if (S.home === 'house') fx(S, p, { stress: -2 });
  for (const q of others(S)) {
    const r = rel(S, q, p), m = rel(S, p, q); r.aff *= .988; m.aff *= .99;
    if (p.partner === q.id && S.day - (r.last || 0) > 3) { r.aff -= 4; }
    npcLife(S, q);
  }
  if (a >= 58 && chance(S, ((a - 56) ** 2) / 9000 * wear(p))) return die(S, 'Old age', wear(p) > 1.7 ? `You made it to ${a}. The doctor said you'd lived every one of them twice, and not in the good way.` : `You made it to ${a}, which is more than anyone at ${JOBS.dish.at} predicted.`);
  if (p.health <= 0) return die(S, 'Your body gave out', p.habit > 60 ? 'The drinking had been keeping a tab, and it came due.' : 'You kept meaning to take better care of yourself.');
}
// What weighs on a child, heaviest first. Their stress follows this, so looking after them really does fix it.
function soothe(S, k, n) { if (k.eased?.d !== S.day) k.eased = { d: S.day, n: 0 }; n = Math.min(n, 20 - k.eased.n); k.eased.n += n; k.stress = clamp(k.stress - n); } // at most 20 a day
export function worries(S, k) {
  const p = me(S), r = rel(S, k, p), here = k.livesWith === p.id, hurt = r.mem.find(m => m.w < 0 && !m.s), l = [];
  if (k.livesWith === 'care') l.push([30, 'They want to come home.']);
  if (here && k.care < 55) l.push([(55 - k.care) * .9, 'They need more of your time.']);
  if (hurt) l.push([Math.min(24, -hurt.w * 1.2), `They're still upset about ${hurt.t}.`]);
  if (r.aff < 10) l.push([Math.min(25, (10 - r.aff) * .5), 'Things aren\'t good between you two.']);
  if (here && S.home === 'motel') l.push([14, 'They hate living in the motel.']);
  if (here && p.habit > 50) l.push([16, 'They\'ve noticed your drinking.']);
  if (here && S.day - (k.sawDrunk ?? -9) < 4) l.push([14, 'They saw you drunk.']);
  if (here && smoker(p)) l.push([7, 'They hate that you smoke.']);
  if (here && p.stress > 75) l.push([12, 'They can tell how stressed you are.']);
  return l.sort((a, b) => b[0] - a[0]);
}
export function childStress(S, q) { const goal = clamp(24 + worries(S, q).reduce((n, w) => n + w[0], 0) + (has(q, 'anxious') ? 10 : 0)); q.stress = clamp(q.stress + (goal - q.stress) * .35 + int(S, -4, 4)); q.habit = 0; }
export function npcLife(S, q) { // everyone else's plans fall apart too
  const known = rel(S, me(S), q).known, tell = t => { if (known) (S.news ??= []).push(t); };
  q.stress = clamp(q.stress + int(S, -8, 8) + (q.job ? 0 : 3)); q.habit = clamp(q.habit + (q.stress > 70 ? 2 : -1)); q.health = clamp(q.health + 1 - q.habit / 45 - Math.max(0, age(S, q) - 55) * .1);
  for (const k of NEEDS) q.needs[k] = clamp(q.needs[k] + 45);
  if (q.job) { q.job.perf = clamp(q.job.perf + int(S, -7, 7) - (q.stress > 75 ? 4 : 0)); if (q.job.perf < 6) { tell(`${q.name} got fired from ${JOBS[q.job.id].at}.`); q.job = null; q.stress = clamp(q.stress + 25); } else if (q.job.perf > 95 && q.job.level < 3 && !q.job.path) { q.job.level++; q.job.perf = 55; tell(`${q.name} got promoted${has(me(S), 'jealous') ? '. You\'re thrilled. Obviously' : ''}.`); } }
  else if (!q.retired && !q.study && !(q.off > S.day) && chance(S, .2)) { q.job = { id: pick(S, ['dish', 'barista', 'warehouse', 'call', 'bartender']), perf: 50, level: 0, days: 0 }; tell(`${q.name} found work at ${JOBS[q.job.id].at}.`); }
  if (!q.partner && chance(S, .025)) { const c = others(S).filter(o => o.id !== q.id && !o.partner && wantsRomance(S, q, o) && wantsRomance(S, o, q) && !o.ex); if (c.length) { const o = pick(S, c); q.partner = o.id; o.partner = q.id; tell(`${q.name} and ${o.name} are together now.`); } }
  else if (q.partner && q.partner !== S.playerId && !q.spouse && chance(S, .03)) { const o = P(S, q.partner); q.partner = null; if (o) o.partner = null; tell(`${q.name} and ${o?.name} broke up.`); }
  if (q.health <= 0 || chance(S, Math.max(0, age(S, q) - 62) ** 2 / 14000)) killNpc(S, q, q.habit > 60 ? 'Everyone saw it coming and nobody said it.' : 'It was quick, at least.');
}
function report(S, from = S.day) { // from: the day it started, if you've been away since
  book(S, 'Other');
  const p = me(S), s = S.snap, rows = [];
  const add = (l, n, good, unit = '') => { n = Math.round(n); if (n) rows.push({ l, n, unit, good: good ? n > 0 : n < 0 }); };
  add('Cash', p.money - s.money, true, '$'); add('Debt', S.debt + S.shark - s.debt - s.shark, false, '$'); add('Health', p.health - s.health, true); add('Stress', p.stress - s.stress, false);
  if (p.job && s.perf != null && s.job === p.job.id) add(owner(S) ? 'Business' : 'Standing at work', p.job.perf - s.perf, true);
  for (const k of SKILLS) add(LABELS[k], p.skills[k] - s.skills[k], true);
  const feel = folk(S).filter(q => q.id in s.rels).map(q => ({ id: q.id, name: q.name, d: Math.round(rel(S, q, p).aff - s.rels[q.id]) })).filter(x => Math.abs(x.d) >= 3).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 4);
  S.report = { rows, feel, bills: S.ledger || [], log: S.log.filter(l => l.d >= from && l.k).slice(-7), news: S.news || [], slept: S.slept, mad: folk(S).filter(q => rel(S, q, p).known && rel(S, q, p).aff < -15).map(q => ({ name: q.name, why: rel(S, q, p).mem.find(m => m.w < 0 && !m.s)?.t || 'general reasons' })).slice(0, 3) };
  S.news = [];
}
const LABELS = { smarts: 'Smarts', charm: 'Charm', fitness: 'Fitness', handiness: 'Handiness' };
export function nextDay(S) { S.day++; beginDay(S); }

// ---------- the fairness rule: anything about to go wrong is visible first ----------
export function brewing(S) {
  const p = me(S), out = [], add = (t, d, hot = false) => out.push({ t, d, hot });
  const need = S.rent - p.money;
  if (rentIn(S) <= 2 && need > 0) add(`Rent in ${rentIn(S)} day${rentIn(S) === 1 ? '' : 's'}`, `You're $${need} short.`, true);
  if (S.strikes) add('One strike from eviction', 'Miss rent again and you\'re out.', true);
  if (S.shark) add('Payday loan', `$${S.shark} due ${S.sharkDay <= S.day + 1 ? 'tomorrow' : `in ${S.sharkDay - S.day} days`}. They know where you live.`, S.sharkDay <= S.day + 1);
  if (S.debt > 350) add('Credit card debt', `$${S.debt} and growing. Collectors call at $900.`, S.debt > 700);
  viceBrewing(S, add); bodyBrewing(S, add); careerBrewing(S, add); partnerBrewing(S, add); arcBrewing(S, add);
  if (p.job && !owner(S) && p.job.perf < 32) add('Your boss is watching you', 'Bad shifts come from low energy and high stress.', p.job.perf < 20);
  if (p.stress > 68) add('Close to snapping', 'At 100 stress, you stop being in charge.', p.stress > 85);
  if (p.habit > 32) add(p.habit > 60 ? 'Drinking too much' : 'Drinking more than you say', 'The door has a support group behind it.', p.habit > 60);
  if (p.health < 45) add('Your health is slipping', 'Food, sleep, or the clinic.', p.health < 25);
  if (age(S, p) >= 54 && wear(p) > 1.5) add('The years are adding up', 'From here on, health, stress, drinking and how you\'ve lived decide how long you\'ve got.', wear(p) > 2);
  if (S.chain.lump) add('That thing you\'re ignoring', 'It hasn\'t gone away. The clinic is $90.', true);
  const q = partner(S); if (q) { if (S.suspicion > 28) add(`${q.name} suspects something`, 'Questions are being asked.', S.suspicion > 60); if (S.day - (rel(S, q, p).last || 0) > 2) add(`${q.name} feels ignored`, 'Spend time together.'); if (rel(S, q, p).aff < 5) add(`${q.name} is pulling away`, 'This is how it ends.', true); }
  if (S.heat > 15) add('The police are curious', 'About something you did.', S.heat > 45);
  if (p.preg) add('You\'re pregnant', `Due in ${Math.max(1, p.preg.due - S.day)} days. Babies cost about $18 a day.`);
  for (const x of others(S)) if (x.preg?.by === p.id && x.preg.told) add(`${x.name} is pregnant`, `Due in ${Math.max(1, x.preg.due - S.day)} days.`);
  if (S.engaged) add('A wedding is coming', `In ${Math.max(1, S.weddingDay - S.day)} days. It won't be free.`);
  for (const k of kidsHome(S)) if (k.care < 32) add(`${k.name} needs you`, k.care < 14 ? 'Somebody will report this.' : 'Play, talk, or just be around.', k.care < 14);
  for (const k of folk(S)) if (minor(S, k) && k.parents.includes(p.id) && k.livesWith !== p.id && S.day - (rel(S, k, p).last || 0) > 4) add(`${k.name} hasn't seen you lately`, 'Spend a day together, or lose them.');
  if (S.chain.pills > 1) add('Living on pills', S.chain.pills > 2 ? 'Your heart has started skipping. One more could be the one.' : 'Stay off them a few days and it settles.', S.chain.pills > 2);
  if (S.chain.books) add('The numbers at work', `You took $${S.chain.books}. Keep that much in cash, in case somebody checks.`, true);
  if (p.job?.fake) add('Your made-up résumé', 'Somebody could still check.');
  if (S.chain.drawer) add('An envelope in the drawer', 'It\'s getting bigger in there.');
  if (S.chain.alarm) add('No smoke alarm', 'It\'s in a drawer. That\'s not where it works.');
  if (S.chain.app && q) add('A profile you haven\'t mentioned', `${q.name} uses that phone too.`);
  if (S.sched.some(e => e.id === 'pillsCrash')) add('A crash is coming', 'You borrowed that energy from later this week.');
  if (S.sched.some(e => e.id === 'skipFound')) add('You walked out of a shift', 'Somebody may have seen you.');
  if (S.broken) add(`Broken ${S.broken}`, 'It gets worse if you leave it.');
  if (p.needs.energy < 22) add('Exhausted', 'This is when accidents happen.');
  return out;
}

// Whoever was already drawn to this person stays that way.
export function setGender(S, p, pro) { p.pro = pro; for (const q of Object.values(S.people)) if (q.id !== p.id && (S.rels[q.id]?.[p.id]?.attr > 0 || q.partner === p.id) && !q.into.includes(pro)) q.into.push(pro); }
// Lives saved before the family update don't have these fields.
export function upgrade(S) {
  for (const p of Object.values(S.people)) { // everyone is male or female; older saves also had people who were neither
    if (p.pro === 'they' && p.id === S.playerId && !['carry', 'sire'].includes(p.body)) { p.body = null; continue; } // the game asks
    if (p.pro === 'they') setGender(S, p, p.body === 'carry' ? 'she' : p.body === 'sire' ? 'he' : [...p.id].reduce((n, c) => n + c.charCodeAt(0), 0) % 2 ? 'he' : 'she');
    p.body ??= p.pro === 'he' ? 'sire' : 'carry';
  }
  for (const k of Object.values(S.people)) if (minor(S, k)) { k.habit = 0; if (k.needs.energy < 12) k.needs.energy = 80; } // older saves: children never got their sleep back
  for (const k of Object.values(S.people)) if (k.born != null && k.school == null) k.school = clamp((Math.min(18, age(S, k)) - 5) * 2.4); S.ledger ??= []; S.mark ??= worth(S);
  for (const p of Object.values(S.people)) if (p.spouse && S.people[p.spouse]) noteStep(S, p, S.people[p.spouse]);
  S.goal ??= null; S.goalsDone ??= []; S.loveDays ??= 0; S.at ??= null; S.regulars ??= {}; S.gen ??= 1; S.line ??= []; S.from ??= 18; S.neglect ??= 0; S.engaged ??= null; S.weddingDay ??= 0;
  S.drunk ??= 0; S.peak ??= 0; S.hung ??= 0; S.vice = { ...freshVice(), ...S.vice };
  S.arcs ??= {}; S.arcsDone ??= []; S.arcAt ??= S.day; S.guest ??= null; S.seen ??= {}; S.twist ??= null; S.pastTwists ??= []; S.lean ??= null; S.chapter ??= decade(S); S.salt ??= Math.abs(S.rng | 0) % 60; return S;
}
