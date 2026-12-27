// Cheating, sabotage, temper, and what comes back. The odds shown are the odds used, and some people are never targets.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as G from '../js/sim.js'; import * as F from '../js/family.js'; import * as V from '../js/vices.js'; import * as R from '../js/grudges.js'; import { GRUDGE_EVENTS } from '../js/grudge-events.js'; import { ACTIONS } from '../js/data.js';
const BAD = /undefined|NaN|\[object|null|  |\$\{/, traits = [['hothead', 'romantic'], ['lazy', 'loyal'], ['reckless', 'jealous'], ['anxious', 'ambitious']];
const net = S => G.me(S).money - S.debt - S.shark, zero = S => { S.mark = net(S); S.ledger = []; S.pending = []; S.event = null; S.outcome = null; };
const fresh = (seed = 5) => { const S = G.newGame({ name: 'T', look: { skin: '#e8b48c', hair: '#2a1d1a', style: 'bob', shirt: '#2f6fd6' }, traits: traits[seed % 4], seed, body: seed % 2 ? 'carry' : 'sire' }); G.setGoal(S, 'none'); S.day = 30; S.rentDay = 99; zero(S); G.setPlan(S, { focus: 'rest', sick: true }); S.blocks = []; S.troubleAt = []; S.twist = null; S.wants = []; S.arcs = {}; const p = G.me(S); p.money = 500; p.needs = { hunger: 80, energy: 80, fun: 60, social: 60 }; p.stress = 30; zero(S); return S; };
const calm = S => { S.troubleAt = []; for (const k of ['hunger', 'energy']) G.me(S).needs[k] = Math.max(60, G.me(S).needs[k]); };
const perform = (S, id, who = null, arg = null) => { const p = G.me(S); p.queue = []; G.startAct(S, p, id, { who, arg, by: 'you' }); p.act.phase = 'do'; p.act.t = p.act.mins; if (ACTIONS[id].away) p.where = 'out'; calm(S); S.pending = []; S.event = null; S.outcome = null; G.step(S); };
const wed = (S, q) => { const p = G.me(S); q.body = 'neither'; G.setPartner(S, p, q); F.marry(S, q); q.where = 'home'; q.act = null; q.pos = { ...p.pos }; p.money = 500; S.debt = 0; zero(S); return q; };
const honest = (S, before, text, id) => { const d = net(S) - before; if (d) assert.ok([...text.matchAll(/\$(\d+)/g)].map(m => +m[1]).includes(Math.abs(d)) || (S.skip && d === -100), `${id} moved ${d}: ${text}`); assert.equal(S.ledger.reduce((n, l) => n + l.n, 0), d, id); assert.ok(!S.ledger.some(l => l.t === 'Other'), id); };
const stranger = S => G.others(S).filter(o => o !== G.me(S) && o.id !== S.roommateId && o.id !== G.me(S).partner);
// A life in which every one of these is possible.
function scene(seed, id) {
  const S = fresh(seed), p = G.me(S), w = wed(S, G.others(S).find(o => o.id !== S.roommateId)), q = stranger(S)[0]; S.rng = seed * 15485863; G.rel(S, p, q).known = G.rel(S, q, p).known = true; const r = G.rel(S, q, p); r.aff = 40; r.attr = 60; G.rel(S, p, q).attr = 60; p.into = q.into = ['she', 'he', 'they']; q.where = 'away'; q.money = 300; w.act = null;
  for (const k in p.skills) p.skills[k] = seed % 60; p.job = { id: 'office', perf: seed % 3 ? 80 : 30, level: 0, days: 3 }; q.role = 'Works with you'; q.job = { id: 'office', perf: 60, level: 0, days: 1 }; S.minute = id === 'fight' ? 1100 : 1170;
  S.vice.known[q.id] = { k: seed % R.SECRETS.length, d: 30 }; S.vice.wrongs[q.id] = { t: 'your $80', d: 30 }; if (id === 'fight') { S.at = 'bar'; p.where = 'venue'; p.pos = { f: 2, x: 200 }; } if (id === 'affairEnd') S.affair = q.id; S.pending = []; return { S, p, w, q: id === 'phone' ? w : ACTIONS[id].who ? q : null };
}
const SPITE = Object.keys(ACTIONS).filter(a => ACTIONS[a].spite), WIN = { affairQuiet: S => S.suspicion < 20, affairOpen: S => S.suspicion < 20, phone: (S, q) => !G.rel(S, q, G.me(S)).mem[0]?.t.includes('phone'), sabotage: (S, q) => !S.vice.foes.length, blackmail: (S, q) => !!S.vice.black[q.id], fight: S => /You win|He was talking/.test(S.outcome.text), revSmall: (S, q) => !/fish"?,? |What fish|what fish/.test(S.outcome.text) || !/Was this you/.test(S.outcome.text) };

test('every one of them: possible, honest about money, and as likely as it said', () => {
  assert.equal(SPITE.length, 14);
  for (const id of SPITE) { let won = 0, sum = 0; for (let seed = 1; seed <= 240; seed++) {
    const { S, p, q } = scene(seed, id); assert.equal(G.reason(S, id, q?.id), null, id); const D = G.DARES[id], o = D && G.oddsOf(S, id, q?.id || null), before = net(S), give = q ? Math.min(150, Math.floor(q.money / 2)) : 0;
    if (D) { const v = x => typeof x === 'function' ? x(S, q) : x || ''; assert.doesNotMatch([D.label(S, q), v(D.gain), D.win, v(D.risk), v(D.note), ...o.good, ...o.bad].join('|'), BAD, id); assert.equal(Math.round(o.p * 20) / 20, o.p); }
    const risk = D && (typeof D.risk === 'function' ? D.risk(S, q) : D.risk), cost = ACTIONS[id].cost || 0; if (cost) assert.ok(D.note.includes('$' + cost));
    perform(S, id, q?.id || null, D ? { odds: o.p } : null); assert.ok(S.outcome, id); const t = S.outcome.text; assert.doesNotMatch(t + S.outcome.title, BAD, id); assert.ok(p.health > 0 && !S.dead); honest(S, before, t + (cost ? ` $${cost}` : ''), id);
    if (D) { sum += o.p; const ok = WIN[id] ? WIN[id](S, q) : !S.vice.foes.length; won += ok; if (id === 'blackmail' && ok) assert.equal(net(S) - before, give); if (S.skip) { assert.ok(!ok); assert.equal(+risk.match(/(\d+) days in jail/)[1], S.skip.n, risk); } if (id === 'sabotage' && !ok) assert.equal(/fired/.test(risk), S.pending.concat(S.event || []).some(e => e.id === 'fired')); }
  } if (G.DARES[id]) assert.ok(Math.abs(won - sum) < 32, `${id}: ${won}, promised ${sum}`); }
});
test('children, family, home and strangers are never targets', () => {
  for (let seed = 1; seed < 9; seed++) { const { S, p, w, q } = scene(seed, 'rumorTrue'), k = F.makeChild(S, { a: p, b: w, pro: 'he', name: 'Kit', years: 17, livesWith: p.id }); F.settle(S, k); const teen = F.makeChild(S, { a: q, b: w, pro: 'she', name: 'Jo', years: 12, livesWith: q.id });
    const grown = F.makeChild(S, { a: p, b: w, pro: 'she', name: 'Ann', years: 17, livesWith: p.id }); F.settle(S, grown); S.day += 4; F.grow(S, grown); for (const x of [k, teen, grown]) { G.rel(S, p, x).known = true; G.rel(S, x, p).attr = 90; G.rel(S, x, p).aff = 60; S.vice.known[x.id] = { k: 1, d: 30 }; S.vice.wrongs[x.id] = { t: 'x', d: 32 }; for (const id of SPITE.filter(a => ACTIONS[a].who)) { assert.equal(G.fits(S, id, x.id), false, `${id} ${x.name} ${G.age(S, x)} ${F.isKin(p, x)}`); assert.ok(G.reason(S, id, x.id)); } R.addFoe(S, x, 'x'); } assert.equal(S.vice.foes.length, 0);
    S.vice.wrongs[w.id] = { t: 'x', d: 32 }; S.vice.known[w.id] = { k: 1, d: 30 }; for (const id of SPITE.filter(a => ACTIONS[a].who && a !== 'phone')) assert.equal(G.fits(S, id, w.id), false, id); const mate = q; mate.livesWith = p.id; if (F.lives(S, mate)) for (const id of ['revSmall', 'revNasty', 'revFar', 'blackmail']) assert.equal(G.fits(S, id, mate.id), false);
    G.rel(S, p, q).known = false; for (const id of SPITE.filter(a => ACTIONS[a].who)) assert.equal(G.fits(S, id, q.id), false); }
});
test('they only open up when there\'s a real reason', () => {
  const { S, p, w, q } = scene(3, 'rumorTrue'); S.vice.known = {}; assert.equal(G.fits(S, 'blackmail', q.id), false); assert.equal(G.fits(S, 'rumorTrue', q.id), false); assert.ok(G.fits(S, 'rumorFalse', q.id)); S.vice.wrongs = {}; for (const id of ['revSmall', 'revNasty', 'revFar']) assert.equal(G.fits(S, id, q.id), false); R.wronged(S, q, 'x'); assert.ok(G.fits(S, 'revFar', q.id)); S.day += 50; assert.equal(G.fits(S, 'revFar', q.id), false);
  S.drunk = 25; assert.match(G.reason(S, 'affairQuiet', q.id), /sober/); S.drunk = 0; q.into = []; assert.equal(G.fits(S, 'affairQuiet', q.id), false); q.into = ['she', 'he', 'they']; G.rel(S, q, p).attr = 5; assert.match(G.reason(S, 'affairOpen', q.id), /isn't interested/); G.split(S, p, w); assert.equal(G.fits(S, 'affairQuiet', q.id), false); q.job = null; assert.equal(G.fits(S, 'sabotage', q.id), false);
  let n = 0; for (let i = 1; i < 400; i++) { const { S: X, q: o } = scene(i % 40 + 1, 'rumorTrue'); X.vice.known = {}; X.rng = i * 7919; G.social(X, G.me(X), o, i % 2 ? 'deep' : 'gossip'); for (const id in X.vice.known) { n++; assert.ok(G.rel(X, G.me(X), G.P(X, id)).known); assert.ok(X.log.some(l => /You know it now/.test(l.t))); } } assert.ok(n > 8, `secrets learned ${n}`);
});
test('careful and careless are different', () => {
  const run = id => { const { S, q } = scene(5, id); perform(S, id, q.id, { odds: 1 }); assert.equal(S.affair, q.id); const a = S.suspicion; S.outcome = null; S.pending = []; G.endDay?.(S); return [a, S]; }; const [a, A] = run('affairQuiet'), [b, B] = run('affairOpen'); assert.ok(a < b); assert.equal(A.vice.careful, A.affair); assert.equal(B.vice.careful, null); assert.ok(G.oddsOf(A, 'affairQuiet', A.affair).p > G.oddsOf(A, 'affairOpen', A.affair).p); assert.ok(ACTIONS.affairQuiet.mins > ACTIONS.affairOpen.mins && ACTIONS.affairQuiet.cost && !ACTIONS.affairOpen.cost);
  const { S, q } = scene(5, 'affairQuiet'); S.vice.careful = null; S.affair = q.id; perform(S, 'affairEnd', q.id); assert.equal(S.affair, null);
});
test('sabotage helps with the promotion and never sacks the rival; blackmail gets harder', () => {
  const { S, q, p } = scene(7, 'sabotage'), pf = p.job.perf, d = p.job.days; S.arcs.rival = { who: q.id, st: 'x', next: 99, v: { h: 20, job: 'office', why: 'greedy' } }; q.job.perf = 15; perform(S, 'sabotage', q.id, { odds: 1 }); assert.ok(p.job.perf > pf && p.job.days > d); assert.ok(q.job, 'still has a job'); assert.ok(S.arcs.rival.v.edge > 0);
  const X = scene(7, 'blackmail'), o = []; for (let i = 0; i < 3; i++) { X.q.money = 300; o.push(G.oddsOf(X.S, 'blackmail', X.q.id).p); perform(X.S, 'blackmail', X.q.id, { odds: 1 }); X.S.outcome = null; assert.match(G.reason(X.S, 'blackmail', X.q.id), /few days ago/); X.S.day += 4; } assert.ok(o[0] > o[1] && o[1] > o[2]); assert.ok(X.S.sched.some(e => e.id === 'bmEnd')); assert.ok(G.brewing(X.S).some(b => /desperate/.test(b.t)));
});
test('smashing things: relief, a bill, and everyone hears it', () => {
  const { S, p, w } = scene(6, 'smashBig'), k = F.makeChild(S, { a: p, b: w, pro: 'he', name: 'Kit', years: 9, livesWith: p.id }); F.settle(S, k); k.where = 'home'; k.act = null; p.stress = 80; const a = G.rel(S, w, p).aff, s = k.stress, h = [w.health, k.health]; perform(S, 'smashBig'); assert.ok(p.stress < 60); assert.ok(G.rel(S, w, p).aff < a); assert.ok(k.stress > s); assert.deepEqual([w.health, k.health], h, 'nobody is touched'); assert.match(S.outcome.text, /\$90/); assert.match(S.outcome.text, /Kit/);
  for (let i = 0; i < 2; i++) { S.day++; S.outcome = null; w.where = 'home'; perform(S, 'smashSmall'); } assert.ok(S.sched.some(e => e.id === 'smashTalk'));
});
test('it comes back, it says why, and being kind first stops it', () => {
  const kinds = new Set(); let let_go = 0;
  for (let i = 1; i < 120; i++) { const { S, p, q } = scene(i % 30 + 1, 'rumorTrue'); S.rng = i * 7919; if (i % 2) S.affair = q.id === S.affair ? null : stranger(S)[1]?.id || null; if (i % 5 === 0) S.record = true; perform(S, 'rumorFalse', q.id, { odds: 0 }); assert.equal(S.vice.foes.length, 1); assert.ok(G.brewing(S).some(b => b.t.includes('hasn\'t forgotten'))); S.outcome = null; S.pending = []; G.rel(S, q, p).aff = i % 6 ? -20 : 40; S.day += 10; R.grudgeNight(S); assert.equal(S.vice.foes.length, 0); if (i % 6 === 0) { let_go++; assert.equal(S.pending.length, 0); continue; } assert.equal(S.pending.length, 1); G.pump(S); if (!S.event) continue; kinds.add(S.event.id); assert.match(G.viewEvent(S).because, /You told everyone that/); }
  assert.deepEqual([...kinds].sort(), ['cbDoor', 'cbJob', 'cbTalk']); assert.ok(let_go);
});
test('every event reads properly, works, and is booked', () => {
  const want = Object.entries(GRUDGE_EVENTS).flatMap(([id, e]) => e.choices.map((_, i) => `${id}/${i}`)), seen = new Set();
  for (const [id, d] of Object.entries(GRUDGE_EVENTS)) for (let i = 0; i < d.choices.length; i++) for (let seed = 1; seed <= 36; seed++) {
    const { S, p, q: x, w } = scene(seed, 'rumorTrue'), q = ['phoneOdd', 'phoneReal', 'smashTalk'].includes(id) ? w : x; if (seed % 4 === 0) G.rel(S, q, p).aff = 0; S.vice.black[q.id] = { n: 2, got: 130 }; S.affair = stranger(S)[1]?.id || null; p.job.bluff = 1; if (seed % 9 === 0) S.record = true; p.money = seed % 5 ? 500 : 15; if (seed % 3 === 0) { const k = F.makeChild(S, { a: p, b: w, pro: 'he', name: 'Kit', years: 9, livesWith: p.id }); F.settle(S, k); } zero(S);
    const k = R.myDirt(S); G.trigger(S, id, id === 'yourLamp' ? null : q.id, { why: `wrecked ${q.name}'s work`, k: k[seed % k.length] }); G.pump(S); assert.equal(S.event?.id, id); const v = G.viewEvent(S); assert.doesNotMatch(JSON.stringify([v.title, v.text, v.because, v.choices.map(c => [c.label, c.hint, c.off || ''])]), BAD, id); assert.ok(v.because && v.who); assert.ok(v.choices.some(c => !c.off)); if (id === 'yourLamp') assert.ok(G.wrongOf(S, v.who));
    const c = v.choices.find(c => c.i === i); if (!c || c.off) continue; const before = net(S); G.resolve(S, i); seen.add(`${id}/${i}`); assert.equal(S.dead, null); const t = S.outcome.text; assert.ok(t && !BAD.test(t), t); honest(S, before, `${c.label} ${t}`, `${id}/${i}`); if (S.skip) assert.equal(+c.hint.match(/(\d+) days/)[1], S.skip.n); const T = JSON.parse(JSON.stringify(S)); G.dismiss(S); G.dismiss(T); assert.deepEqual(JSON.parse(JSON.stringify(T)), JSON.parse(JSON.stringify(S)));
  }
  assert.deepEqual(want.filter(x => !seen.has(x)), []);
});
test('real wrongs are remembered, and only those', () => {
  for (const [id, real] of [['cryptoLose', 1], ['rumor', 1], ['cheatedOn', 1], ['gossipBack', 0]]) { const { S, q, w } = scene(4, 'rumorTrue'); S.vice.wrongs = {}; const who = id === 'cheatedOn' ? w : q; G.trigger(S, id, who.id); G.pump(S); if (S.event) assert.equal(!!S.vice.wrongs[who.id], !!real, id); else assert.ok(!real, id); }
  let n = 0; for (let i = 1; i < 30; i++) { const S = fresh(i); G.trigger(S, 'breakin'); G.pump(S); n += S.sched.some(e => e.id === 'yourLamp'); } assert.ok(n > 5 && n < 25);
});
test('a save from the last version opens, and a new person carries none of it', () => {
  const { S, q, w } = scene(4, 'rumorTrue'); R.addFoe(S, q, 'x'); S.vice.black[q.id] = { n: 1, got: 5 }; const T = structuredClone(S); G.die(T, 'x', 'y'); assert.ok(F.continueAs(T, w.id)); assert.deepEqual(T.vice, V.freshVice());
  const old = fresh(7); old.vice = { up: 2, down: 0, calmDay: null, plan: null, barred: 0, did: [], told: null }; G.upgrade(old); assert.equal(old.vice.up, 2); assert.deepEqual(old.vice.foes, []); assert.deepEqual(old.vice.known, {});
});
