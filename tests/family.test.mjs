import test from 'node:test'; import assert from 'node:assert/strict';
import * as G from '../js/sim.js'; import * as F from '../js/family.js'; import { FAMILY_EVENTS } from '../js/family-events.js'; import { SOCIALS } from '../js/data.js'; import { play } from './bot.mjs';
const BAD = /undefined|NaN|\[object|null/;
function fresh(seed = 5, body = 'carry') { const S = G.newGame({ name: 'T', look: { skin: '#e8b48c', hair: '#2a1d1a', style: 'bob', shirt: '#2f6fd6' }, traits: ['hothead', 'romantic'], body, seed }); S.day = 20; S.rentDay = 23; S.event = null; S.pending = []; return S; }
// married (or not), with children of the given ages
function family(seed, ages = [6], { married = true, withMe = true, body = 'carry' } = {}) {
  const S = fresh(seed, body), p = G.me(S), q = G.others(S)[1]; q.body = body === 'carry' ? 'sire' : 'carry'; q.job = { id: 'office', perf: 50, level: 0, days: 0 }; G.rel(S, q, p).aff = G.rel(S, p, q).aff = 50; G.setPartner(S, p, q); if (married) F.marry(S, q);
  const ks = ages.map((years, i) => { const k = F.makeChild(S, { a: p, b: q, pro: ['she', 'he'][i % 2], name: 'Kid' + i, years, livesWith: withMe ? p.id : q.id }); if (withMe) F.bringHome(S, k); return k; });
  S.pending = []; return { S, p, q, ks };
}
test('nobody under 18, and no relative, can ever be part of a romance', () => {
  for (const y of [0, 3, 9, 14, 17]) { const { S, p, ks: [k] } = family(3, [y]); for (const o of G.folk(S)) for (const [a, b] of [[p, k], [k, p], [o, k], [k, o]]) assert.equal(G.wantsRomance(S, a, b), false); assert.ok(!G.others(S).includes(k)); assert.equal(F.couldConceive(S, p, k), null);
    for (const id of ['flirt', 'askout', 'propose', 'trybaby', 'breakup', 'borrow', 'insult', 'argue']) assert.ok(G.reason(S, id, k.id), id + ' at ' + y); }
  const { S, p, ks: [k] } = family(4, [17]); S.day += 6; F.grow(S, k); assert.equal(G.wantsRomance(S, p, k), false); assert.equal(G.wantsRomance(S, G.others(S).find(o => o.role.includes('Old friend')), k), false, 'nor adults who watched them grow up');
  // and nothing does it by accident over whole lives
  for (let i = 1; i <= 6; i++) play(i, i % 2 ? 'sensible' : 'random', 90, S => { for (const x of Object.values(S.people)) if (G.minor(S, x) && (x.partner || x.spouse || x.preg || S.affair === x.id || S.engaged === x.id)) throw new Error('minor in a romance'); });
});
test('every choice of every family event works and reads properly', () => {
  let n = 0; const seen = new Set();
  for (const id of Object.keys(FAMILY_EVENTS)) for (let seed = 1; seed <= 16; seed++) for (let i = 0; i < 4; i++) {
    const age = { babyNight: 1, teenTrouble: 15, runaway: 14, bigExam: 14, grownUp: 17, grownCall: 17, kidSick: 5 }[id] ?? 8, married = !['wedding', 'theyPropose', 'newRoommate', 'custodyBack', 'weekend', 'hardQuestion', 'pregThem', 'kidArrives'].includes(id) && (seed % 4 !== 0 || id === 'babyTalk');
    const { S, p, q, ks: [k] } = family(seed, id === 'newRoommate' || id === 'wedding' ? [] : [age], { married, withMe: !['weekend', 'custodyBack'].includes(id), body: id === 'pregThem' ? 'sire' : 'carry' }); const other = G.others(S).find(o => o !== q);
    p.money = seed % 2 ? 900 : 30; S.debt = 300; G.rel(S, q, p).aff = seed % 3 ? 70 : -10; if (k) { G.rel(S, k, p).aff = seed % 2 ? 50 : -30; k.raise = seed % 2 ? 70 : 30; }
    let who = k?.id, data = null;
    if (['theyPropose', 'wedding', 'spouseMoney', 'custody', 'babyTalk'].includes(id)) who = q.id; if (id === 'wedding') S.engaged = q.id;
    if (id === 'custody') { p.spouse = q.spouse = p.partner = q.partner = null; q.where = 'away'; } if (id === 'newRoommate') { S.roommateId = null; who = null; }
    if (id === 'pregYou') { who = q.id; p.preg = { by: q.id, due: 24 }; if (seed % 2) { S.affair = other.id; p.preg.unsure = [q.id, other.id]; } } if (id === 'pregThem') { who = q.id; q.preg = { by: p.id, due: 24 }; if (seed % 2) { q.ex = true; } }
    if (id === 'birth') { const mine = seed % 2; (mine ? p : q).preg = { by: mine ? q.id : p.id, due: 20, claim: mine && seed % 3 ? q.id : null, secret: seed % 5 === 0 }; who = mine ? null : q.id; data = { mum: mine ? p.id : q.id }; }
    if (id === 'adoptAnswer') who = null; if (id === 'paternity') k.real = other.id; if (id === 'custodyBack') k.livesWith = 'care'; if (id === 'kidArrives') data = { why: q.name }; if (id === 'grownUp') data = { home: seed % 2 === 0 };
    if (id === 'grownUp' || id === 'grownCall') { S.day += 6; F.grow(S, k); } if (id === 'inherit') { who = null; data = { old: 'Ann', parentWord: 'your mother', isSpouse: seed % 3 === 0, years: seed % 2 ? 7 : 0, carer: seed % 4 ? 'Bo' : null, care: seed % 5 === 0, raise: seed * 6, trait: 'loyal', money: 50, debt: 20, foes: seed % 3 }; }
    if (id === 'ownLife' || id === 'parentCall') { who = q.id; q.spouse = null; if (id === 'ownLife') data = { raise: seed * 6, trait: 'loyal', edu: seed % 3, money: 100, love: seed % 2 ? 'Bo' : null }; else q.money = seed % 2 ? 200 : 0; }
    S.pending = []; G.trigger(S, id, who, data); G.pump(S); if (S.event?.id !== id) continue; const v = G.viewEvent(S); assert.doesNotMatch(JSON.stringify([v.title, v.text, v.choices.map(c => c.label)]), BAD, id); assert.ok(v.choices.some(c => !c.off), id + ' has a way out');
    const c = v.choices.find(c => c.i === i); if (!c || c.off) continue; G.resolve(S, i); n++; seen.add(id + i); assert.ok(S.outcome.text && !BAD.test(S.outcome.text), `${id}/${i}: ${S.outcome?.text}`); assert.ok(p.money >= 0 && S.debt >= 0);
    for (const x of G.kidsHome(S)) assert.equal(x.where, 'home', id); assert.ok(!(G.roommate(S) && (G.spouse(S) || G.kidsHome(S).length)), id + ': room is double-booked');
  }
  const all = Object.entries(FAMILY_EVENTS).flatMap(([id, e]) => e.choices.map((_, i) => id + i)); assert.deepEqual(all.filter(x => !seen.has(x)), []); assert.ok(n > 600, String(n));
});
test('time with children counts, at every age', () => { for (const [id, s] of Object.entries(SOCIALS)) if (s.kid) for (const y of s.kid) { const { S, p, ks: [k] } = family(7, [y]); G.setPlan(S, { focus: 'rest', sick: true }); S.blocks = []; S.troubleAt = []; S.minute = 1000; G.rel(S, k, p).mem.unshift({ d: 1, t: 'x', w: -5 }); G.rel(S, k, p).aff = 40; k.care = 20; assert.equal(G.reason(S, id, k.id), null, id + y); p.act = null; p.queue = [{ id, who: k.id, by: 'you' }]; let ok = false; for (let i = 0; i < 300 && !ok; i++) { G.step(S); S.event = S.outcome = null; S.pending = []; ok = !!p.acts?.[id]; } assert.ok(ok, id + ' at age ' + y); assert.ok(k.care > 20, id); } });
test('marriage moves them in, divorce halves the money and settles the children', () => {
  const { S, p, q, ks: [k] } = family(9, [6]); assert.ok(G.lives(S, q) && !G.roommate(S)); assert.equal(q.where, 'home'); p.money = 401; S.debt = 100; G.split(S, p, q); assert.equal(p.money, 200); assert.equal(S.debt, 50); assert.equal(q.where, 'away'); G.pump(S); assert.equal(S.event.id, 'custody'); G.resolve(S, 2); assert.equal(k.livesWith, q.id); G.dismiss(S); assert.equal(S.event.id, 'newRoommate');
});
test('pregnancy leads to a birth, and an unmarried mother keeps the child at her place', () => { const { S, p, q } = family(11, [], { married: false, body: 'sire' }); q.preg = { by: p.id, due: S.day + 1, told: true }; S.pending = []; S.phase = 'night'; S.report = {}; G.nextDay(S); for (let g = 0; S.event?.id !== 'birth' && g < 9; g++) { if (S.event) G.resolve(S, G.viewEvent(S).choices.find(c => !c.off).i); else G.dismiss(S); } assert.equal(S.event.id, 'birth'); G.resolve(S, 1); const [k] = G.childrenOf(S); assert.equal(G.age(S, k), 0); assert.equal(k.livesWith, q.id); assert.equal(G.kidsHome(S).length, 0); });
test('you can carry on as a spouse, a grown child, or a young one', () => {
  for (const [ages, pick, body] of [[[6], 'spouse'], [[6], 0], [[1, 9], 0], [[1, 9], 1], [[17], 0]]) for (const alone of [false, true]) for (let seed = 1; seed < 7; seed++) {
    const { S, p, q, ks } = family(seed, ages); if (alone && pick === 'spouse') continue; p.money = 500; S.debt = 2000; S.affair = null; const foe = G.others(S).find(o => o !== q); G.remember(S, foe, p, 'x', -80); if (alone) G.killNpc(S, q, 'x'); G.die(S, 'Test', 'x'); const h = pick === 'spouse' ? q : ks[pick], young = h !== q; assert.ok(G.heirs(S).includes(h)); assert.equal(G.continueAs(S, h.id), true);
    assert.equal(G.me(S), h); assert.ok(!S.dead && G.age(S, h) >= 18, 'adult'); assert.equal(S.event.id, 'inherit'); assert.doesNotMatch(G.viewEvent(S).text, BAD); if (young) { assert.ok(S.debt <= 670); assert.equal(h.revealed, true); assert.ok(h.hidden); } if (foe.alive) assert.ok(G.rel(S, foe, h).aff < 0, 'grudges carry over');
    for (const x of G.kidsHome(S)) assert.equal(x.where, 'home'); assert.ok(!(G.roommate(S) && G.kidsHome(S).length)); G.resolve(S, 0); for (let g = 0; g < 9000 && !S.dead && S.day < 200; g++) { if (S.outcome) G.dismiss(S); else if (S.event) G.resolve(S, G.viewEvent(S).choices.find(c => !c.off).i); else if (S.phase === 'morning') G.setPlan(S, { focus: 'rest' }); else if (S.phase === 'night') G.nextDay(S); else G.step(S); }
  }
});
test('a life saved before this update still loads and plays', () => { const S = JSON.parse(JSON.stringify(fresh(8))); for (const p of Object.values(S.people)) for (const k of ['body']) delete p[k]; for (const k of ['gen', 'line', 'from', 'neglect', 'engaged', 'weddingDay']) delete S[k]; G.me(S).pro = 'they'; G.upgrade(S); assert.equal(G.me(S).body, null); G.me(S).body = 'carry'; G.setGender(S, G.me(S), 'she'); G.setPlan(S, { focus: 'rest' }); for (let i = 0; i < 1500; i++) { S.event = S.outcome = null; S.pending = []; if (S.phase === 'night') G.nextDay(S); else if (S.phase === 'morning') G.setPlan(S, { focus: 'rest' }); else G.step(S); } assert.ok(S.day > 20); });
test('family lines run for generations without getting stuck', () => { let gens = 0; for (let i = 300; i < 306; i++) { const { S } = play(i, i % 2 ? 'random' : 'sensible', 260, null, true); gens = Math.max(gens, S.gen); } assert.ok(gens >= 2, 'reached generation ' + gens); });

test('rent is shown on the day it is paid', () => { const S = fresh(5); S.day = 22; S.rentDay = 23; G.me(S).money = 900; G.nextDay(S); assert.equal(S.rentPaid.d, 23); assert.equal(G.me(S).money, 900 - S.rent); assert.ok(S.ledger.some(x => x.t === 'Rent' && x.n === -S.rent)); assert.equal(G.rentIn(S), 4); });
test('a child helped with school starts adult life ahead; an ignored one does not', () => {
  const at18 = (help, care) => { const { S, p, ks: [k] } = family(6, [5]); k.traits = ['loyal', 'romantic']; for (let i = 0; i < 40 && !k.grown; i++) { k.care = care; if (help && i % 2 === 0) { k.where = p.where = 'home'; G.social(S, p, k, 'teach'); } p.money = 500; S.day++; F.familyNight(S); F.familyMorning(S); S.pending = []; } assert.ok(k.grown); return k; };
  assert.equal(at18(true, 80).edu, 2); assert.equal(at18(false, 10).edu, 0);
});

test('a looked-after child calms down, a neglected one does not, and no child ever drinks', () => {
  const after = care => { const { S, p, ks: [k] } = family(8, [11]); k.stress = 100; k.habit = 60; for (let i = 0; i < 10; i++) { k.care = care; G.rel(S, k, p).aff = care ? 40 : -20; p.stress = 20; S.day++; F.familyNight(S); } assert.equal(k.habit, 0); return { S, k }; };
  assert.ok(after(80).k.stress < 35); const { S, k } = after(0); assert.ok(k.stress > 60); assert.match(G.worries(S, k)[0][1], /time/);
});

test('everyone is male or female, and old saves keep their romances', () => {
  const { S, p, q } = (() => { const S = fresh(12), p = G.me(S), q = G.others(S)[0]; return { S, p, q }; })();
  assert.ok(Object.values(S.people).every(x => ['she', 'he'].includes(x.pro))); p.pro = q.pro = 'they'; p.body = 'neither'; q.body = 'neither'; q.into = ['they']; p.into = ['they']; G.rel(S, p, q).attr = G.rel(S, q, p).attr = 40;
  G.upgrade(S); assert.equal(p.body, null); assert.ok(['she', 'he'].includes(q.pro)); assert.ok(G.wantsRomance(S, p, q)); p.body = 'sire'; G.setGender(S, p, 'he'); assert.ok(G.wantsRomance(S, q, p)); assert.equal(G.gender(p), 'Male');
  const was = JSON.stringify(S.people); G.upgrade(S); assert.equal(JSON.stringify(S.people), was);
});

test('you can live as a grown child while the parent lives on', () => {
  for (let seed = 1; seed < 9; seed++) for (const married of [true, false]) {
    const { S, p, q, ks: [k, sib] } = family(seed, [17, 6], { married }); assert.ok(F.switchReason(S, k.id)); S.day += 2; F.grow(S, k); S.phase = 'morning'; p.money = 900; S.debt = 200; G.rel(S, k, p).aff = G.rel(S, p, k).aff = 50; assert.equal(F.switchReason(S, k.id), null); assert.ok(F.switchReason(S, sib.id)); assert.ok(F.switchReason(S, q.id));
    k.partner = null; q.preg = { by: p.id, due: S.day + 2 }; assert.match(F.switchReason(S, k.id), /baby/); q.preg = null;
    assert.ok(F.switchTo(S, k.id)); assert.equal(G.me(S), k); assert.ok(p.alive); assert.equal(p.money, 700); assert.equal(S.debt, 0); assert.match(G.kinship(S, p), /mother|father/); assert.ok(!G.lives(S, p)); assert.equal(sib.livesWith, p.id); assert.equal(p.where, 'away');
    if (married) { assert.equal(p.spouse, q.id); assert.equal(q.partner, p.id); } assert.ok(!G.wantsRomance(S, k, p)); assert.ok(!BAD.test(JSON.stringify({ ...G.viewEvent(S), because: '', who: '', choices: G.viewEvent(S).choices.map(c => c.label) }))); G.resolve(S, 0); assert.ok(!BAD.test(S.outcome.text), S.outcome.text); G.dismiss(S);
    const T = JSON.parse(JSON.stringify(S)); G.upgrade(T); G.setGoal(T, 'none'); for (let i = 0; i < 12000 && !T.dead; i++) { if (T.outcome) G.dismiss(T); else if (T.event) G.resolve(T, G.viewEvent(T).choices.find(c => !c.off).i); else if (T.phase === 'night') G.nextDay(T); else if (T.phase === 'morning') G.setPlan(T, { focus: 'rest' }); else G.step(T); } assert.ok(T.dead || T.day > S.day + 5);
    S.pending = []; const cash = k.money; p.money = 600; G.killNpc(S, p, 'x'); assert.equal(k.money, cash + (married ? 105 : 300)); assert.equal(sib.livesWith, married ? q.id : 'care'); if (married) assert.equal(q.spouse, null);
  }
});
test('step-family is family for good', () => { const { S, p, q, ks: [k] } = family(4, [17]); const s = G.others(S).find(o => o !== q && o !== p); G.split(S, p, q); G.setPartner(S, p, s); F.marry(S, s); S.day += 2; F.grow(S, k); s.age0 = k.age0; s.into = k.into = ['she', 'he']; assert.ok(!G.wantsRomance(S, k, s) && !G.wantsRomance(S, s, k)); s.alive = false; p.spouse = s.spouse = null; assert.ok(!G.wantsRomance(S, k, s)); });
test('children sleep, so they only look unhappy when something is wrong', () => {
  let tired = 0, n = 0;
  for (let seed = 1; seed < 7; seed++) {
    const { S, ks } = family(seed, [6, 11]); for (const k of ks) k.needs.energy = 0; G.upgrade(S); for (const k of ks) assert.ok(k.needs.energy > 50); G.setGoal(S, 'none'); const last = S.day + 6;
    for (let i = 0; i < 14000 && !S.dead && S.day < last; i++) { if (S.outcome) G.dismiss(S); else if (S.event) G.resolve(S, G.viewEvent(S).choices.find(c => !c.off).i); else if (S.phase === 'night') G.nextDay(S); else if (S.phase === 'morning') G.setPlan(S, 'rest'); else { G.step(S); for (const k of ks) if (G.minor(S, k)) { n++; tired += k.needs.energy < 12; } } }
  }
  assert.ok(n > 5000, `only ${n}`); assert.ok(tired / n < .05, `${tired} of ${n}`);
});
