// Plays whole lives with no UI. `style` controls how sensible the player is.
import * as G from '../js/sim.js';
import { TRAITS, JOBS, GOALS, HOMES, VENUES } from '../js/data.js'; import { EVENTS } from '../js/events.js';
const keys = Object.keys(TRAITS);
// Imagines each choice a few times with different luck, like a person weighing it up. It can't see the real roll.
function think(S, ok) {
  let best = ok[0].i, top = -1e9; const worth = X => { const p = G.me(X); return p.money * .12 - (X.debt + X.shark) * .1 + p.health * 1.2 - p.stress * .7 + p.needs.energy * .2 + (p.job ? 25 + p.job.perf * .3 : 0) - X.heat * .5 - X.strikes * 30 - p.habit * .4 - (X.skip ? 40 : 0) - (X.dead ? 500 : 0) + G.folk(X).reduce((a, q) => a + G.rel(X, q, p).aff, 0) * .25; };
  for (const c of ok) { let v = EVENTS[S.event.id].choices[c.i]?.bad ? -120 : 0; /* reads the warning; the cost comes later, so it can't be simulated here */ for (let k = 1; k <= 3; k++) { const X = structuredClone(S); X.rng = (S.rng ^ (k * 99991)) | 0; G.resolve(X, c.i); v += worth(X); } if (v > top) { top = v; best = c.i; } }
  return best;
}
export function play(seed, style = 'sensible', maxDays = 140, hook, lineage = false, chase = null) {
  const traits = [keys[seed % 8], keys[(seed * 3 + 1) % 8]]; if (traits[0] === traits[1] || TRAITS[traits[0]].opposite === traits[1]) traits[1] = keys[(keys.indexOf(traits[0]) + 2) % 8] === TRAITS[traits[0]].opposite ? 'loyal' : keys[(keys.indexOf(traits[0]) + 2) % 8];
  const S = G.newGame({ name: 'Test', look: { skin: '#e8b48c', hair: '#2a1d1a', style: 'bob', shirt: '#2f6fd6' }, traits, body: seed % 2 ? 'carry' : 'sire', seed: seed * 7919 + 13 });
  let r = seed * 31 + 7; const rand = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const stats = { events: {}, n: 0, jobs: new Set(), money: [] }; let guard = 0;
  while (S.day <= maxDays && guard++ < 4e5) {
    hook?.(S);
    if (S.dead) { const h = G.heirs(S); (stats.deaths ??= []).push({ name: G.me(S).name, age: S.dead.age, heirs: h.length }); if (!lineage || !h.length) break; const x = h[Math.floor(rand() * h.length)]; (stats.kinds ??= []).push(G.minor(S, x) ? 'minor' : x.parents ? 'grown' : 'spouse'); if (!G.continueAs(S, x.id)) throw new Error('could not continue'); continue; }
    if (S.outcome) { G.dismiss(S); continue; }
    if (S.event) { const v = G.viewEvent(S); stats.events[S.event.id] = (stats.events[S.event.id] || 0) + 1; stats.n++; const ok = v.choices.filter(c => !c.off); if (!ok.length) throw new Error('stuck: ' + S.event.id); if (!v.title || !v.text || /undefined|NaN|\[object/.test(JSON.stringify(v))) throw new Error('bad text: ' + JSON.stringify(v)); const id = S.event.id; if (chase && id === 'goalDrift') { G.resolve(S, 0); continue; } G.resolve(S, style === 'sensible' && rand() < .8 ? think(S, ok) : ok[Math.floor(rand() * ok.length)].i); if (S.outcome && (!S.outcome.text || /undefined|NaN/.test(S.outcome.text))) throw new Error('bad outcome ' + id); continue; }
    if (S.phase === 'night') { (stats.st ??= []).push(G.me(S).stress); (stats.he ??= []).push(G.me(S).health); (stats.en ??= []).push(G.me(S).needs.energy); (stats.hu ??= []).push(G.me(S).needs.hunger); stats.money.push(G.me(S).money - S.debt - S.shark); G.nextDay(S); continue; }
    if (S.phase === 'morning') {
      const p = G.me(S), o = G.focusOptions(S).filter(x => !x.blocked).map(x => x.id); let f, arg = null;
      if (p.job) stats.jobs.add(p.job.id); if (!S.goal && chase) G.setGoal(S, S.goalsDone.includes(chase) ? 'none' : chase); if (!S.goal) G.setGoal(S, Object.keys(GOALS).filter(k => !S.goalsDone.includes(k))[Math.floor(rand() * (6 - S.goalsDone.length))] || 'none');
      if (rand() < .3 && chase !== 'rich') { const up = ['house', 'loft'].find(h => HOMES[h].rent > HOMES[S.home].rent && !G.homeReason(S, h) && (style === 'random' || p.money > HOMES[h].deposit + HOMES[h].rent * 1.5 && G.wage(p.job) * 3 > HOMES[h].rent)); if (up) { G.moveTo(S, up); (stats.homes ??= new Set()).add(up); } }
      const better = Object.keys(JOBS).filter(j => G.jobOdds(S, j) > .45 && (!p.job || JOBS[j].pay > G.wage(p.job) * 1.1)).sort((a, b) => JOBS[b].pay - JOBS[a].pay)[0];
      const settled = chase === 'top' && p.job && (p.job.level > 0 || JOBS[p.job.id].pay >= 60); const skill = ['charm', 'smarts', 'fitness', 'handiness'][(seed + (chase === 'master' ? S.day >> 1 : 0) % 2) % 4];
      if (style === 'random') f = o[Math.floor(rand() * o.length)];
      else if (!p.job || (better && !settled)) { f = 'hunt'; arg = better || 'dish'; }
      else if (p.stress > 60) f = 'rest'; else if (G.rentIn(S) <= 2 && p.money < S.rent) f = 'hustle';
      else f = ['practice', 'practice', 'person', 'work', 'class', 'out'][Math.floor(rand() * 6)]; if (!o.includes(f)) f = 'rest';
      if (chase && style === 'sensible' && f !== 'hunt' && p.stress < 60 && rand() < .7) f = { rich: 'hustle', top: 'work', master: 'practice', loved: 'person', love: 'person', family: 'person' }[chase]; if (f === 'work' && !p.job) f = 'rest';
      const lacks = style === 'sensible' && p.job && (p.job.bluff ? G.needsNow(S) : G.nextStep(S)?.list || []).find(x => !x.ok)?.k; /* reads the Life page */ if (lacks && p.job.path !== 'coast' && f === 'work' && (p.job.wait || p.job.bluff || (chase === 'top' && rand() < .6))) f = 'practice';
      if (f === 'practice') arg = style === 'random' ? 'smarts' : lacks && rand() < .7 ? lacks : skill; if (f === 'hunt') arg ||= 'barista'; if (f === 'person') { const k = G.others(S).filter(q => G.rel(S, p, q).known); arg = (G.partner(S) || k[Math.floor(rand() * k.length)])?.id; const ch = G.kids(S).filter(c => !G.baby(S, c)); if (ch.length && rand() < .4) arg = ch[Math.floor(rand() * ch.length)].id; if (chase === 'loved') arg = k.filter(q => G.rel(S, q, p).aff < 60).sort((a, b) => G.rel(S, b, p).aff - G.rel(S, a, p).aff)[0]?.id || arg; if (!arg) f = 'rest'; }
      if (f === 'out') { const v = Object.keys(VENUES).filter(k => !G.placeBlocked(S, k)); if (v.length) { arg = v[Math.floor(rand() * v.length)]; stats.out = (stats.out || 0) + 1; } else f = 'rest'; }
      G.setPlan(S, { focus: f, arg }); continue;
    }
    if (style === 'sensible' && S.minute % 60 === 0) { const p = G.me(S); if (!p.queue.length && p.where === 'home') { if (p.health < 45 && p.money > 150 && !G.reason(S, 'clinic')) G.enqueue(S, 'clinic'); else if (p.stress > 65 && S.minute < 1200) G.enqueue(S, 'walk'); else if (p.needs.hunger < 45 && p.needs.hunger < 20) G.enqueue(S, 'cook'); else if (G.kidsHome(S).some(k => k.care < 50 && k.where === 'home')) { const k = G.kidsHome(S).filter(k => k.where === 'home').sort((a, b) => a.care - b.care)[0]; G.enqueue(S, G.baby(S, k) ? 'hold' : 'play', { who: k.id }); } else if (p.needs.hunger < 45) G.enqueue(S, 'cook'); else if (S.minute > 1320) G.enqueue(S, 'sleep'); else { const w = S.wants.find(w => !w.done && !G.reason(S, w.act, w.who) && (!w.who || G.P(S, w.who).where === 'home')); if (w) G.enqueue(S, w.act, { who: w.who }); } } }
    if (S.at && S.minute % 30 === 0 && !G.me(S).queue.length && rand() < .5) { const q = G.present(S)[0]; if (q) { const k = ['introduce', 'chat', 'flirt', 'askout', 'joke'].filter(a => !G.reason(S, a, q.id)); if (k.length) G.enqueue(S, k[Math.floor(rand() * k.length)], { who: q.id }); } }
    G.step(S);
  }
  if (guard >= 4e5) throw new Error('guard: hung on day ' + S.day + ' ' + S.phase);
  return { S, stats };
}
