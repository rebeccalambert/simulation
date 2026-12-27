import test from 'node:test'; import assert from 'node:assert/strict';
import * as G from '../js/sim.js'; import { EVENTS } from '../js/events.js'; import { ACTIONS, JOBS, HOMES, OBJ_ACTS, SOCIALS } from '../js/data.js'; import { PLACE_EVENTS } from '../js/place-events.js'; import { FAMILY_EVENTS } from '../js/family-events.js'; import { TEMPTATIONS } from '../js/temptations.js'; import { CHAPTER_EVENTS } from '../js/chapter-events.js'; import { VARIANT_EXTRAS } from '../js/variants.js'; import { play } from './bot.mjs';
const fresh = (seed = 5, traits = ['hothead', 'romantic']) => G.newGame({ name: 'T', look: { skin: '#e8b48c', hair: '#2a1d1a', style: 'bob', shirt: '#2f6fd6' }, traits, seed });
const BAD = /undefined|NaN|\[object|null/;

test('every choice of every event works and reads properly', () => {
  let n = 0;
  for (const id of Object.keys(EVENTS).filter(k => !FAMILY_EVENTS[k] && !PLACE_EVENTS[k] && !TEMPTATIONS[k] && !CHAPTER_EVENTS[k] && !VARIANT_EXTRAS[k])) for (let seed = 1; seed <= 14; seed++) for (const home of ['apartment', 'motel']) for (let i = 0; i < EVENTS[id].choices.length; i++) {
    const S = fresh(seed); S.day = 12; S.pending = []; S.event = null; G.setPlan(S, { focus: 'rest' }); const p = G.me(S), qs = G.others(S), mate = G.roommate(S), q = qs[seed % qs.length], other = qs[(seed + 1) % qs.length];
    p.money = seed % 2 ? 900 : 30; p.needs.energy = 20; p.health = seed % 3 ? 80 : 20; p.habit = 60; S.shark = 200; S.sharkDay = 12; S.debt = 950; S.broken = 'sink'; S.chain.mother = 1; S.heat = 40; p.partner = q.id; q.partner = p.id; S.affair = other.id; S.suspicion = 60;
    if (home === 'motel') G.moveHome(S, 'motel');
    const who = ['roomieShort', 'party', 'milk'].includes(id) ? (mate) : id === 'affairPush' ? other : id === 'tempted' ? other : q; if (id === 'tempted') S.affair = null;
    S.pending = []; G.trigger(S, id, who.id, { via: other.name, amt: 90, cause: 'x' }); G.pump(S); if (!S.event) continue;
    const v = G.viewEvent(S); assert.ok(v.title && v.text && v.choices.length, id); assert.doesNotMatch(JSON.stringify([v.title, v.text, v.choices.map(c => c.label)]), BAD, id); assert.ok(v.choices.some(c => !c.off), id + ' always has a way out');
    const c = v.choices.find(c => c.i === i); if (!c || c.off) continue; G.resolve(S, i); n++;
    assert.ok(S.dead || (S.outcome.text && !BAD.test(S.outcome.text)), `${id}/${i}: ${S.outcome?.text}`); for (const k of ['money', 'health', 'stress', 'habit']) assert.ok(Number.isFinite(p[k]) && p[k] >= 0, `${id}/${i} ${k}=${p[k]}`); assert.ok(Number.isFinite(S.debt) && S.debt >= 0 && S.shark >= 0);
  }
  assert.ok(n > 1500, 'ran ' + n);
});
test('every action and conversation can be finished, in every home', () => {
  for (const home of ['apartment', 'motel', 'house', 'loft']) for (const id of [...Object.values(OBJ_ACTS).flat(), ...Object.keys(SOCIALS)]) {
    if (['apply', 'sleep', 'introduce', 'setup'].includes(id) || (id === 'adopt' && home === 'motel') || (SOCIALS[id]?.kid && !SOCIALS[id].any)) continue; const S = fresh(3); if (home !== 'apartment') G.moveHome(S, home); S.event = null; S.pending = []; G.setPlan(S, { focus: 'rest', sick: true }); S.blocks = []; S.troubleAt = []; const p = G.me(S); p.money = 500; p.habit = 40; G.hb(p).smoke = 40; S.broken = 'sink'; S.minute = ['clinic', 'adopt'].includes(id) ? 800 : 1030; if (id === 'adopt') p.age0 = 25, p.job = { id: 'dish', perf: 50, level: 0, days: 0 };
    const q = G.others(S)[0]; q.where = 'home'; q.job = null; q.pos = { f: G.objs(S).sofa.f, x: G.objs(S).sofa.x }; S.visits[q.id] = { at: 0, until: 2000 }; q.act = null; G.rel(S, q, p).aff = G.rel(S, p, q).aff = 40; if (['breakup', 'propose', 'trybaby'].includes(id)) G.setPartner(S, p, q); p.act = null; p.queue = [{ id, who: SOCIALS[id] ? q.id : null, by: 'you' }];
    let done = false; for (let i = 0; i < 400 && !done; i++) { G.step(S); S.event = S.outcome = null; S.pending = []; done = !!p.acts?.[id]; } assert.ok(done, `${id} in ${home}`);
  }
});
test('a save that is reloaded plays out exactly the same (no re-rolling fate)', () => {
  const run = reload => { let S = fresh(9); for (let d = 0; d < 4; d++) { for (let g = 0; g < 5000; g++) { if (reload && g % 97 === 0) S = JSON.parse(JSON.stringify(S)); S.pops = []; if (S.dead) break; if (S.outcome) G.dismiss(S); else if (S.event) G.resolve(S, G.viewEvent(S).choices.find(c => !c.off).i); else if (S.phase === 'morning') G.setPlan(S, { focus: 'rest' }); else if (S.phase === 'night') { G.nextDay(S); break; } else G.step(S); } } return JSON.stringify(S); };
  assert.equal(run(true), run(false));
});
test('data is consistent', () => { for (const h of Object.values(HOMES)) for (const a of Object.values(ACTIONS)) if (a.obj && !(a.out)) assert.ok(h.objs[a.obj], a.name); for (const j of Object.values(JOBS)) assert.ok(j.end > j.start); });
test('missing rent twice means the motel', () => { const S = fresh(2); const p = G.me(S); p.money = 0; S.event = null; for (let i = 0; i < 2; i++) { G.trigger(S, 'rentLate'); G.pump(S); G.resolve(S, 3); G.dismiss(S); } assert.equal(S.event.id, 'evicted'); assert.ok(!G.viewEvent(S).choices.some(c => c.i === 0), 'no going back to the flat you just lost'); G.resolve(S, 1); assert.equal(S.home, 'motel'); });
test('whole lives play out without getting stuck', () => { for (let i = 200; i < 208; i++) play(i, i % 2 ? 'random' : 'sensible', 60); });

test('you can pay off what you owe, never more than you have or owe', () => { const S = fresh(4), p = G.me(S); p.money = 120; S.debt = 300; assert.equal(G.payOff(S, 'debt', 50), 50); assert.equal(S.debt, 250); assert.equal(G.payOff(S, 'debt', 9999), 70); assert.equal(p.money, 0); assert.equal(G.payOff(S, 'debt', 10), 0); p.money = 500; S.shark = 200; G.payOff(S, 'shark', 500); assert.equal(S.shark, 0); assert.equal(p.money, 300); assert.equal(G.payOff(S, 'money', 5), 0); assert.equal(G.payOff(S, 'debt', -40), 0); assert.equal(S.debt, 180); });
