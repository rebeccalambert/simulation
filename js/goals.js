// One big thing to want. Progress is measured, never bought.
import { GOALS, SKILLS } from './data.js';
import { nextStep } from './career.js';
import { me, rel, age, clamp, fx, log, story, trigger, folk, spouse, childrenOf } from './sim.js';

export function progress(S, id = S.goal?.id) { // 0..1 plus a plain sentence
  const p = me(S), w = spouse(S), money = p.money - S.debt - S.shark, [best, next] = SKILLS.slice().sort((a, b) => p.skills[b] - p.skills[a]), named = k => k[0].toUpperCase() + k.slice(1);
  const friends = folk(S).filter(q => rel(S, q, p).known && rel(S, q, p).aff >= 45).length, ch = childrenOf(S), raised = ch.filter(k => k.grown && rel(S, k, p).aff >= 20), eldest = Math.max(0, ...ch.filter(k => !k.grown).map(k => age(S, k)));
  const need = id === 'top' && (S.promos || 0) < 2 ? nextStep(S) : null;
  const r = {
    rich: () => [money / 3000, `$${Math.max(0, money).toLocaleString('en-US')} of $3,000, after debts`],
    top: () => [(S.promos || 0) / 2 + (p.job && (S.promos || 0) < 2 ? p.job.perf / 250 : 0), `${Math.min(2, S.promos || 0)} of 2 promotions${!p.job ? ', and no job' : need?.list.some(x => !x.ok) ? `. Next: ${need.title}, which needs ${need.list.map(x => `${x.k} ${x.n}`).join(' and ')}` : ''}`],
    master: () => [(Math.min(90, p.skills[best]) + Math.min(90, p.skills[next])) / 180, `${named(best)} is ${Math.floor(p.skills[best])} of 90, ${named(next).toLowerCase()} is ${Math.floor(p.skills[next])} of 90`],
    loved: () => [friends / 6, `${friends} of 6 people really like you`],
    love: () => [(S.loveDays || 0) / 40, w ? `${Math.floor((S.loveDays || 0) / 2)} of 20 good years married` : 'You\'re not married'],
    family: () => [raised.length ? 1 : (w ? .2 : 0) + (ch.length ? .2 + eldest / 18 * .55 : 0), raised.length ? `${raised[0].name} turned out fine, and still calls` : ch.some(k => !k.grown) ? `Your oldest at home is ${eldest || 'a baby'}` : 'You have no children to raise'],
  }[id]?.() || [0, '']; return { pct: clamp(r[0], 0, 1), text: r[1] };
}
export function setGoal(S, id) {
  const p = me(S), l = S.legacy, old = S.goal; if (old?.id === id) return;
  if (old && old.id !== 'none' && !old.done && S.day > old.since) { story(S, `Gave up trying to ${GOALS[old.id].want}`); fx(S, p, { stress: 15 }); log(S, 'You let the old plan go. It doesn\'t go quietly.', 'bad'); }
  S.goal = { id, since: S.day, best: id === 'none' ? 0 : progress(S, id).pct, moved: S.day };
  if (id === 'none') return; story(S, `Decided to ${GOALS[id].want}`);
  if (l && l.id === id && !l.done) { S.goal.legacy = true; if (l.raise < 42) { fx(S, p, { stress: 12 }); log(S, `The same thing ${l.name} wanted. You hate that.`, 'bad'); } else { fx(S, p, { stress: -12 }); log(S, `The same thing ${l.name} wanted. This one's for them.`, 'good'); } }
}
export function goalNight(S) {
  const g = S.goal, w = spouse(S); if (w) { if (rel(S, w, me(S)).aff >= 40) S.loveDays = (S.loveDays || 0) + 1; } else S.loveDays = 0;
  if (!g || g.id === 'none') return; if (g.done) { if (g.enough) fx(S, me(S), { stress: -4 }); return; }
  const { pct } = progress(S);
  if (pct >= 1) { g.done = true; (S.goalsDone ??= []).push(g.id); trigger(S, 'goalDone'); return; }
  if (pct > g.best + .015) { for (const q of [.25, .5, .75]) if (g.best < q && pct >= q) { log(S, `${Math.round(q * 100)}% of the way to what you want.`, 'good'); fx(S, me(S), { stress: -9 }); } g.best = pct; g.moved = S.day; }
  else if (S.day - g.moved > 14 && !(S.cd.goalDrift > S.day)) trigger(S, 'goalDrift');
}
export const epitaph = S => { const g = S.goal; if (S.goalsDone?.length) return `Wanted to ${GOALS[S.goalsDone.at(-1)].want}, and did.`; return !g || g.id === 'none' ? 'Never said what they wanted.' : `Wanted to ${GOALS[g.id].want}. Got ${Math.round(Math.max(g.best, progress(S).pct) * 100)}% of the way.`; };
