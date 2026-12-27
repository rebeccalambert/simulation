// Marriage, pregnancy, children, custody, and carrying on after a death.
import { EDU_CREDITS, ACTIONS, HOMES, JOBS, LOOKS, NAMES, SKILLS, TRAITS } from './data.js';
import { me, P, rel, has, age, chance, int, pick, clamp, fx, log, story, remember, trigger, charge, partner, roommate, others, objs, makeNpc, makePerson, moveIn, wage, beginDay, npcLife, childStress, book, wantsRomance, hiddenTrait, pump } from './sim.js';
import { share, guest, sendGuest, forgetPlans } from './partner.js';
import { settleBiz } from './career.js';
import { leaveArcs, freshArcs } from './storylines.js';
import { freshVice } from './vices.js';

export const ADULT = 18;
export const folk = S => Object.values(S.people).filter(p => p.alive && p.id !== S.playerId);
export const minor = (S, p) => p.born != null && age(S, p) < ADULT;
export const baby = (S, p) => p.born != null && age(S, p) < 3;
export const spouse = (S, p = me(S)) => { const q = p.spouse && P(S, p.spouse); return q && q.alive ? q : null; };
export const childrenOf = (S, p = me(S)) => Object.values(S.people).filter(k => k.alive && k.parents?.includes(p.id));
export const kids = S => childrenOf(S).filter(k => minor(S, k));                    // yours, under 18, wherever they live
export const kidsHome = S => Object.values(S.people).filter(k => k.alive && minor(S, k) && k.livesWith === S.playerId);
export const lives = (S, p) => p.id === S.playerId || p.id === S.roommateId || (!!S.guest && p.id === S.guest) || (me(S).spouse === p.id) || (minor(S, p) && p.livesWith === S.playerId);
export const otherParent = (S, k, p = me(S)) => { const id = (k.parents || []).find(x => x !== p.id); const q = id && P(S, id); return q && q.alive ? q : null; };
export const isKin = (a, b) => !!(a.parents?.includes(b.id) || b.parents?.includes(a.id) || (a.parents && b.parents && a.parents.some(x => b.parents.includes(x))) || inLaw(a, b) || inLaw(b, a) || a.law?.includes(b.id) || b.law?.includes(a.id) || relation(a, b) || relation(b, a));
// kin: a brother or sister who turned up later, real or not. It covers their nephews and nieces too.
const relation = (a, b) => !!(a.kin?.includes(b.id) || a.kin?.some(x => b.parents?.includes(x)));
// Step-family counts as family, for good, even after a divorce or a death.
const inLaw = (a, b) => !!(a.step?.includes(b.id) || a.step?.some(x => b.parents?.includes(x)));
export function noteStep(S, a, b) { for (const [x, y] of [[a, b], [b, a]]) for (const k of childrenOf(S, x)) if (!k.parents.includes(y.id) && !k.step?.includes(y.id)) (k.step ??= []).push(y.id); for (const [x, y] of [[a, b], [b, a]]) for (const id of x.kin || []) { const k = P(S, id); if (k && k !== y && !k.law?.includes(y.id)) (k.law ??= []).push(y.id); } }
const word = (p, she, he, they) => ({ she, he }[p.pro] || they);
export const childWord = k => word(k, 'daughter', 'son', 'child');
export function kinship(S, q) {
  const p = me(S);
  if (p.spouse === q.id) return 'Your ' + word(q, 'wife', 'husband', 'spouse');
  if (q.parents?.includes(p.id)) return 'Your ' + childWord(q);
  if (q.sib) { // turned up later: what we call them depends on what they turned out to be
    const own = p.kin?.includes(q.id), w = own ? word(q, 'sister', 'brother', 'sibling') : p.parents?.some(x => q.kin?.includes(x)) ? word(q, 'aunt', 'uncle', 'relative') : q.law?.includes(p.id) ? word(q, 'sister-in-law', 'brother-in-law', 'in-law') : null;
    if (w) return q.sib === 'no' ? null : q.sib === 'real' ? 'Your ' + w : q.sib === 'chosen' ? `Your ${w}, near enough` : `Says ${word(q, 'she', 'he', 'they')}'s your ${w}`;
  }
  if (p.parents?.includes(q.id)) return 'Your ' + word(q, 'mother', 'father', 'parent');
  if (q.step?.includes(p.id)) return 'Your step' + childWord(q); if (p.step?.includes(q.id)) return 'Your step' + word(q, 'mother', 'father', 'parent');
  if (inLaw(p, q) || inLaw(q, p)) return 'Your step' + word(q, 'sister', 'brother', 'sibling');
  if (q.law?.includes(p.id) || p.law?.includes(q.id)) return 'Your ' + (q.law?.includes(p.id) ? 'mother-in-law' : word(q, 'daughter-in-law', 'son-in-law', 'in-law'));
  if (p.parents?.some(x => P(S, x)?.parents?.includes(q.id))) return 'Your ' + word(q, 'grandmother', 'grandfather', 'grandparent');
  if (isKin(p, q)) return 'Your ' + word(q, 'sister', 'brother', 'sibling');
  return null;
}
export const randomBody = (S, pro) => chance(S, .07) ? 'neither' : pro === 'she' ? 'carry' : pro === 'he' ? 'sire' : pick(S, ['carry', 'sire']);

// ---------- the household ----------
export function setRent(S) { S.rent = HOMES[S.home].rent + (S.home === 'apartment' && !roommate(S) && (spouse(S) || kidsHome(S).length) ? 60 : 0); }
export function cribSpot(S) { const O = objs(S); return O.bed2 ? { f: O.bed2.f, x: HOMES[S.home].crib[kidsHome(S).some(k => !baby(S, k)) ? 1 : 0] } : { f: O.weights.f, x: O.weights.x }; }
export function kidBed(S, k) { const O = objs(S), i = kidsHome(S).filter(x => !baby(S, x)).indexOf(k); return i < 2 && O.bed2 ? { f: O.bed2.f, x: O.bed2.x, bunk: i === 1 } : { f: O.sofa.f, x: O.sofa.x }; }
export function settle(S, q) { // put someone who lives here inside the home
  const O = objs(S); q.where = 'home'; q.act = null; q.queue = []; q.busyWith = null;
  if (baby(S, q)) q.pos = cribSpot(S); else if (minor(S, q)) { const b = kidBed(S, q); q.pos = { f: b.f, x: b.x }; } else if (q.id === S.guest) q.pos = { f: O.sofa.f, x: O.sofa.x }; else if (q.id === S.roommateId && O.bed2) q.pos = { f: O.bed2.f, x: O.bed2.x }; else q.pos = { f: O.bed.f, x: O.bed.x + 30 };
}
export function sendAway(q) { q.where = 'away'; q.act = null; q.queue = []; q.busyWith = null; }
function roommateOut(S) { const r = roommate(S); if (!r) return null; S.roommateId = null; r.role = 'Used to live with you'; if (r.id !== me(S).spouse) sendAway(r); return r; }
export function fillRoom(S) { if (S.home === 'apartment' && !roommate(S) && !spouse(S) && !kidsHome(S).length && !S.pending.some(e => e.id === 'newRoommate')) trigger(S, 'newRoommate'); setRent(S); }
export function bringHome(S, k) { k.livesWith = S.playerId; const r = roommateOut(S); settle(S, k); setRent(S); return r; }

export function marry(S, q) {
  const p = me(S), r = roommate(S); p.spouse = q.id; q.spouse = p.id; p.partner = q.id; q.partner = p.id; S.engaged = null; noteStep(S, p, q);
  if (r) roommateOut(S);
  for (const k of [...childrenOf(S, p), ...childrenOf(S, q)]) if (minor(S, k) && (k.livesWith === q.id || k.livesWith === p.id)) { k.livesWith = p.id; settle(S, k); }
  delete S.visits[q.id]; settle(S, q); setRent(S);
  const savings = q.job ? int(S, 40, 380) : int(S, 0, 60), debt = chance(S, .4) ? int(S, 90, 520) : 0; p.money += savings; S.debt += debt;
  story(S, `Married ${q.name}`); return { savings, debt, left: r && r.id !== q.id ? r : null };
}
export function divorce(S, q) { // called by split()
  const p = me(S); p.spouse = q.spouse = null; if (guest(S) && !guest(S).sib) sendGuest(S); const half = Math.ceil(p.money / 2); p.money -= half; S.debt = Math.round(S.debt / 2); sendAway(q);
  const shared = kidsHome(S).filter(k => k.parents.includes(q.id) && k.parents.includes(p.id));
  story(S, `Divorced ${q.name}`); if (shared.length) trigger(S, 'custody', q.id); else fillRoom(S);
}
export function lost(S, q) { // someone in the family died: who takes the children, who fills the room
  const p = me(S), was = p.spouse === q.id, left = q.spouse && P(S, q.spouse); q.spouse = null; if (was) { p.spouse = null; p.money += 200; book(S, `What ${q.name} left you`); }
  if (S.engaged === q.id) S.engaged = null; q.preg = null; if (S.guest === q.id) S.guest = null; else if (was && !guest(S)?.sib) sendGuest(S);
  for (const k of childrenOf(S, q)) if (minor(S, k) && k.livesWith === q.id) { if (k.parents.includes(p.id)) { bringHome(S, k); trigger(S, 'kidArrives', k.id, { why: q.name }); } else k.livesWith = left?.alive && left !== p ? left.id : 'care'; }
  if (was) fillRoom(S);
}

// ---------- pregnancy ----------
export function couldConceive(S, a, b) {
  if (minor(S, a) || minor(S, b) || isKin(a, b)) return null;
  const c = a.body === 'carry' && b.body === 'sire' ? a : b.body === 'carry' && a.body === 'sire' ? b : null;
  return c && !c.preg && age(S, c) < 46 ? c : null;
}
export function maybeConceive(S, q, odds) {
  if (S.drunk >= 18) return false; // not like that
  const p = me(S), c = couldConceive(S, p, q); if (!c || !chance(S, odds * (age(S, c) > 37 ? .5 : 1) / (1 + (odds > .4 ? 0 : kids(S).length * 1.4)))) return false;
  const d = c === p ? q : p; c.preg = { by: d.id, due: S.day + 4 };
  // if you've been with two people lately, you can't be sure
  if (c === p && S.affair && p.partner) c.preg.unsure = [p.partner, S.affair];
  S.sched.push({ d: S.day + 1, id: c === p ? 'pregYou' : 'pregThem', who: c === p ? d.id : c.id, data: null }); return true;
}
export function childNames(S, pro) { const used = Object.values(S.people).map(p => p.name), pool = NAMES[pro].filter(n => !used.includes(n)), out = []; while (out.length < 3 && pool.length) out.push(pool.splice(int(S, 0, pool.length - 1), 1)[0]); while (out.length < 3) out.push(['Junior', 'Max', 'Billie'][out.length]); return out; }
export function makeChild(S, { a, b = null, pro, name, years = 0, livesWith, real = null }) {
  const src = [a, b].filter(Boolean), from = f => f(pick(S, src)), looks = b && !real ? src : [a, real || b].filter(Boolean);
  const traits = []; const pool = src.flatMap(x => x.traits);
  for (let g = 0; traits.length < 2 && g < 60; g++) { const t = chance(S, .75) && g < 30 ? pick(S, pool) : pick(S, Object.keys(TRAITS)); if (!traits.includes(t) && !traits.some(x => TRAITS[x].opposite === t)) traits.push(t); }
  const k = makePerson(S, { name, pro, last: a.last, role: 'Family', born: S.day - years * 2, age0: years - Math.floor((S.day - 1) / 2), look: { skin: pick(S, looks).look.skin, hair: pick(S, looks).look.hair, style: pro === 'he' ? pick(S, ['short', 'curly', 'buzz']) : pick(S, ['bob', 'long', 'bun', 'curly']), shirt: pick(S, LOOKS.shirt) }, traits, parents: [a.id, b?.id].filter(Boolean), livesWith, real: real?.id || null, body: randomBody(S, pro), into: pick(S, [['she', 'he', 'they'], ['she', 'they'], ['he', 'they']]), stress: 10, care: 65, raise: 55, money: 0 });
  for (const s of SKILLS) k.skills[s] = 2 + years * .6;
  for (const q of src) { rel(S, k, q).aff = 30; rel(S, k, q).trust = 60; rel(S, q, k).aff = 45; rel(S, k, q).known = rel(S, q, k).known = true; rel(S, k, q).last = S.day; }
  if (!src.some(q => q.id === S.playerId)) rel(S, me(S), k).known = true;
  k.where = 'away'; return k;
}

// ---------- raising them ----------
export const kidCost = (S, k) => baby(S, k) ? 18 : age(S, k) < 13 ? 13 : 17;
export function tend(S, k, by, care, aff) { k.care = clamp(k.care + care); const r = rel(S, k, by); r.aff = clamp(r.aff + aff, -100, 100); r.trust = clamp(r.trust + aff / 2); r.last = S.day; r.known = true; rel(S, by, k).aff = clamp(rel(S, by, k).aff + 1, -100, 100); }
// Schoolwork, 0 to 100. Every school day adds some; homework, home life and educated parents add more.
export function learn(S, k, parentEdu, settled) { k.school = clamp((k.school || 0) + (settled ? .9 : .3) + parentEdu * .25 + (has(k, 'ambitious') ? .4 : 0) - (has(k, 'lazy') ? .3 : 0)); }
export const schooling = k => ((k.school || 0) >= 60 ? 2 : (k.school || 0) >= 38 ? 1 : 0); // what they leave school with
export function familyNight(S) {
  const p = me(S), w = spouse(S), home = kidsHome(S);
  if (w?.job) { const c = Math.round(wage(w.job) * share(w)); p.money += c; book(S, `From ${w.name}`); log(S, `${w.name} put $${c} toward the house.`); }
  let bill = 0;
  for (const k of folk(S).filter(k => minor(S, k))) {
    const a = age(S, k), mine = k.parents.includes(p.id), r = rel(S, k, p); if (a >= 5) for (const s of SKILLS) k.skills[s] = clamp(k.skills[s] + .18);
    if (k.livesWith === p.id) {
      bill += kidCost(S, k); k.care = clamp(k.care - (a < 3 ? 25 : a < 13 ? 20 : 14) - (S.home === 'motel' ? 5 : S.home === 'house' ? -3 : 0) - (p.habit > 50 ? 7 : 0) + (w ? 9 + (w.part ? 6 : 0) : 0) + (guest(S) ? 6 : 0));
      r.aff = clamp(r.aff + clamp((k.care - 40) / 14, -3, 2), -100, 100);
      if (k.care < 12) { S.neglect = (S.neglect || 0) + 1; remember(S, k, p, 'you not being there', -4, -3); }
    } else { k.care += (55 - k.care) * .1; if (mine) { if (k.livesWith !== 'care') bill += 16; if (S.day - (r.last || 0) > 4) r.aff = clamp(r.aff - 1.6, -100, 100); } }
    if (a >= 5) learn(S, k, p.edu, k.care >= 35);
    if (a >= 3) childStress(S, k);
    k.needs.energy = clamp(k.needs.energy + 80); for (const n of ['hunger', 'fun', 'social']) k.needs[n] = clamp(k.needs[n] + 45); // a night's sleep, and breakfast
    k.raise += ((k.care + (r.aff + 100) / 2) / 2 - k.raise) * .06;
  }
  if (bill) { charge(S, bill); book(S, 'Raising children'); log(S, `Raising children cost $${bill} today.`); }
  const babies = home.filter(k => baby(S, k)).length; if (babies) p.needs.energy = clamp(p.needs.energy - (w ? 7 : 13)); if (home.length > 2 && !['house', 'loft'].includes(S.home)) fx(S, p, { stress: 5 });
  if (!home.some(k => k.care < 12)) S.neglect = Math.max(0, (S.neglect || 0) - 1); if (S.neglect >= 3) { S.neglect = 0; trigger(S, 'cps', home.sort((a, b) => a.care - b.care)[0].id); }
  if (w) maybeConceive(S, w, .06);
}
export function familyMorning(S) { // births and birthdays, checked at the start of each day
  const p = me(S);
  for (const q of Object.values(S.people)) if (q.alive && q.preg && S.day >= q.preg.due) trigger(S, 'birth', q.id === p.id ? null : q.id, { mum: q.id });
  for (const k of folk(S)) if (k.born != null && !k.grown && age(S, k) >= ADULT) { const home = k.livesWith === p.id; grow(S, k); if (k.parents.includes(p.id)) trigger(S, 'grownUp', k.id, { home }); }
  if (S.engaged && S.day >= S.weddingDay && partner(S)?.id === S.engaged) { S.weddingDay = S.day + 3; trigger(S, 'wedding', S.engaged); }
}
export const childhoodTrait = (S, k) => { const free = o => o.filter(t => !k.traits.includes(t) && !k.traits.some(x => TRAITS[x].opposite === t)); const c = free(k.raise >= 60 ? ['loyal', 'ambitious', 'romantic'] : k.raise < 42 ? ['hothead', 'jealous', 'anxious', 'reckless'] : Object.keys(TRAITS)); return c.length ? pick(S, c) : hiddenTrait(S, k.traits); };
export function grow(S, k) {
  k.edu = Math.max(k.edu || 0, schooling(k)); k.credits = k.edu ? EDU_CREDITS[k.edu - 1] : 0; k.skills.smarts = Math.max(k.skills.smarts, Math.round((k.school || 0) * .6));
  k.grown = true; k.hidden = childhoodTrait(S, k); k.livesWith = null; k.role = 'Family'; k.job = { id: k.edu && k.skills.smarts >= 26 ? 'office' : pick(S, ['dish', 'barista', 'warehouse', 'call']), perf: 50, level: 0, days: 0 }; k.stress = k.raise < 42 ? 50 : 20; k.habit = k.raise < 35 ? 20 : 0; k.money = 100; if (k.id !== S.playerId) sendAway(k);
}

// ---------- carrying on ----------
export function heirs(S) { const p = me(S), w = p.spouse && P(S, p.spouse); return [...(w?.alive ? [w] : []), ...childrenOf(S, p)]; }
function company(S, h, isSpouse) { // people your own age, and chemistry with everyone it applies to
  if (!isSpouse) { const c = makeNpc(S, 'Works with you'), f = makeNpc(S, 'Old friend from school'); for (const [q, x] of [[c, 6], [f, 32]]) for (const [u, v] of [[h, q], [q, h]]) { rel(S, u, v).aff = x; rel(S, u, v).known = true; rel(S, u, v).trust = 45; } }
  for (const q of others(S)) for (const [u, v] of [[h, q], [q, h]]) { const r = rel(S, u, v); if (!r.attr && wantsRomance(S, u, v) && v.into.length) r.attr = int(S, 5, 60); }
}
// Follow a grown child while the parent lives on. One way only: the parent becomes someone you know.
export function switchReason(S, id) {
  const p = me(S), h = P(S, id); if (!h?.alive || !h.parents?.includes(p.id) || minor(S, h) || !h.grown) return 'Not possible';
  return S.dead || S.event || S.outcome || S.skip || !['morning', 'day'].includes(S.phase) ? 'Not right now' : Object.values(S.people).some(q => q.alive && q.preg) ? 'Wait until the baby is born' : S.adopting ? 'You\'re waiting to hear about the adoption' : S.engaged ? 'You have a wedding to get to first' : null;
}
export function switchTo(S, id) {
  if (switchReason(S, id)) return false; const old = me(S), h = P(S, id), w = spouse(S);
  const known = folk(S).filter(q => q !== h && rel(S, old, q).known), goal0 = S.goal && S.goal.id !== 'none' ? { id: S.goal.id, done: !!S.goal.done, name: old.name, raise: h.raise } : null;
  const mate = roommate(S); if (mate) mate.role = `Used to live with ${old.name}`;
  for (const q of folk(S)) if (q.where !== 'away') sendAway(q);
  sendAway(old); const loose = leaveArcs(S, old, false); settleBiz(S, old, false); if (w) forgetPlans(w); S.guest = null; old.role = 'Family'; old.livesWith = null; old.money = Math.max(0, old.money - S.debt - S.shark); // what they owe stays with them
  if (w) { old.spouse = old.partner = w.id; w.spouse = w.partner = old.id; }
  S.playerId = h.id; S.pending = []; S.sched = []; S.news = []; S.roommateId = null; S.visits = {}; S.affair = null; S.debt = S.shark = 0;
  for (const q of [...known, old]) {
    const r = rel(S, q, h), o = rel(S, q, old), m = rel(S, h, q); r.known = m.known = true;
    if (q !== old && !isKin(q, h)) { r.aff = clamp(r.aff + (o.aff < -15 ? o.aff * .25 : o.aff * .3), -100, 100); if (!q.parents) q.role = `Knows ${old.name}`; }
  }
  const love = h.partner && P(S, h.partner); if (love) for (const [u, v] of [[h, love], [love, h]]) { const r = rel(S, u, v); r.known = true; r.aff = Math.max(r.aff, 40); r.trust = Math.max(r.trust, 50); r.attr = Math.max(r.attr, 45); r.last = S.day; }
  h.money = Math.max(60, h.money); wake(S, h); S.home = 'apartment'; Object.assign(S, clean(S), { motherAlive: false }); S.legacy = goal0; S.line = [...(S.line || []), { name: old.name }];
  company(S, h, false); moveIn(S, makeNpc(S, 'Roommate'));
  S.from = age(S, h); story(S, `Left ${old.name}'s place, and started your own life`); for (const t of loose) story(S, t); S.day++; setRent(S); beginDay(S, true);
  S.pending.unshift({ id: 'ownLife', who: old.id, data: { raise: Math.round(h.raise ?? 55), trait: h.hidden, edu: h.edu, money: h.money, love: love?.name || null } }); pump(S); return true;
}
const clean = S => ({ ...freshArcs(S), drunk: 0, peak: 0, hung: 0, vice: freshVice(), suspicion: 0, heat: 0, strikes: 0, record: false, chain: {}, broken: null, neglect: 0, engaged: null, drank: false, buried: false, story: [], log: [], rentDay: S.day + 5, gen: (S.gen || 1) + 1, focus: null, goal: null, goalsDone: [], loveDays: 0, promos: 0, at: null, regulars: {}, adopting: false, chapter: null, lean: null, twist: null, pastTwists: [], seen: Object.fromEntries(Object.entries(S.seen || {}).map(([k, n]) => [k, n >> 1])) });
function wake(S, h) {
  h.alive = true; h.where = 'home'; h.act = null; h.queue = []; h.livesWith = null; h.needs = { hunger: 75, energy: 90, fun: 45, social: 50 }; h.health = Math.max(60, h.health); h.stress = 40; h.revealed = h.born != null; if (!h.hidden) h.hidden = hiddenTrait(S, h.traits); if (!h.job) h.job = { id: 'dish', perf: 50, level: 0, days: 0 };
  h.credits ??= 0; h.edu ??= 0; forgetPlans(h); h.retired = false;
}
export function continueAs(S, id) {
  const old = me(S), h = P(S, id); if (!S.dead || !heirs(S).includes(h)) return false;
  const isSpouse = old.spouse === h.id, w = old.spouse && P(S, old.spouse), wAlive = w?.alive && w !== h, young = minor(S, h), a0 = age(S, h);
  const known = Object.values(S.people).filter(q => q.alive && q !== h && rel(S, old, q).known), carer = young ? (otherParent(S, h, old) || null) : null, was = h.livesWith;
  const goal0 = S.goal && S.goal.id !== 'none' ? { id: S.goal.id, done: !!S.goal.done, name: old.name, raise: 55 } : null; const biz = old.job?.id === 'own' ? old.job.name : null, sold = settleBiz(S, old, true), loose = leaveArcs(S, old, true); if (!isSpouse || guest(S)?.sib) S.guest = null;
  S.playerId = h.id; old.spouse = old.partner = null; if (h.partner === old.id) h.partner = null; if (w) { w.spouse = null; if (w.partner === old.id) w.partner = null; }
  for (const q of Object.values(S.people)) if (q.partner === old.id) q.partner = null;
  // the clock runs on until a child is old enough
  let skipped = 0; S.pending = []; S.sched = []; S.event = S.outcome = null; S.dead = null; S.skip = null; S.news = []; S.roommateId = null; S.visits = {}; S.affair = null;
  if (young) { const target = (ADULT - h.age0) * 2 + 1; const good = carer ? clamp(45 + rel(S, h, carer).aff / 4 - carer.habit / 4 + int(S, -12, 12)) : int(S, 22, 58); while (S.day < target) { S.day++; skipped++; h.raise += (good - h.raise) * .05; if (age(S, h) >= 5) { learn(S, h, Math.max(old.edu || 0, carer?.edu || 0), good >= 42); if (good >= 55 && chance(S, .2)) h.school = clamp(h.school + 4); } for (const q of others(S)) npcLife(S, q); for (const s of SKILLS) h.skills[s] = clamp(h.skills[s] + .25); } }
  if (h.born != null && !h.grown) grow(S, h);
  // what gets left to you
  const share = wAlive ? .35 : 1, estate = Math.round(old.money * share * (skipped > 6 ? .6 : 1)); const debt = Math.min(isSpouse ? 1e9 : 650, Math.round(S.debt * (wAlive ? .5 : 1))); S.debt = debt; S.shark = Math.round(S.shark * (isSpouse ? 1 : .6)); S.sharkDay = S.day + 5;
  h.money = Math.max(isSpouse ? 40 : 60, estate + (h.born != null && !young ? h.money : 0));
  const parentWord = isSpouse ? old.name : word(old, 'your mother', 'your father', 'your parent'); let foes = 0;
  for (const q of known) {
    if (!q.alive) continue; const r = rel(S, q, h), o = rel(S, q, old), m = rel(S, h, q); r.known = m.known = true;
    if (!isKin(q, h)) { if (o.aff < -15) { foes++; remember(S, q, h, `what ${old.name} did`, Math.round(o.aff * .45), -8); } else r.aff = clamp(r.aff + o.aff * .3, -100, 100); if (!q.parents) q.role = `Knew ${old.name}`; }
  }
  wake(S, h);
  // the household you wake up in
  for (const k of Object.values(S.people)) { if (!k.alive || !minor(S, k)) continue; if (k.livesWith === old.id) k.livesWith = isSpouse || (!wAlive && isKin(k, h) && !skipped) ? h.id : wAlive ? w.id : 'care'; }
  if (!isSpouse) S.home = S.home === 'motel' && !skipped ? 'motel' : 'apartment';
  Object.assign(S, clean(S), { motherAlive: isSpouse && chance(S, .5) }); S.legacy = goal0;
  S.line = [...(S.line || []), { name: old.name }];
  company(S, h, isSpouse);
  if (S.home === 'apartment' && !kidsHome(S).length && !isSpouse) moveIn(S, makeNpc(S, 'Roommate'));
  S.from = age(S, h); story(S, `${old.name} died. ${isSpouse ? 'You carried on' : 'It was your turn'}`); if (biz) story(S, `${old.name}'s business, ${biz}, ${sold ? `was sold for $${sold}` : 'was closed'}`);
  for (const t of loose) story(S, t);
  if (S.legacy && h.born != null) S.legacy.raise = h.raise; S.day++; setRent(S); beginDay(S, true);
  if (!spouse(S) && isSpouse) fillRoom(S);
  S.pending.unshift({ id: 'inherit', who: null, data: { old: old.name, parentWord, isSpouse, years: skipped ? age(S, h) - a0 : 0, carer: carer?.name || null, care: was === 'care', raise: Math.round(h.raise ?? 55), trait: h.born != null ? h.hidden : null, edu: h.born != null ? h.edu : 0, money: h.money, debt: S.debt + S.shark, foes } });
  pump(S); return true;
}
