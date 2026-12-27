// Bad ideas chosen by hand: drinking, pills and crime. The numbers shown are the numbers used, and nothing kills you without saying so first.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as G from '../js/sim.js'; import * as F from '../js/family.js'; import * as V from '../js/vices.js'; import { VICE_EVENTS } from '../js/vice-events.js'; import { ACTIONS, OBJ_ACTS, VENUES } from '../js/data.js'; import { play } from './bot.mjs';
const BAD = /undefined|NaN|\[object|null|  |\$\{/, traits = [['hothead', 'romantic'], ['lazy', 'loyal'], ['reckless', 'jealous'], ['anxious', 'ambitious']];
const net = S => G.me(S).money - S.debt - S.shark;
const fresh = (seed = 5) => { const S = G.newGame({ name: 'T', look: { skin: '#e8b48c', hair: '#2a1d1a', style: 'bob', shirt: '#2f6fd6' }, traits: traits[seed % 4], seed, body: seed % 2 ? 'carry' : 'sire' }); G.setGoal(S, 'none'); S.event = null; S.pending = []; S.day = 30; S.rentDay = 99; G.setPlan(S, { focus: 'rest', sick: true }); S.blocks = []; S.troubleAt = []; S.twist = null; S.wants = []; const p = G.me(S); p.money = 500; p.needs = { hunger: 80, energy: 80, fun: 60, social: 60 }; p.stress = 30; S.mark = net(S); S.ledger = []; return S; };
const calm = S => { S.troubleAt = []; S.arcs = {}; for (const k of ['hunger', 'energy']) G.me(S).needs[k] = Math.max(60, G.me(S).needs[k]); };
// Puts the act straight at its last minute, and lets the clock finish it.
const perform = (S, id, who = null, arg = null) => { const p = G.me(S); p.queue = []; G.startAct(S, p, id, { who, arg, by: 'you' }); p.act.phase = 'do'; p.act.t = p.act.mins; if (ACTIONS[id].away) p.where = 'out'; calm(S); S.pending = []; S.event = null; S.outcome = null; G.step(S); };
const bar = S => { const p = G.me(S); S.minute = 1100; F.sendAway; S.at = 'bar'; p.where = 'venue'; p.pos = { f: 2, x: 200 }; };
const wed = (S, q = G.others(S)[1]) => { const p = G.me(S); q.body = 'neither'; G.setPartner(S, p, q); F.marry(S, q); q.where = 'home'; q.act = null; q.pos = { ...p.pos }; p.money = 500; S.debt = 0; S.mark = net(S); S.ledger = []; S.pending = []; S.event = null; return q; };
const honest = (S, before, text, id) => { const d = net(S) - before; if (d) { const said = [...text.matchAll(/\$(\d+)/g)].map(m => +m[1]); assert.ok(said.includes(Math.abs(d)) || (S.skip && said.some(a => said.some(b => a + b === Math.abs(d)))) || (S.skip && Math.abs(d) === 100), `${id} moved ${d}: ${text}`); } assert.equal(S.ledger.reduce((n, l) => n + l.n, 0), d, id); assert.ok(!S.ledger.some(l => l.t === 'Other'), id); };

test('drinks add up: tipsy, drunk, wasted, and it wears off with time, food and sleep', () => {
  const S = fresh(), p = G.me(S), words = []; for (let i = 0; i < 5; i++) { V.sip(S); words.push(G.drunkWord(S)); } assert.deepEqual(words.slice(0, 4), ['Tipsy', 'Drunk', 'Drunk', 'Wasted']); assert.ok(S.pending.some(e => e.id === 'wasted')); assert.ok(S.pending.some(e => e.id === 'collapse'));
  S.pending = []; let last = S.drunk; for (let i = 0; i < 60; i++) { G.step(S); S.event = S.outcome = null; } assert.ok(S.drunk < last - 5); last = S.drunk; perform(S, 'cook'); assert.ok(S.drunk < last - 14); assert.ok(p.habit >= 0);
  S.drunk = S.peak = 80; const e = p.needs.energy; V.sleepItOff(S, 8); assert.equal(S.drunk, 0); assert.equal(S.hung, 2); assert.ok(p.needs.energy < e); S.peak = 30; V.sleepItOff(S, 8); assert.equal(S.hung, 0);
});
test('being drunk changes what works', () => {
  const S = fresh(3), p = G.me(S), q = G.others(S)[0], odds = G.jobOdds(S, 'dish'); S.drunk = 50; assert.ok(G.jobOdds(S, 'dish') < odds - .2); assert.ok(G.brewing(S).some(b => /drunk/.test(b.t)));
  const learn = d => { const X = fresh(3); X.drunk = d; const m = G.me(X), a = m.skills.smarts; G.startAct(X, m, 'study', { by: 'you' }); m.act.phase = 'do'; for (let i = 0; i < 40; i++) { X.drunk = d; X.troubleAt = []; G.step(X); } return m.skills.smarts - a; }; assert.ok(learn(50) < learn(0) * .5);
  const chat = d => { let n = 0; for (let i = 1; i < 300; i++) { const X = fresh(i % 40 + 1), o = G.others(X)[0]; X.rng = i * 991; X.drunk = d; const a = G.rel(X, o, G.me(X)).aff; G.social(X, G.me(X), o, 'joke'); n += G.rel(X, o, G.me(X)).aff - a; } return n; }; const [s, t, d] = [chat(0), chat(25), chat(60)]; assert.ok(t > s, `tipsy ${t} sober ${s}`); assert.ok(d < s, `drunk ${d}`);
  p.job = { id: 'office', perf: 60, level: 0, days: 1 }; const shift = lit => { const X = structuredClone(S), m = G.me(X); X.drunk = 0; X.minute = 900; G.startAct(X, m, 'work', { by: 'plan', block: true, end: 901 }); m.act.phase = 'do'; m.where = 'out'; if (lit) m.act.lit = 1; X.troubleAt = []; G.step(X); return [m.job.perf, X.log.at(-1).t + X.log.at(-2).t]; }; assert.ok(shift(1)[0] < shift(0)[0] - 8); assert.match(shift(1)[1], /drunk/); assert.ok(q);
});
test('people at home notice', () => {
  const S = fresh(4), p = G.me(S), w = wed(S), k = F.makeChild(S, { a: p, b: w, pro: 'she', name: 'Kit', years: 8, livesWith: p.id }); F.settle(S, k); S.drunk = 60; const a = G.rel(S, w, p).aff, b = G.rel(S, k, p).aff; S.minute = 1000; p.where = 'home';
  for (let i = 0; i < 45; i++) { w.where = k.where = 'home'; w.act = null; k.act = null; calm(S); S.drunk = 60; V.viceMinute(S); S.minute++; } assert.ok(G.rel(S, w, p).aff <= a - 4); assert.ok(G.rel(S, k, p).aff < b); assert.ok(G.worries(S, k).some(x => /drunk/.test(x[1]))); assert.ok(G.rel(S, w, p).aff > a - 8, 'once a night');
});
test('nothing intimate starts with a drunk person', () => {
  for (let i = 1; i < 40; i++) { const S = fresh(i), p = G.me(S), q = G.others(S)[0]; q.body = p.body === 'carry' ? 'sire' : 'carry'; p.into = q.into = ['she', 'he']; G.setPartner(S, p, q); S.drunk = 40; assert.equal(F.maybeConceive(S, q, 1), false); q.where = p.where; assert.match(G.reason(S, 'trybaby', q.id), /sober/); assert.match(G.reason(S, 'propose', q.id), /sober/); }
  for (const id of ['tempted', 'exReturns', 'callEx', 'exMorning']) { const S = fresh(6), q = G.others(S)[0]; S.drunk = 50; G.trigger(S, id, q.id); G.pump(S); assert.equal(S.event, null, id); assert.ok(S.sched.some(e => e.id === id && e.d === S.day + 1)); }
});
test('pills help now, cost later, work less each time, and wear off for good', () => {
  const S = fresh(6), p = G.me(S); assert.match(G.reason(S, 'takeUp'), /don't have any/); assert.ok(G.reason(S, 'buyUp')); bar(S); const c = p.money; assert.equal(G.reason(S, 'buyUp'), null);
  S.vice.up = S.vice.down = 9; S.at = null; p.where = 'home'; const gains = []; for (let i = 0; i < 4; i++) { p.needs.energy = 10; const X = structuredClone(S); G.me(X).act = null; const m = G.me(X); G.startAct(X, m, 'takeUp', { by: 'you' }); m.act.phase = 'do'; m.act.t = 99; X.troubleAt = []; m.needs.energy = 10; X.chain.pills = i; G.step(X); gains.push(m.needs.energy); assert.ok(X.sched.some(e => e.id === 'pillsCrash')); assert.equal(G.tolerance(X), i + 1); assert.equal(X.vice.up, 8); assert.ok(X.outcome.text); }
  assert.ok(gains[0] > gains[1] && gains[1] > gains[2]); assert.equal(p.money, c);
  p.stress = 80; perform(S, 'takeDown'); assert.ok(p.stress < 50); assert.ok(S.sched.some(e => e.id === 'calmCrash')); assert.ok(G.mixing(S)); assert.ok(G.brewing(S).some(b => /Don't drink/.test(b.d))); assert.ok(G.enough(S), 'left alone, you never mix them');
  S.chain.pills = 4; S.outcome = null; assert.equal(G.reason(S, 'group'), null); perform(S, 'group'); assert.equal(G.tolerance(S), 2); perform(S, 'clinic'); assert.equal(G.tolerance(S), 0); assert.match(G.reason(S, 'group'), /don't need/);
});
test('buying is charged once, and booked', () => { const S = fresh(8), p = G.me(S); bar(S); const c = p.money; assert.ok(G.enqueue(S, 'buyDown')); for (let i = 0; i < 60 && !S.vice.down; i++) { S.troubleAt = []; S.pending = []; S.event = null; G.step(S); } assert.equal(S.vice.down, 2); assert.equal(p.money, c - 30); assert.ok(S.ledger.some(l => l.n === -30)); });
test('a pill or a drink that can kill you says so first', () => {
  const S = fresh(2); assert.equal(G.pillRisk(S, 'takeUp'), null); assert.equal(G.pillRisk(S, 'takeDown'), null); S.drunk = 30; assert.match(G.pillRisk(S, 'takeDown'), /stop your breathing/); S.drunk = 0; S.chain.pills = 3; assert.match(G.pillRisk(S, 'takeUp'), /could be the one/); assert.match(G.pillRisk(S, 'takeDown'), /could be the one/);
  let first = 0; for (let i = 1; i < 300; i++) for (const id of ['takeUp', 'takeDown']) { const X = fresh(i % 30 + 1); X.rng = i * 7919; X.vice.up = X.vice.down = 3; X.chain.pills = i % 6; X.drunk = i % 3 ? 0 : 50; const warned = !!G.pillRisk(X, id); perform(X, id); const bad = X.pending.some(e => ['slowBreath', 'pillsHeart'].includes(e.id)); if (bad) { first++; assert.ok(warned, 'only when warned'); } assert.equal(X.dead, null, 'never on the spot'); } assert.ok(first > 50);
});
test('every event that follows reads properly, works, and only kills after a warning', () => {
  const seen = new Set(), want = Object.entries(VICE_EVENTS).flatMap(([id, e]) => e.choices.map((_, i) => `${id}/${i}`)); let deaths = 0;
  for (const [id, d] of Object.entries(VICE_EVENTS)) for (let i = 0; i < d.choices.length; i++) for (let seed = 1; seed <= 40; seed++) {
    const S = fresh(seed), p = G.me(S), q = G.others(S)[0]; S.rng = seed * 104729; q.where = 'home'; q.act = null; q.pos = { ...p.pos }; G.rel(S, q, p).aff = 30; p.health = seed % 2 ? 80 : 30; p.money = seed % 5 ? 400 : 20; p.skills.charm = seed * 2; S.vice.up = S.vice.down = 2; S.chain.pills = seed % 5; S.drunk = id === 'missing' || seed % 2 ? 80 : 0; if (seed % 4 === 0) wed(S, q); if (seed % 7 === 0) bar(S); if (seed % 7 === 0) q.where = 'venue'; S.mark = net(S); S.ledger = []; S.pending = [];
    G.trigger(S, id, d.who || id === 'missing' ? q.id : null, { amt: 55 }); G.pump(S); assert.equal(S.event?.id, id); const w = G.viewEvent(S), txt = JSON.stringify([w.title, w.text, w.because, w.choices.map(c => [c.label, c.hint, c.off || ''])]); assert.doesNotMatch(txt, BAD, id); assert.ok(w.because); assert.ok(w.choices.some(c => !c.off));
    const c = w.choices.find(c => c.i === i); if (!c || c.off) continue; const before = net(S); G.resolve(S, i); seen.add(`${id}/${i}`); if (S.dead) { deaths++; assert.match(c.hint, /might not|could stop breathing/i); continue; }
    const t = S.outcome.text; assert.ok(t && !BAD.test(t), `${id}/${i}: ${t}`); honest(S, before, `${c.label} ${t}`, `${id}/${i}`); assert.ok(p.health > 0); const T = JSON.parse(JSON.stringify(S)); G.dismiss(S); G.dismiss(T); assert.deepEqual(JSON.parse(JSON.stringify(T)), JSON.parse(JSON.stringify(S)));
  }
  assert.ok(deaths > 0); assert.deepEqual(want.filter(x => !seen.has(x)), []);
});
const CRIMES = Object.keys(G.CRIMES), KNOWN = ['dip', 'wallet', 'burgle'];
function scene(seed, id) {
  const S = fresh(seed), p = G.me(S), q = id === 'wallet' ? G.P(S, S.roommateId) : G.others(S).find(o => o.id !== S.roommateId); S.rng = seed * 15485863; S.minute = 1200; q.money = 300; for (const k in p.skills) p.skills[k] = seed % 60; if (['pocket', 'dip'].includes(id)) { bar(S); q.where = 'venue'; q.pos = { ...p.pos }; } else if (id === 'burgle') q.where = 'away'; S.record = seed % 4 === 0; G.rel(S, q, p).aff = seed % 3 ? 10 : 60; return { S, p, q: KNOWN.includes(id) ? q : null };
}
test('crime: the odds, the take and the sentence you were shown are what happens', () => {
  for (const id of CRIMES) { let won = 0, sum = 0, n = 0, jailed = 0; for (let seed = 1; seed <= 240; seed++) {
    const { S, p, q } = scene(seed, id); assert.equal(G.reason(S, id, q?.id), null, id); const o = G.oddsOf(S, id, q?.id || null), [lo, hi] = G.takeOf(S, id, q), risk = G.CRIMES[id].risk(S, q), before = net(S), had = q?.money, rec = S.record, pals = q && G.rel(S, q, p).aff > 40; assert.ok(o.p >= .05 && o.p < .95 && lo <= hi && lo > 0); assert.doesNotMatch(risk + o.good + o.bad, BAD); assert.equal(Math.round(o.p * 20) / 20, o.p);
    perform(S, id, q?.id || null, { odds: o.p }); assert.ok(S.outcome, id); const t = S.outcome.text, ok = !/^Caught/.test(S.outcome.title), got = net(S) - before; assert.doesNotMatch(t + S.outcome.title, BAD); honest(S, before, t, id); n++; sum += o.p; won += ok; assert.ok(p.health > 0 && !S.dead);
    if (ok) { assert.ok(got >= lo && got <= hi, `${id} ${got}`); if (q) assert.equal(had - q.money, got); } else { assert.ok(got <= 0); if (q) { assert.equal(q.money, had); assert.ok(G.rel(S, q, p).mem[0].w < 0); } }
    if (S.skip) { jailed++; assert.ok(!ok); assert.equal(+risk.match(/^(\d+) days/)[1], S.skip.n, `${id}: ${risk} vs ${S.skip.n}`); assert.equal(got, -100); assert.ok(S.record); if (id === 'shoplift') assert.ok(rec); }
    if (id === 'burgle' && pals) assert.ok(!S.skip);
  } assert.ok(Math.abs(won - sum) < 32, `${id}: ${won} of ${n}, promised ${sum}`); if (['shop', 'breakin', 'burgle', 'shoplift'].includes(id)) assert.ok(jailed > 0, id); else assert.equal(jailed, 0); }
});
test('watching first helps, being drunk or known to the police hurts, and jail starts you over', () => {
  const S = fresh(9), p = G.me(S); for (const k in p.skills) p.skills[k] = 30; const o = G.oddsOf(S, 'breakin').p; perform(S, 'scout', null, { id: 'breakin', who: null }); assert.ok(G.oddsOf(S, 'breakin').p > o); assert.equal(G.oddsOf(S, 'shop').p, G.oddsOf({ ...S, vice: V.freshVice() }, 'shop').p); perform(S, 'scout', null, { id: 'breakin', who: null }); perform(S, 'scout', null, { id: 'breakin', who: null }); assert.equal(G.plan(S, 'breakin'), 2);
  const best = G.oddsOf(S, 'breakin').p; S.drunk = 60; assert.ok(G.oddsOf(S, 'breakin').p < best); S.drunk = 0; S.heat = 60; assert.ok(G.oddsOf(S, 'breakin').p < best); S.heat = 0; S.vice.up = 2; S.chain.pills = 4; S.drunk = 50; S.outcome = null;
  perform(S, 'breakin', null, { odds: 0 }); for (let i = 0; i < 20 && !S.skip; i++) { S.outcome = null; G.me(S).health = 90; perform(S, "breakin", null, { odds: 0 }); } while (S.outcome || S.event) S.event ? G.resolve(S, G.viewEvent(S).choices.find(c => !c.off).i) : G.dismiss(S); assert.equal(S.phase, 'night'); assert.ok(S.report.log.some(l => /^Caught/.test(l.t)), 'the report says why'); assert.equal(S.drunk, 0); assert.equal(S.vice.up, 0); assert.equal(G.tolerance(S), 0); assert.equal(S.vice.plan, null);
});
test('no new thing took the name of an old one', () => { assert.equal(ACTIONS.lift.deed, undefined); assert.ok(ACTIONS.lift.name && !ACTIONS.lift.who); });
test('children are never targets, and nobody is made to do any of this', () => {
  const S = fresh(4), p = G.me(S), w = wed(S), k = F.makeChild(S, { a: p, b: w, pro: 'he', name: 'Kit', years: 15, livesWith: p.id }); F.settle(S, k); k.money = 300; for (const id of KNOWN) assert.ok(G.reason(S, id, k.id)); assert.ok(!G.exes(S).includes(k));
  const deeds = new Set(Object.keys(ACTIONS).filter(a => ACTIONS[a].deed)); assert.ok(deeds.size >= 14); for (const l of [...Object.values(OBJ_ACTS), ...Object.values(VENUES).map(v => v.acts)]) for (const a of l) assert.ok(!deeds.has(a));
  let n = 0; for (let i = 0; i < 6; i++) play(900 + i, i % 2 ? 'random' : 'sensible', 110, X => { for (const q of Object.values(X.people)) if (q.act) { n++; assert.ok(!deeds.has(q.act.id)); } if (G.minor(X, k)) assert.ok(true); }); assert.ok(n > 1000);
});
// Somebody who does all of it, for years.
const sinner = r => S => { if (S.phase !== 'day' || S.event || S.outcome || S.minute % 40) return; const p = G.me(S); if (p.queue.length || p.act?.block) return; const all = Object.keys(ACTIONS).filter(a => ACTIONS[a].deed && a !== 'scout').concat('drink', 'drink', 'round', 'bar'), id = all[Math.floor(r() * all.length)], qs = G.others(S).filter(q => G.rel(S, p, q).known), who = ACTIONS[id].who ? qs[Math.floor(r() * qs.length)]?.id || null : null; if (ACTIONS[id].who && !who) return; if (!G.reason(S, id, who)) G.enqueue(S, id, { who, arg: G.CRIMES[id] ? { odds: G.oddsOf(S, id, who).p } : null }); };
const rng = s => () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
for (const from of [10, 20]) test(`whole bad lives add up, reload the same, and carry nothing into the next one (${from})`, () => {
  let kids = 0, last = null; for (let i = from; i < from + 5; i++) { const go = sinner(rng(i)); const { S } = play(i, 'random', 170, X => {
    go(X); const p = G.me(X); assert.ok(p.money >= 0 && Number.isInteger(p.money) && X.drunk >= 0 && X.drunk <= 100 && X.vice.up >= 0 && X.vice.down >= 0); for (const q of Object.values(X.people)) if (G.minor(X, q)) { kids++; assert.equal(q.habit || 0, 0); }
    if (X.phase === 'night' && X.report !== last && !X.event && !X.outcome) { last = X.report; const l = X.report.bills.filter(b => !b.move); assert.ok(!l.some(b => b.t === 'Other'), JSON.stringify(l)); assert.equal(l.reduce((n, b) => n + b.n, 0), net(X) - (X.snap.money - X.snap.debt - X.snap.shark)); for (const b of G.brewing(X)) assert.doesNotMatch(b.t + b.d, BAD); }
  }, true); assert.ok(S.day > 20); }
  const a = G.upgrade(JSON.parse(JSON.stringify(fresh(from)))), run = (S, reload) => { const go = sinner(rng(from)); for (let i = 0; i < 9000 && !S.dead; i++) { if (reload && i % 700 === 0) S = G.upgrade(JSON.parse(JSON.stringify(S))); go(S); if (S.outcome) G.dismiss(S); else if (S.event) G.resolve(S, G.viewEvent(S).choices.find(c => !c.off).i); else if (S.phase === 'night') G.nextDay(S); else if (S.phase === 'morning') G.setPlan(S, { focus: 'rest' }); else G.step(S); } return JSON.stringify(S); }; const b = structuredClone(a); assert.equal(run(a, true), run(b, false));
});
test('a new person starts clean, and old saves open', () => {
  const S = fresh(4), p = G.me(S), w = wed(S), k = F.makeChild(S, { a: p, b: w, pro: 'she', name: 'Kit', years: 17, livesWith: p.id }); F.settle(S, k); S.day += 2; F.grow(S, k); S.drunk = 80; S.hung = 2; S.vice.up = 3; S.vice.barred = 99; S.phase = 'morning'; const T = structuredClone(S); assert.ok(F.switchTo(S, k.id)); G.die(T, 'x', 'y'); assert.ok(F.continueAs(T, w.id)); for (const X of [S, T]) { assert.equal(X.drunk, 0); assert.equal(X.hung, 0); assert.deepEqual(X.vice, V.freshVice()); }
  const old = fresh(7); for (const x of ['drunk', 'peak', 'hung', 'vice']) delete old[x]; G.upgrade(old); assert.deepEqual(old.vice, V.freshVice()); assert.equal(old.drunk, 0); for (let i = 0; i < 3000 && !old.dead; i++) { if (old.outcome) G.dismiss(old); else if (old.event) G.resolve(old, G.viewEvent(old).choices.find(c => !c.off).i); else if (old.phase === 'night') G.nextDay(old); else if (old.phase === 'morning') G.setPlan(old, { focus: 'rest' }); else G.step(old); }
});
test('the first time drink nearly kills you, it only warns you', () => {
  let died = 0;
  for (let seed = 1; seed < 60; seed++) for (const first of [true, false]) {
    const S = fresh(seed), p = G.me(S); p.habit = 90; p.health = 12; if (!first) S.chain.od = 5; S.pending = []; G.trigger(S, 'overdose'); G.pump(S); assert.equal(S.event.id, 'overdose'); G.resolve(S, 0);
    if (first) { assert.ok(!S.dead); assert.ok(p.health > 0); p.habit = 65; assert.ok(G.brewing(S).some(b => /doctor/i.test(JSON.stringify(b)))); } else died += !!S.dead;
  }
  assert.ok(died > 5, `the second time is real: ${died}`);
});
