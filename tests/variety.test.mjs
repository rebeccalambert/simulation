// Temptations, chapters, twists, and not seeing the same thing over and over.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as G from '../js/sim.js'; import * as F from '../js/family.js'; import { EVENTS } from '../js/events.js'; import { TEMPTATIONS } from '../js/temptations.js'; import { CHAPTER_EVENTS } from '../js/chapter-events.js'; import { VARIANTS, VARIANT_EXTRAS } from '../js/variants.js'; import { TWISTS, is } from '../js/twists.js'; import { FOCUS, JOBS } from '../js/data.js'; import { play } from './bot.mjs';
const BAD = /undefined|NaN|\[object|null|  /, traits = [['hothead', 'romantic'], ['lazy', 'loyal'], ['reckless', 'jealous'], ['anxious', 'ambitious']];
const fresh = (seed = 5) => { const S = G.newGame({ name: 'T', look: { skin: '#e8b48c', hair: '#2a1d1a', style: 'bob', shirt: '#2f6fd6' }, traits: traits[seed % 4], seed, body: seed % 2 ? 'carry' : 'sire' }); G.setGoal(S, 'none'); S.event = null; S.pending = []; return S; };
const NEW = { ...TEMPTATIONS, ...CHAPTER_EVENTS, ...VARIANT_EXTRAS };
const claims = (S, id, t, before) => { // "It's $45", "the other $90": the amounts we say are amounts that moved
  const moved = new Set([G.me(S).money - before.money, S.debt - before.debt, G.me(S).money - S.debt - before.money + before.debt].map(Math.abs)); return { said: [...t.matchAll(/\$(\d+)/g)].map(m => +m[1]), moved };
};
function stage(seed, id, v = 0) {
  const S = fresh(seed); S.day = 24 + seed % 7 * 10; S.seen = {}; G.setPlan(S, { focus: 'rest' }); const p = G.me(S), qs = G.others(S), q = qs[seed % qs.length], o = qs[(seed + 1) % qs.length];
  p.money = seed % 3 ? 900 : 30; p.needs.energy = seed % 2 ? 15 : 70; p.health = seed % 4 ? 85 : 30; p.habit = seed % 2 ? 50 : 10; p.skills.smarts = p.skills.charm = p.skills.fitness = seed * 4; p.job = { id: ['office', 'dish', 'nurse'][seed % 3], perf: seed % 2 ? 75 : 40, level: seed % 3, days: 9 }; S.debt = 300;
  if (seed % 5) { G.setPartner(S, p, q); if (id === 'dullMarriage' || id === 'appMatch' || seed % 2) { p.spouse = q.id; q.spouse = p.id; } if (seed % 4 === 1) S.affair = o.id; }
  for (const x of qs) { G.rel(S, x, p).aff = seed % 2 ? 40 : -30; if (seed % 2 === 0) G.rel(S, x, p).mem.unshift({ d: 1, t: 'the soup', w: -9 }); }
  Object.assign(S.chain, { books: 350, app: 1, drawer: true, tattoo: 'Bo', pills: seed % 5, lump: seed % 2 });
  if (id === 'cvFound') p.job.fake = true; if (/^quit(Offer|Regret)$/.test(id)) p.job = null;
  if (['dullMarriage', 'appMatch'].includes(id) && !p.spouse) { G.setPartner(S, p, q); p.spouse = q.id; q.spouse = p.id; }
  const who = id === 'callEx' || id === 'exMorning' || (id === 'tempted') ? o : q; if (id === 'callEx') o.ex = true; if (id === 'tempted' || id === 'suspicionBoils') { if (!p.partner) G.setPartner(S, p, q); if (id === 'tempted') S.affair = null; S.suspicion = 60; }
  S.pending = []; S.sched = []; G.trigger(S, id, who.id, { amt: 180, id: 'office', level: 1, n: 2 + seed % 5 }); if (id === 'checkupLate') S.chain.checked = false;
  if (EVENTS[id].alts) { const n = EVENTS[id].alts.length + 1; S.salt = 0; S.seen[id] = v + n * 3; } G.pump(S); return { S, p, q: who };
}
test('every new event, version and choice reads properly, works, and tells the truth about money', () => {
  const seen = new Set(), want = []; let n = 0;
  const jobs = [...Object.keys(NEW).map(id => [id, 0, NEW[id].choices]), ...Object.entries(VARIANTS).flatMap(([id, a]) => a.map((x, i) => [id, i + 1, x.choices || EVENTS[id].choices]))];
  for (const [id, v, ch] of jobs) for (let i = 0; i < ch.length; i++) { want.push(`${id}.${v}/${i}`); for (let seed = 1; seed <= 24; seed++) {
    const { S, p, q } = stage(seed, id, v); if (S.event?.id !== id) continue; if (v) assert.equal(S.event.v, v); if (id === 'machineLetter') S.event.data.amt = 125;
    const w = G.viewEvent(S), txt = JSON.stringify([w.title, w.text, w.because || '', w.choices.map(c => [c.label, c.hint])]); assert.doesNotMatch(txt, BAD, id); assert.ok(w.title && w.text && w.choices.some(c => !c.off), id); if (!CHAPTER_EVENTS.chapter || id !== 'chapter') assert.ok(w.because, id);
    const c = w.choices.find(c => c.i === i); if (!c || c.off) continue; const before = { money: p.money, debt: S.debt + S.shark }, shark = S.shark; G.resolve(S, i); n++; seen.add(`${id}.${v}/${i}`);
    if (S.dead) { assert.match(c.hint, /might not|could die|could be the one/i, `${id}/${i} can kill you, so it says so`); continue; }
    const t = S.outcome.text; assert.ok(t && !BAD.test(t), `${id}.${v}/${i}: ${t}`); assert.ok(p.money >= 0 && S.debt >= 0 && Number.isInteger(p.money) && Number.isInteger(S.debt), id);
    const net = p.money - S.debt - S.shark - (before.money - before.debt), said = [...`${c.label} ${t}`.matchAll(/\$(\d+)/g)].map(m => +m[1]), wage = /a shift/.test(t);
    if (net && !wage && !S.ledger.some(l => l.t === 'x')) assert.ok(said.length === 0 || said.includes(Math.abs(net)) || said.some(a => said.some(b => a + b === Math.abs(net) || Math.abs(a - b) === Math.abs(net))) || /\$/.test(w.text + c.hint), `${id}.${v}/${i} moved ${net}, says ${said}: ${c.label} | ${t}`);
    if (net < -20) assert.ok(/\$|Go on Thursday|three|cab|fish/.test(c.label + c.hint + w.text + t), `${id}/${i} costs ${-net} and never says so`);
  } }
  assert.deepEqual(want.filter(x => !seen.has(x)), []); assert.ok(n > 3000, String(n));
});
test('every bad idea warns you first, and what is coming shows under Trouble', () => {
  for (const [id, e] of Object.entries(TEMPTATIONS)) for (const c of e.choices) if (c.bad && id !== 'skipFound' && id !== 'exMorning' && id !== 'audit') assert.ok(c.hint, `${id}: ${typeof c.label === 'string' ? c.label : ''}`);
  const S = fresh(3); Object.assign(S.chain, { pills: 3, books: 350, drawer: true }); G.me(S).job = { id: 'office', perf: 50, level: 0, days: 0, fake: true }; const t = G.brewing(S).map(b => b.t).join('|'); for (const x of ['pills', 'numbers at work', 'résumé', 'envelope']) assert.ok(t.includes(x), x);
});
test('nobody is tempted by family, or by anyone too young', () => {
  for (let i = 1; i <= 12; i++) play(900 + i, i % 2 ? 'random' : 'sensible', 150, S => { const e = S.event; if (!e || !['tempted', 'callEx', 'exMorning'].includes(e.id) || e.ok) return; e.ok = 1; const p = G.me(S), q = G.P(S, e.who); assert.ok(!F.isKin(p, q) && G.age(S, q) >= 18 && G.age(S, p) >= 18); });
});
test('chapters start once each, on time, and carry over to the next life', () => {
  const marks = {}; let S0; for (let i = 0; i < 8; i++) { const got = []; play(300 + i, 'sensible', 170, S => { S0 = S; const e = S.event; if (e?.id === 'chapter' && !e.t) { e.t = 1; got.push(`${S.playerId}:${e.data.n}`); assert.equal(Math.min(6, Math.floor(G.age(S, G.me(S)) / 10)), e.data.n); } }, true); assert.equal(new Set(got).size, got.length, got.join()); for (const g of got) marks[g.split(':')[1]] = 1; }
  assert.deepEqual(Object.keys(marks), ['2', '3', '4', '5', '6']);
  const S = fresh(4); S.lean = 'wild'; S.chain.books = 350; S.seen = { loanAsk: 9 }; S.pastTwists = ['heat']; const q = G.others(S)[0]; F.marry(S, q); G.die(S, 'x', 'y'); assert.ok(G.continueAs(S, q.id)); assert.equal(S.lean, null); assert.ok(!S.chain.books); assert.equal(S.chapter, Math.max(1, Math.floor(G.age(S, q) / 10))); assert.equal(S.seen.loanAsk, 4); assert.ok(!S.pending.some(e => e.id === 'chapter'));
});
test('events for one age stay in that age', () => { for (let i = 0; i < 10; i++) play(500 + i, i % 2 ? 'random' : 'sensible', 160, S => { const a = CHAPTER_EVENTS[S.event?.id]?.ages; if (a && !S.outcome) { const y = G.age(S, G.me(S)); assert.ok(y >= a[0] && y <= a[1], `${S.event.id} at ${y}`); } }); });
const day = (id, plan, setup = () => {}, seed = 5) => { const S = fresh(seed), p = G.me(S); S.day = 9; S.rentDay = 99; p.money = 500; S.debt = 0; p.needs = { hunger: 90, energy: 95, fun: 60, social: 60 }; p.stress = 20; S.ledger = []; S.mark = p.money - S.debt - S.shark; if (id) { const d = TWISTS[id].d; setup(S); S.twist = { id, d: S.day, text: typeof d === 'function' ? d(S) : d }; } else setup(S); S.troubleAt = []; S.wants = []; const o = G.focusOptions(S); G.setPlan(S, plan); let cash = p.money; for (let g = 0; g < 3000 && S.phase === 'day'; g++) { S.event = S.outcome = null; S.pending = []; S.troubleAt = []; G.step(S); } return { S, p, o: Object.fromEntries(o.map(x => [x.id, x])), cash, line: t => S.report?.bills.find(b => b.t === t)?.n || 0 }; };
test('a twist does what it says, for one day', () => {
  const dish = S => { G.me(S).job = { id: 'office', perf: 50, level: 0, days: 0 }; }, none = S => { G.me(S).job = null; };
  assert.equal(day('double', { focus: 'rest' }, dish).line('Work'), 1.5 * day(null, { focus: 'rest' }, dish).line('Work'));
  const h = day('order', { focus: 'hustle' }, none).line('Side work'), h0 = day(null, { focus: 'hustle' }, none).line('Side work'); assert.ok(h >= h0 + 34, `${h} ${h0}`);
  assert.equal(day('openday', { focus: 'class' }, none).line('Night class'), 0); assert.equal(day(null, { focus: 'class' }, none).line('Night class'), -40);
  assert.equal(day('openday', { focus: 'class' }, S => { none(S); G.me(S).money = 0; }).p.credits, 1);
  assert.equal(day('power', { focus: 'rest' }).o.hustle.blocked, 'No power'); assert.equal(day('storm', { focus: 'rest' }).o.out.blocked, 'Everything\'s shut'); assert.equal(day('strike', { focus: 'rest' }).o.out.blocked, 'No buses');
  for (const id of ['strike', 'bossaway']) assert.ok(day(id, { focus: 'rest', sick: true }, dish).p.job.perf >= 50, id); assert.equal(day(null, { focus: 'rest', sick: true }, dish).p.job.perf, 41);
  const who = S => G.others(S)[0].id, S1 = fresh(5), arg = who(S1); for (const id of ['power', 'street']) { const r = day(id, { focus: 'person', arg }, none); assert.ok(!r.S.report.bills.some(b => /Evening with/.test(b.t)), id); } assert.ok(day(null, { focus: 'person', arg }, none).S.report.bills.some(b => /Evening with/.test(b.t) && b.n === -30));
  const sm = id => day(id, { focus: 'practice', arg: 'smarts' }, none).p.skills.smarts; assert.ok(sm('sharp') > sm(null) + 1);
  const perf = (id, focus = 'work') => day(id, { focus }, dish).p.job.perf; assert.ok(perf('visit') > perf(null) + 4); assert.ok(perf('bossaway') < perf(null) - 4);
  const S = fresh(6); G.me(S).job = null; S.twist = { id: 'fair', d: S.day, text: '' }; const a = G.jobOdds(S, 'warehouse'); S.twist = null; assert.ok(a > G.jobOdds(S, 'warehouse') + .1);
  assert.ok(day('drinks', { focus: 'out', arg: 'bar' }, dish).p.job.perf > day(null, { focus: 'out', arg: 'bar' }, dish).p.job.perf + 5); assert.equal(day('drinks', { focus: 'out', arg: 'bar' }, dish).line('Go to The Wet Sock (bar)'), 0);
  assert.ok(day('bug', { focus: 'out', arg: 'gym' }, none).p.health < day(null, { focus: 'out', arg: 'gym' }, none).p.health - 8);
  const wed = S => { none(S); const q = G.others(S)[0]; F.marry(S, q); G.rel(S, q, G.me(S)).aff = 60; }; const forgot = day('anniv', { focus: 'rest' }, wed), kept = day('anniv', { focus: 'person', arg }, wed); const m = r => G.rel(r.S, arg, r.p).mem.some(x => /anniversary/.test(x.t)); assert.ok(m(forgot)); assert.ok(!m(kept));
  const r = day('heat', { focus: 'rest' }).S; G.nextDay(r); assert.ok(!r.twist || (r.twist.d === r.day && r.twist.id !== 'heat') || r.pastTwists[0] === r.twist.id); assert.ok(!is(r, 'heat') || r.twist.d === r.day);
  for (const [id, t] of Object.entries(TWISTS)) { assert.ok(t.t && t.d, id); for (const k of Object.keys({ ...t.notes, ...t.focusOff })) assert.ok(FOCUS[k], `${id} ${k}`); }
});
test('about a third of mornings have a twist, never the same one twice in a row, and all of them turn up', () => {
  const seen = {}; let days = 0, n = 0; for (let i = 0; i < 14; i++) { let last = 0, prev = null; play(700 + i, 'sensible', 140, S => { if (S.day === last || S.phase !== 'morning') return; last = S.day; days++; const t = G.twist(S); if (t) { n++; assert.notEqual(S.twist.id, prev); prev = S.twist.id; seen[prev] = 1; assert.ok(t.t && t.d && !BAD.test(t.d), t.d); } }); }
  assert.ok(n / days > .27 && n / days < .42, String(n / days)); assert.deepEqual(Object.keys(TWISTS).filter(k => !seen[k]), []);
});
test('things you have seen get rare, and come back told differently', () => {
  const top = {}; let mid = 0, again = 0; const N = 16;
  for (let i = 0; i < N; i++) { const seen = {}; let last = null, v = {}; play(100 + i, 'sensible', 130, S => { const e = S.event; if (!e || e === last) return; last = e; seen[e.id] = (seen[e.id] || 0) + 1; top[e.id] = (top[e.id] || 0) + 1; if (EVENTS[e.id].alts) { assert.notEqual(v[e.id], e.v, e.id); v[e.id] = e.v; } const a = G.age(S, G.me(S)); if (a >= 30 && a <= 55) { mid++; if (seen[e.id] >= 3) again++; } }); }
  for (const id of ['loanAsk', 'crypto', 'wallet', 'rumor', 'package', 'tempted']) assert.ok((top[id] || 0) / N < 5, `${id} ${top[id] / N}`); assert.ok(again / mid < .35, String(again / mid));
});
test('a life with all of this in it reloads the same, and an older save picks it up', () => {
  const run = reload => { let S = fresh(11); S.day = 40; S.chapter = 3; for (let d = 0; d < 6; d++) for (let g = 0; g < 5000; g++) { if (reload && g % 89 === 0) S = JSON.parse(JSON.stringify(S)); S.pops = []; if (S.dead) break; if (S.outcome) G.dismiss(S); else if (S.event) G.resolve(S, G.viewEvent(S).choices.find(c => !c.off).i); else if (S.phase === 'morning') G.setPlan(S, { focus: 'rest' }); else if (S.phase === 'night') { G.nextDay(S); break; } else G.step(S); } return JSON.stringify(S); }; assert.equal(run(true), run(false));
  const S = fresh(12); S.day = 50; for (const k of ['twist', 'pastTwists', 'chapter', 'lean', 'salt', 'seen']) delete S[k]; S.pending = []; G.upgrade(S); assert.equal(S.chapter, 4); G.nextDay(S); assert.ok(!S.pending.some(e => e.id === 'chapter') && S.event?.id !== 'chapter');
});
