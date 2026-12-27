// Food, exercise and smoking: slow, visible, and possible to turn round.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as G from '../js/sim.js'; import * as B from '../js/body.js'; import { BODY_EVENTS } from '../js/body-events.js'; import { ACTIONS } from '../js/data.js'; import { play } from './bot.mjs';
const BAD = /undefined|NaN|\[object|null|  |\$\{/;
const fresh = (seed = 5, traits = ['lazy', 'loyal'], day = 60) => { const S = G.newGame({ name: 'T', look: { skin: '#e8b48c', hair: '#2a1d1a', style: 'bob', shirt: '#2f6fd6' }, traits, seed, body: 'carry' }); G.setGoal(S, 'none'); S.event = null; S.pending = []; S.day = day; S.rentDay = day + 90; G.setPlan(S, { focus: 'rest', sick: true }); S.blocks = []; S.troubleAt = []; S.wants = []; S.twist = null; const p = G.me(S); p.money = 500; p.stress = 60; return S; };
const did = (S, id) => { const p = G.me(S); p.queue = []; G.startAct(S, p, id, { by: 'you' }); p.act.phase = 'do'; p.act.t = p.act.mins; if (ACTIONS[id].away) p.where = 'out'; S.troubleAt = []; p.needs.energy = 80; S.pending = []; S.event = null; S.outcome = null; G.step(S); };
const live = (S, n, f) => { const h = B.hb(G.me(S)); for (let i = 0; i < n; i++) { f(h, i); B.bodyNight(S); S.day++; S.pending = []; } return h; };
test('smoking calms you, anxious people most, and works less each time', () => {
  const drop = t => { const S = fresh(5, t), p = G.me(S), s = p.stress; did(S, 'smoke'); return s - p.stress; };
  assert.ok(drop(['anxious', 'loyal']) > drop(['lazy', 'loyal']) + 6); assert.ok(drop(['lazy', 'loyal']) > 8);
  const S = fresh(), p = G.me(S), a = B.relief(p); did(S, 'smoke'); did(S, 'smoke'); assert.ok(B.relief(p) < a); assert.ok(B.hb(p).smoke > 0);
});
test('eating badly and never moving kills in the 50s and 60s, smoking on top is earlier, a good life never gets there', () => {
  const full = f => { const S = fresh(5, ['lazy', 'loyal'], 1), h = live(S, 200, (h, i) => { f(h); }); return h; }, when = (f, lim) => { const S = fresh(5, ['lazy', 'loyal'], 1), h = B.hb(G.me(S)); for (let i = 0; i < 200; i++) { f(h); B.bodyNight(S); S.pending = []; S.day++; if (h.wear > lim) return 18 + S.day / 2; } return 999; };
  const junk = h => { h.diet = Math.max(6, h.diet - 5); h.ate = 1; }, all = h => { junk(h); h.today = 3; }, smoke = h => { h.today = 3; h.moved = 60; h.ate = 1; };
  const j = when(junk, 80), x = when(all, 80), s = when(smoke, 80); assert.ok(j > 45 && j < 62, `junk ${j}`); assert.ok(x < j - 4 && x > 36, `all ${x}`); assert.ok(s > 42 && s < 66, `smoke ${s}`); assert.ok(full(h => { h.ate = 1; h.moved = 60; }).wear < 5);
});
test('it can be turned round, but not all the way', () => { const S = fresh(), h = live(S, 1, h => { h.wear = h.worst = 60; }); h.smoke = 0; live(S, 100, h => { h.diet = 85; h.active = 60; h.moved = 60; h.ate = 1; }); assert.ok(h.wear < 30 && h.wear >= 23); });
test('your heart never stops without two warnings first', () => {
  for (let seed = 1; seed < 40; seed++) { const S = fresh(seed, undefined, 1), h = B.hb(G.me(S)), order = []; for (let i = 0; i < 120; i++) { h.diet = 6; h.active = 0; h.ate = 1; h.today = 3; B.bodyNight(S); order.push(...S.pending.map(e => e.id + '@' + S.day)); S.pending = []; S.day++; }
    const at = id => +(order.find(o => o.startsWith(id + '@')) || '@999').split('@')[1]; assert.ok(at('stairs') < at('cuff')); assert.ok(at('cuff') + 3 <= at('heart')); assert.ok(at('heart') < 999); }
});
test('stopping is hard for a while, and easier with help', () => {
  const run = patch => { const S = fresh(3, ['anxious', 'loyal']), p = G.me(S), h = B.hb(p); h.smoke = 60; if (patch) h.patch = S.day + 9; let s = 0; for (let i = 0; i < 5; i++) { p.stress = 20; B.bodyNight(S); s += p.stress - 20; S.day++; } return [s, h.smoke]; };
  const [a, b] = run(false), [c, d] = run(true); assert.ok(a > 20); assert.ok(c < 1); assert.ok(d < b);
});
test('every scene reads properly and works', () => {
  for (const [id, e] of Object.entries(BODY_EVENTS)) for (let seed = 1; seed < 14; seed++) e.choices.forEach((_, i) => {
    const S = fresh(seed, seed % 2 ? ['anxious', 'loyal'] : ['reckless', 'romantic'], 70), p = G.me(S), h = B.hb(p); h.smoke = 60; h.wear = h.worst = 80; h.diet = 10; h.active = 2; h.dry = 2; p.money = 40; const who = e.who ? G.others(S)[0].id : null;
    S.mark = p.money - S.debt - S.shark; S.ledger = []; G.trigger(S, id, who); G.pump(S); assert.equal(S.event?.id, id); const v = G.viewEvent(S); for (const t of [v.title, v.text, v.because, ...v.choices.flatMap(c => [c.label, c.hint || ''])]) assert.ok(!BAD.test(t), `${id}: ${t}`);
    const before = p.money - S.debt - S.shark; G.resolve(S, i); if (S.dead) return assert.equal(id, 'heart'); assert.ok(S.outcome && !BAD.test(S.outcome.text), `${id}/${i}: ${S.outcome?.text}`); const said = +(v.choices[i].label.match(/\$(\d+)/) || [0, 0])[1]; if (id !== 'heart') assert.equal(before - (p.money - S.debt - S.shark), said, id); });
});
test('nobody smokes for you, and children never do', () => {
  for (let s = 1; s < 4; s++) play(s, 'sensible', 60, S => { for (const q of G.folk(S)) assert.ok(!['smoke', 'smokeBar', 'patches'].includes(q.act?.id) || (q.id === S.playerId && false), 'smoked alone'); });
});
test('old saves and new people start clean', () => { const S = fresh(), p = G.me(S); delete p.hb; G.upgrade(S); assert.equal(B.hb(p).wear, 0); assert.ok(B.bodyLines(S).length >= 3); assert.ok(G.brewing(S).every(b => !BAD.test(b.t + b.d))); });
