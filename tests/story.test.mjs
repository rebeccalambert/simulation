// The three long stories: every scene, every ending, and everything that can interrupt them.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as G from '../js/sim.js'; import * as F from '../js/family.js'; import * as A from '../js/storylines.js'; import * as C from '../js/career.js'; import { STORY_EVENTS, ENDINGS } from '../js/story-events.js'; import { EVENTS } from '../js/events.js'; import { play } from './bot.mjs';
const BAD = /undefined|NaN|\[object|null|  |\*|\$\{/, traits = [['hothead', 'romantic'], ['lazy', 'loyal'], ['reckless', 'jealous'], ['anxious', 'ambitious']];
const fresh = (seed = 5) => { const S = G.newGame({ name: 'T', look: { skin: '#e8b48c', hair: '#2a1d1a', style: 'bob', shirt: '#2f6fd6' }, traits: traits[seed % 4], seed, body: seed % 2 ? 'carry' : 'sire' }); G.setGoal(S, 'none'); S.event = null; S.pending = []; S.troubleAt = []; S.day = 25 + seed % 20; S.rentDay = S.day + 4; const p = G.me(S); p.money = 1500; p.stress = 30; p.job = { id: 'office', perf: 60, level: 1, days: 9 }; for (const k in p.skills) p.skills[k] = 20 + seed % 5 * 12; return S; };
const net = S => G.me(S).money - S.debt - S.shark, V = (S, id) => S.arcs[id]?.v;
const sound = S => { for (const [id, a] of Object.entries(S.arcs)) { assert.ok(G.P(S, a.who), id); assert.ok(EVENTS[A.eventOf(id, a.st)], `${id} ${a.st}`); } for (const l of G.arcLines(S)) assert.doesNotMatch(l.t + l.d, BAD); for (const b of G.brewing(S)) assert.doesNotMatch(b.t + b.d, BAD); assert.ok(!S.guest || G.P(S, S.guest)?.alive); };
// Walks one story from start to finish, choosing at random. Calls each scene directly instead of waiting for the days to pass.
function walk(S, id, r, seen, before) {
  let n = 0; const p = G.me(S);
  while (S.arcs[id] && n++ < 14) {
    const a = S.arcs[id]; S.day = Math.max(S.day + 1, a.next); before?.(S, a); if (!S.arcs[id]) break; a.seen = true; S.pending = []; S.sched = []; sound(S); const ev = A.eventOf(id, a.st); G.trigger(S, ev, a.who); G.pump(S);
    if (S.event?.id !== ev) { A.go(S, id, 'Post'); if (id !== 'rival') assert.fail(`${ev} did not open`); continue; }
    const w = G.viewEvent(S), txt = JSON.stringify([w.title, w.text, w.because, w.choices.map(c => [c.label, c.hint, c.off || ''])]); assert.doesNotMatch(txt, BAD, ev); assert.ok(w.because, ev);
    const ok = w.choices.filter(c => !c.off); assert.ok(ok.length, `${ev} has a way out`); const c = ok[Math.floor(r() * ok.length)], b4 = net(S), was = p.job?.id; S.ledger = []; S.mark = b4;
    G.resolve(S, c.i); seen.add(`${ev}/${c.i}`); const t = S.outcome.text; assert.ok(t && !BAD.test(t), `${ev}/${c.i}: ${t}`); assert.ok(p.money >= 0 && Number.isInteger(p.money) && Number.isInteger(S.debt), ev);
    const d = net(S) - b4, said = [...`${c.label} ${t}`.matchAll(/\$([\d,]+)/g)].map(m => +m[1].replace(',', '')); if (d) assert.ok(said.includes(Math.abs(d)) || said.some(x => said.some(y => x + y === Math.abs(d) || Math.abs(x - y) === Math.abs(d))) || (S.skip && said.length), `${ev}/${c.i} moved ${d}, says ${said}: ${t}`);
    if (d < -20 && !/\$|on your card|savings|could be nothing/.test(c.label + c.hint + w.text)) quiet.add(`${ev}/${c.i} ${Math.abs(d)}`);
    assert.equal(S.ledger.reduce((x, l) => x + l.n, 0), d); assert.ok(!S.ledger.some(l => l.t === 'Other')); if (was && !p.job && ev !== 'rvCaught') assert.match(c.label, /Quit/); S.skip = null; S.outcome = null; S.dead = null; sound(S);
  }
  assert.ok(!S.arcs[id], `${id} always ends`); assert.ok(n <= 12, 'and in reasonable time'); return S.arcsDone.at(-1).how;
}
const TOLD_AFTER = ['sbTurn/8', 'sbTurn/9', 'sbWhy/0']; // the money was already gone, or the hint says they're a thief
const quiet = new Set(); // choices that took money without a word about it first
const rng = s => () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
test('every scene and choice works, and every ending can happen', () => {
  const seen = new Set(), ends = { rival: {}, friend: {}, sibling: {} };
  for (let i = 1; i < 1500; i++) for (const id of Object.keys(ENDINGS)) {
    const S = fresh(i % 40 + 1), p = G.me(S), r = rng(i * 77); S.rng = i * 9973; if (i % 5 === 0) p.money = 90; if (i % 3 === 0) p.job.level = 3; if (i % 4 === 0) { const q = G.others(S).find(o => o.role === 'Next-door neighbor'); q.body = 'neither'; G.setPartner(S, p, q); F.marry(S, q); p.money = 1500; S.debt = 0; }
    if (id === 'sibling' && i % 2) { G.P(S, S.roommateId).role = 'Used to live with you'; F.sendAway(G.P(S, S.roommateId)); S.roommateId = null; }
    if (id === 'friend' && i % 7 === 0) { p.money += 600; p.job.level = 2; C.openBiz(S, 1); }
    if (id === 'rival') { if (i % 4 === 1) { p.job.level = 2; p.job.bluff = { slips: 0 }; } if (i % 8 === 2) p.job.fake = true; if (i % 8 === 3) S.chain.books = 350; }
    assert.ok(A.begin(S, id), id); const q = G.P(S, S.arcs[id].who); assert.ok(G.age(S, q) >= 18);
    const how = walk(S, id, r, seen, i % 11 === 0 ? (S, a) => { if (id === 'friend' && a.st === 'More') { S.pending = []; G.killNpc(S, G.P(S, a.who), 'x'); S.arcs.friend.st = 'Estate'; } if (id === 'rival' && a.st === 'Dirt') a.st = ['Love', 'Left', 'Sacked'][i % 3]; } : i % 13 === 0 && id === 'rival' ? (S, a) => { if (a.st === 'Idea') { p.job.level = 2; p.money += 600; C.openBiz(S, 1); a.st = 'Biz'; } } : null);
    ends[id][how] = (ends[id][how] || 0) + 1;
  }
  for (const [id, l] of Object.entries(ENDINGS)) assert.deepEqual(l.filter(x => !ends[id][x]), [], id); for (const [id, e] of Object.entries(ends)) assert.deepEqual(Object.keys(e).filter(x => !ENDINGS[id].includes(x) && x !== 'died'), []);
  assert.deepEqual([...new Set([...quiet].map(x => x.split(' ')[0]))].sort(), TOLD_AFTER);
  const want = Object.entries(STORY_EVENTS).flatMap(([id, e]) => e.choices.map((_, i) => `${id}/${i}`)); assert.deepEqual(want.filter(x => !seen.has(x)), []);
});
test('anything that can go badly wrong says so first', () => { for (const [id, e] of Object.entries(STORY_EVENTS)) for (const c of e.choices) if (c.bad) assert.ok(c.hint, id); });

// ---------- interruptions ----------
const at = (id, st, seed = 6) => { const S = fresh(seed); A.begin(S, id); Object.assign(S.arcs[id], { st, seen: true, next: S.day }); return { S, a: S.arcs[id], p: G.me(S), q: G.P(S, S.arcs[id].who) }; };
const fires = (S, id) => { for (let i = 0; i < 6 && S.arcs[id]; i++) { S.phase = 'day'; S.minute = 600; const p = G.me(S); p.where = 'home'; p.act = p.job ? { id: 'work', t: 200 } : null; S.pending = []; A.arcMinute(S); if (S.pending.length) return S.pending[0].id; S.day++; } return null; };
test('people leave the story early, and it closes properly', () => {
  for (const id of ['rival', 'sibling']) { const { S, q } = at(id, id === 'rival' ? 'Dirt' : 'Sofa'); if (id === 'sibling') { S.guest = q.id; } G.killNpc(S, q, 'x'); A.arcNight(S); assert.ok(!S.arcs[id]); assert.equal(S.arcsDone[0].how, 'died'); assert.equal(S.guest, id === 'sibling' ? null : S.guest); sound(S); }
  { const { S, q, a } = at('friend', 'More'); a.v.stake = 700; G.killNpc(S, q, 'x'); A.arcNight(S); assert.equal(a.st, 'Estate'); S.pending = []; G.trigger(S, 'fbEstate', q.id); G.pump(S); assert.equal(S.event.id, 'fbEstate'); G.resolve(S, 0); assert.equal(S.arcsDone[0].how, 'died'); }
  { const { S, q, p } = at('rival', 'Dirt'); q.pro = 'she'; p.into = ['she']; G.setPartner(S, p, q); A.arcNight(S); assert.equal(S.arcs.rival.st, 'Love'); }
  { const { S, q } = at('rival', 'Idea'); q.job = null; A.arcNight(S); assert.equal(S.arcs.rival.st, 'Sacked'); assert.equal(fires(S, 'rival'), 'rvSacked'); }
  for (const st of ['Meet', 'Idea', 'Dirt', 'Knows', 'Post', 'Won', 'Ruin', 'Boss', 'Under', 'Ally']) for (const job of [null, { id: 'dev', perf: 50, level: 0, days: 0 }]) { const { S, p } = at('rival', st); p.job = job; S.arcs.rival.v.moved = 1; A.arcNight(S); assert.equal(S.arcs.rival.st, 'Left', st); assert.equal(fires(S, 'rival'), 'rvLeft'); }
  { let same = 0; for (let i = 1; i < 30; i++) { const { S, p, q } = at('rival', 'Idea', i); p.job = { id: 'dev', perf: 50, level: 0, days: 0 }; A.arcNight(S); if (S.arcs.rival.st === 'Idea') { same++; assert.equal(q.job.id, 'dev'); A.arcNight(S); assert.equal(S.arcs.rival.st, 'Idea'); } } assert.ok(same > 5 && same < 25, 'sometimes they turn up at the new job'); }
  { const { S, p } = at('rival', 'Post'); p.job.level = 2; p.money = 900; C.openBiz(S, 1); A.arcNight(S); assert.equal(S.arcs.rival.st, 'Biz'); p.job = null; A.arcNight(S); S.day += 20; A.arcNight(S); assert.ok(!S.arcs.rival); }
  { const { S } = at('friend', 'Open'); S.day += 20; A.arcNight(S); assert.equal(S.arcsDone[0].how, 'faded'); }
});
test('the story ends when you do, and the next person starts clean', () => {
  for (const spouseToo of [true, false]) { const { S, p, a, q } = at('friend', 'More'); a.v.stake = 700; a.v.sign = 600; p.money = 100; const w = G.others(S).find(o => o !== q); if (spouseToo) { G.setPartner(S, p, w); F.marry(S, w); S.debt = 0; p.money = 100; } const k = F.makeChild(S, { a: p, b: spouseToo ? w : null, pro: 'she', name: 'Kit', years: 12, livesWith: p.id });
    S.arcs.sibling = null; delete S.arcs.sibling; A.begin(S, 'sibling'); const x = G.P(S, S.arcs.sibling.who); S.arcs.sibling.seen = true; S.guest = x.id; G.die(S, 'x', 'y'); assert.ok(G.continueAs(S, spouseToo ? w.id : k.id)); assert.deepEqual(S.arcs, {}); assert.deepEqual(S.arcsDone, []); assert.equal(S.guest, null); assert.ok(S.story.some(s => /bought back T's share for \$350/.test(s.t))); assert.ok(S.story.some(s => /funeral/.test(s.t)));
    if (spouseToo) assert.equal(G.me(S).money, 450); assert.match(G.kinship(S, x), spouseToo ? /in-law$/ : /aunt|uncle/); assert.ok(!G.wantsRomance(S, G.me(S), x)); sound(S); if (S.event) { const v = G.viewEvent(S); assert.doesNotMatch(v.title + v.text, BAD); }
  }
  const { S, p, a, q } = at('friend', 'More'); a.v.stake = 250; p.money = 500; const k = F.makeChild(S, { a: p, pro: 'he', name: 'Kit', years: 19, livesWith: p.id }); F.grow(S, k); S.phase = 'morning'; assert.ok(F.switchTo(S, k.id)); assert.deepEqual(S.arcs, {}); assert.equal(p.money, 625); assert.equal(q.off, null); sound(S);
});
test('a sibling is never a romance, for anybody in the family, and wills still work', () => {
  for (let i = 1; i < 30; i++) for (const kind of ['maybe', 'real', 'chosen', 'no']) {
    const S = fresh(i), p = G.me(S), w = G.others(S)[1]; p.into = ['she', 'he']; G.setPartner(S, p, w); F.marry(S, w); const k = F.makeChild(S, { a: p, b: w, pro: 'she', name: 'Kit', years: 20, livesWith: p.id }); F.grow(S, k); A.begin(S, 'sibling'); const q = G.P(S, S.arcs.sibling.who); q.into = ['she', 'he']; k.into = w.into = ['she', 'he']; q.sib = kind; for (const o of [p, k, w]) { assert.ok(!G.wantsRomance(S, q, o)); assert.ok(!G.wantsRomance(S, o, q)); assert.equal(F.couldConceive(S, q, o), null); } const t = G.kinship(S, q); assert.equal(t === null, kind === 'no'); if (kind === 'maybe') assert.match(t, /^Says (she|he)'s your (sister|brother)$/); assert.ok(!F.heirs(S).includes(q));
    const later = G.others(S).find(o => o !== q && o !== w && o !== k); G.split(S, p, w); S.pending = []; assert.ok(!G.wantsRomance(S, w, q)); G.setPartner(S, p, later); F.marry(S, later); assert.ok(!G.wantsRomance(S, later, q)); assert.ok(!G.wantsRomance(S, q, later));
  }
  // living as a grown child: the one who turns up is a half-brother or half-sister through the parent, and shares what the parent leaves
  const S = fresh(7), p = G.me(S); p.pro = 'he'; const k = F.makeChild(S, { a: p, pro: 'he', name: 'Kit', years: 19, livesWith: p.id }); F.grow(S, k); S.day += 24; p.age0 = 30; S.phase = 'morning'; assert.ok(F.switchTo(S, k.id)); S.event = null; S.pending = []; assert.ok(A.begin(S, 'sibling')); const a = S.arcs.sibling, q = G.P(S, a.who); assert.equal(a.v.via, p.id); assert.ok(G.age(S, p) - G.age(S, q) >= 17); assert.ok(!F.childrenOf(S, p).includes(q));
  a.v.truth = 'real'; a.st = 'Turn'; G.trigger(S, 'sbTurn', q.id); G.pump(S); assert.match(G.viewEvent(S).title, /wants to meet T/); G.resolve(S, 0); assert.ok(F.childrenOf(S, p).includes(q)); assert.match(G.kinship(S, q), /^Your (brother|sister)$/); p.money = 600; const cash = k.money; G.killNpc(S, p, 'x'); assert.equal(k.money, cash + 300); assert.equal(p.into.length > 0 && G.wantsRomance(S, p, q), false);
});
test('a sibling on the sofa eats, leaves at the end, and is not somebody\'s mother', () => {
  const { S, p, q } = at('sibling', 'Turn'); S.guest = q.id; assert.equal(EVENTS.motherRules.who(S), null); assert.equal(EVENTS.motherHelp.who(S), null); A.end(S, 'sibling', 'family', 'x'); assert.equal(S.guest, null); assert.equal(q.where, 'away'); assert.ok(p.alive);
});

// ---------- in a real life ----------
test('stories run through real lives, at most two at once, and reloading changes nothing', () => {
  let began = 0, scenes = 0, done = 0;
  for (let seed = 1; seed <= 10; seed++) { let snap = null; const { S, stats } = play(seed, seed % 3 ? 'sensible' : 'random', 95, S => { const n = Object.keys(S.arcs).length; assert.ok(n <= 2); if (n && !snap && S.phase === 'morning' && !S.event) snap = JSON.stringify(S); if (S.phase === 'night' && S.report) assert.ok(!S.report.bills.some(b => b.t === 'Other'), JSON.stringify(S.report.bills)); });
    began += S.arcsDone.length + Object.keys(S.arcs).length; done += S.arcsDone.length; for (const id of Object.keys(STORY_EVENTS)) scenes += stats.events[id] || 0; sound(S);
    if (snap) { const run = T => { for (let i = 0; i < 9000 && !T.dead; i++) { if (T.outcome) G.dismiss(T); else if (T.event) G.resolve(T, G.viewEvent(T).choices.find(c => !c.off).i); else if (T.phase === 'night') { if (i % 2) T = JSON.parse(JSON.stringify(T)); G.nextDay(T); } else if (T.phase === 'morning') G.setPlan(T, { focus: 'rest' }); else G.step(T); } return JSON.stringify(T); }; assert.equal(run(G.upgrade(JSON.parse(snap))), run(G.upgrade(JSON.parse(snap)))); }
  } assert.ok(began >= 6, String(began)); assert.ok(scenes > done * 2, `${scenes} scenes, ${done} endings`);
});
test('older saves pick it up in the middle of a life', () => {
  const { S } = play(4, 'sensible', 40); for (const k of ['arcs', 'arcsDone', 'arcAt']) delete S[k]; const T = G.upgrade(JSON.parse(JSON.stringify(S))); assert.deepEqual(T.arcs, {}); assert.equal(T.arcAt, T.day); sound(T); A.arcNight(T); assert.deepEqual(T.arcs, {});
});
