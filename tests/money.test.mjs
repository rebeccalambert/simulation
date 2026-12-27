// Every dollar in or out has a line in the night report, and what the story says was taken is what was taken.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as G from '../js/sim.js'; import { play } from './bot.mjs';
const worth = S => G.me(S).money - S.debt - S.shark;
for (const [style, from] of [['sensible', 400], ['random', 500], ['sensible', 600], ['random', 700]]) test(`the night report adds up, ${style} ${from}`, () => {
  let days = 0, last = null;
  for (let i = from; i < from + 6; i++) play(i, style, 110, S => {
    const p = G.me(S); assert.ok(Number.isInteger(p.money) && p.money >= 0 && S.debt >= 0 && S.shark >= 0, `day ${S.day}: ${p.money} ${S.debt} ${S.shark}`);
    if (S.phase !== 'night' || S.report === last || S.event || S.outcome) return; last = S.report; days++;
    const lines = S.report.bills.filter(x => !x.move), sum = lines.reduce((n, x) => n + x.n, 0), real = worth(S) - (S.snap.money - S.snap.debt - S.snap.shark);
    assert.equal(sum, real, `life ${i} day ${S.day}: ${JSON.stringify(lines)}`); assert.ok(!lines.some(x => x.t === 'Other'), `unexplained money, life ${i} day ${S.day}: ${JSON.stringify(lines)}`);
  });
  assert.ok(days > 100);
});
test('being robbed takes exactly what it says', () => {
  for (const id of ['mugging', 'breakin']) for (const cash of [0, 7, 400]) for (let seed = 1; seed <= 25; seed++) for (let c = 0; c < 3; c++) {
    const S = G.newGame({ name: 'T', look: {}, traits: ['loyal', 'romantic'], body: 'carry', seed }); G.setGoal(S, 'none'); G.setPlan(S, { focus: 'rest' }); G.me(S).money = cash; S.debt = 0; S.pending = []; S.event = null; G.trigger(S, id); G.pump(S);
    const v = G.viewEvent(S).choices.find(x => x.i === c); if (!v || v.off) continue; G.resolve(S, c); if (S.dead) continue;
    const said = +(S.outcome.text.match(/\$(\d+)/)?.[1] || 0); assert.equal(cash - G.me(S).money, said, `${id} ${c} with ${cash}: ${S.outcome.text}`); assert.equal(S.debt, 0);
    if (id === 'mugging' && c === 2 && cash === 400) assert.ok(/slip/.test(S.outcome.text) === said > 0);
  }
});
test('a payment plan never takes more than you owe', () => { const S = G.newGame({ name: 'T', look: {}, traits: ['loyal', 'romantic'], body: 'carry', seed: 3 }); G.setGoal(S, 'none'); G.setPlan(S, { focus: 'rest' }); G.me(S).money = 4000; S.debt = 1000; S.pending = []; S.event = null; G.trigger(S, 'debtCollector'); G.pump(S); G.resolve(S, 0); assert.equal(G.me(S).money, 3280); assert.equal(S.debt, 0); });
