import test from 'node:test'; import assert from 'node:assert/strict';
import * as G from '../js/sim.js'; import { EVENTS } from '../js/events.js'; import { PLACE_EVENTS } from '../js/place-events.js'; import { enterVenue, setUp } from '../js/places.js'; import { goalNight } from '../js/goals.js'; import { VENUES, VENUE_ACTS, ACTIONS, HOMES, GOALS, JOBS } from '../js/data.js'; import { play } from './bot.mjs';
const BAD = /undefined|NaN|\[object|null/;
function fresh(seed = 5) { const S = G.newGame({ name: 'T', look: { skin: '#e8b48c', hair: '#2a1d1a', style: 'bob', shirt: '#2f6fd6' }, traits: ['hothead', 'romantic'], body: 'carry', seed }); S.day = 12; S.rentDay = 30; S.event = null; S.pending = []; return S; }
function out(seed, id) { const S = fresh(seed); G.setPlan(S, { focus: 'rest', sick: true }); S.blocks = []; S.troubleAt = []; S.minute = 1080; G.me(S).money = 500; enterVenue(S, id); return S; }
const quiet = S => { S.event = S.outcome = null; S.pending = []; };

test('a planned trip gets you there, among people, and home again', () => {
  for (const id of Object.keys(VENUES)) for (let seed = 1; seed <= 6; seed++) {
    const S = fresh(seed); assert.equal(G.placeBlocked(S, id), null); G.setPlan(S, { focus: 'out', arg: id }); S.troubleAt = []; let there = 0, met = 0;
    for (let i = 0; i < 1400 && S.phase === 'day'; i++) { G.step(S); quiet(S); if (S.at) { there++; met = Math.max(met, G.present(S).length); assert.equal(S.at, id); } }
    assert.ok(there > 40, `${id}: only there ${there} min`); assert.ok(met >= 2, 'people are there'); assert.equal(S.at, null); assert.equal(G.me(S).where, 'home'); assert.ok(!Object.values(S.people).some(q => q.where === 'venue'), 'nobody is left behind');
  }
});
test('every job leaves room for at least one place', () => { for (const j of Object.keys(JOBS)) { const S = fresh(3), p = G.me(S); p.money = 200; p.job = { id: j, perf: 50, level: 0, days: 0 }; assert.ok(Object.keys(VENUES).some(v => !G.placeBlocked(S, v)), j); } });
test('everything you can do in a place works, and home things don\'t', () => {
  for (const [id, v] of Object.entries(VENUES)) { assert.ok(Object.keys(v.objs).every(o => VENUE_ACTS[o])); for (const a of v.acts) { const S = out(4, id), p = G.me(S); assert.ok(v.objs[ACTIONS[a].obj], a); p.acts = {}; p.act = null; S.wants = [{ act: a, text: 'Do it' }]; assert.equal(G.enqueue(S, a), true, a); let ok = false; for (let i = 0; i < 300 && !ok; i++) { G.step(S); quiet(S); ok = !!p.acts[a]; } assert.ok(ok, a); } const S = out(4, id); assert.ok(G.reason(S, 'cook')); assert.ok(G.reason(S, 'adopt')); }
});
test('you can meet someone, and introduce two people', () => {
  const S = out(7, 'bar'), p = G.me(S), q = G.present(S).find(x => !G.rel(S, p, x).known); assert.ok(G.reason(S, 'flirt', q.id)); assert.equal(G.reason(S, 'introduce', q.id), null); G.enqueue(S, 'introduce', { who: q.id }); for (let i = 0; i < 200 && !G.rel(S, p, q).known; i++) { G.step(S); quiet(S); } assert.ok(G.rel(S, p, q).known && G.rel(S, q, p).known);
  const [a, b] = G.others(S).filter(x => G.rel(S, p, x).known && x !== q); setUp(S, p, a, b); assert.ok(G.rel(S, a, b).known); G.rel(S, a, b).aff = 40; assert.ok(G.ties(S, a).some(t => t.includes(b.name)));
});
test('every choice of every event out in the world reads properly', () => {
  let n = 0; const seen = new Set(); for (const id of Object.keys(PLACE_EVENTS)) for (let seed = 1; seed <= 20; seed++) for (let i = 0; i < 3; i++) {
    const at = PLACE_EVENTS[id].at === 'any' ? 'bar' : PLACE_EVENTS[id].at || 'gym', S = out(seed, at), p = G.me(S), q = G.present(S)[0], w = G.others(S).find(x => x.where !== 'venue'); p.money = seed % 2 ? 400 : 20; p.skills.charm = p.skills.fitness = seed * 4; G.rel(S, p, q).known = true; if (id === 'spotted' || seed % 3 === 0) { G.setPartner(S, p, w); S.suspicion = 40; }
    G.setGoal(S, Object.keys(GOALS)[seed % 6]); if (id === 'goalDone') S.goal.done = true; const data = id === 'setupResult' ? { other: w.id, good: seed % 2 === 0 } : null; if (data) { q.partner = w.partner = null; }
    S.pending = []; G.trigger(S, id, PLACE_EVENTS[id].who || data ? q.id : null, data); G.pump(S); if (S.event?.id !== id) continue; const v = G.viewEvent(S); assert.doesNotMatch(JSON.stringify([v.title, v.text, v.because, v.choices.map(c => c.label)]), BAD, id); assert.ok(v.choices.some(c => !c.off), id + ' has a way out'); const c = v.choices.find(c => c.i === i); if (!c || c.off) continue; G.resolve(S, i); assert.ok(S.outcome.text && !BAD.test(S.outcome.text), id); seen.add(id); n++;
  } assert.deepEqual(Object.keys(PLACE_EVENTS).filter(k => !seen.has(k)), []); assert.ok(n > 300);
});
test('homes: paid for, lived in, and lost', () => {
  const S = fresh(6), p = G.me(S); p.money = 900; p.job = null; assert.ok(G.homeReason(S, 'house'), 'needs a job'); p.job = { id: 'dish', perf: 50, level: 0, days: 0 }; assert.equal(G.homeReason(S, 'house'), null); G.moveTo(S, 'house'); assert.equal(S.home, 'house'); assert.equal(p.money, 0); assert.equal(S.rent, HOMES.house.rent); assert.ok(!G.roommate(S), 'the roommate stays behind'); assert.ok(G.homeReason(S, 'loft'));
  p.money = 250; G.trigger(S, 'evicted'); G.pump(S); assert.ok(G.viewEvent(S).choices.some(c => c.i === 0)); G.resolve(S, 0); assert.equal(S.home, 'apartment');
});
test('goals: progress is real, finishing counts, quitting costs', () => {
  const S = fresh(8), p = G.me(S); G.setGoal(S, 'rich'); p.money = 1500; assert.ok(Math.abs(G.progress(S).pct - .5) < .01); p.money = 3100; goalNight(S); assert.ok(S.goal.done); assert.ok(S.pending.some(e => e.id === 'goalDone')); assert.match(G.epitaph(S), /and did/);
  const T = fresh(8); G.setGoal(T, 'loved'); T.day += 3; const st = G.me(T).stress; G.setGoal(T, 'top'); assert.ok(G.me(T).stress > st); assert.ok(T.story.some(s => /Gave up/.test(s.t))); for (const g of Object.keys(GOALS)) assert.doesNotMatch(JSON.stringify(G.progress(T, g)), BAD);
});
test('a life saved before places existed still plays', () => { const S = fresh(9); for (const k of ['goal', 'goalsDone', 'loveDays', 'at', 'regulars', 'legacy']) delete S[k]; const T = G.upgrade(JSON.parse(JSON.stringify(S))); assert.equal(T.goal, null); G.setGoal(T, 'rich'); G.setPlan(T, { focus: 'out', arg: 'gym' }); for (let i = 0; i < 1300 && T.phase === 'day'; i++) { G.step(T); quiet(T); } assert.equal(T.phase, 'night'); });
test('generations with places, homes and goals', () => { for (let i = 300; i < 306; i++) play(i, i % 2 ? 'random' : 'sensible', 160, null, true); });
