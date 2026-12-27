// Your partner has plans too. They think about it, they bring it up, and they remember what you said.
// They only ever act without you when affection AND trust are both low, and only after they've visibly stopped asking.
import { HOMES, JOBS } from './data.js';
import { me, P, others, rel, has, age, chance, int, pick, clamp, fx, log, story, trigger, charge, book, partner, makeNpc, wage } from './sim.js';
import { spouse, kidsHome, settle, sendAway } from './family.js';
import { PLANS } from './partner-events.js';

export const LOW = { aff: 20, trust: 40 };
export const drifting = (S, q) => { const r = rel(S, q, me(S)); return r.aff < LOW.aff && r.trust < LOW.trust; };
export const wouldAct = (S, q) => !!q && q === partner(S) && q.plan?.stage === 'quiet' && q.plan.n > 0 && S.day - q.plan.quiet >= 2 && drifting(S, q) && !!PLANS[q.plan.id].alone && PLANS[q.plan.id].if(S, q);
const it = (S, q) => { const x = PLANS[q.plan.id].it; return typeof x === 'function' ? x(S, q) : x; };
export function planDone(S, q) { const id = q.plan?.id; if (!id) return; (q.asked ??= {})[id] = S.day; q.plan = null; q.planAt = S.day + int(S, 7, 13); }
export function refuse(S, q, text, aff = -9, trust = -6) { const r = rel(S, q, me(S)); r.aff = clamp(r.aff + aff, -100, 100); r.trust = clamp(r.trust + trust); r.mem.unshift({ d: S.day, t: text, w: aff }); r.mem.length = Math.min(10, r.mem.length); q.plan.stage = 'refused'; q.plan.n = (q.plan.n || 0) + 1; q.plan.again = S.day + int(S, 5, 8); }
export function promise(S, q, days) { q.plan.stage = 'promised'; q.plan.due = S.day + days; }

export function partnerNight(S) {
  for (const q of others(S)) if (q.study && S.day >= q.study) graduate(S, q);
  const g = guest(S); if (g) { charge(S, 10); book(S, `Feeding ${g.name}`); fx(S, me(S), { stress: 2 }); }
  const q = partner(S); if (!q || S.engaged) return; const pl = q.plan, x = pl && PLANS[pl.id], busy = S.pending.some(e => /^plan/.test(e.id));
  if (!pl) {
    q.planAt ??= S.day + int(S, 2, 5); if (S.day < q.planAt || !chance(S, .4)) return;
    const c = Object.keys(PLANS).filter(id => S.day - (q.asked?.[id] ?? -99) > 24 && (me(S).spouse === q.id || PLANS[id].dating) && PLANS[id].if(S, q)); if (!c.length) return;
    q.plan = { id: pick(S, c), stage: 'thinking', ask: S.day + int(S, 1, 2), n: 0 }; return;
  }
  if (busy) return; if (!x.if(S, q) && pl.stage !== 'promised') return planDone(S, q);
  if (pl.stage === 'thinking') { if (S.day >= pl.ask) trigger(S, 'planAsk', q.id, { plan: pl.id }); }
  else if (pl.stage === 'promised') { if (S.day >= pl.due) trigger(S, 'planDue', q.id, { plan: pl.id }); }
  else if (pl.stage === 'refused') {
    if (drifting(S, q)) { pl.stage = 'quiet'; pl.quiet = S.day; log(S, `${q.name} has stopped asking about ${it(S, q)}.`, 'bad'); }
    else if (S.day >= pl.again) { if (pl.n >= 2) { log(S, `${q.name} doesn't mention ${it(S, q)} anymore. You both know why.`); planDone(S, q); } else trigger(S, 'planAsk', q.id, { plan: pl.id }); }
  } else if (pl.stage === 'quiet') {
    if (!drifting(S, q)) { pl.stage = 'refused'; pl.again = S.day + 1; pl.n = 1; log(S, `${q.name} mentioned ${it(S, q)} again tonight. You're nearly glad.`, 'good'); }
    else if (wouldAct(S, q)) { if (chance(S, .4)) trigger(S, 'planAlone', q.id, { plan: pl.id }); }
    else if (S.day - pl.quiet >= 6) planDone(S, q);
  }
}
// What their page says. Never blank for the person you live with.
export function mind(S, q) {
  const pl = q.plan; if (!pl) return { t: q.study ? `Studying. ${Math.max(1, Math.ceil((q.study - S.day) / 2))} more year${q.study - S.day > 2 ? 's' : ''} of it.` : 'Nothing they\'ve mentioned.' };
  const x = PLANS[pl.id], w = it(S, q);
  return pl.stage === 'thinking' ? { t: typeof x.mind === 'function' ? x.mind(S, q) : x.mind } : pl.stage === 'promised' ? { t: `You promised ${q.pro === 'he' ? 'him' : 'her'} an answer about ${w}. ${pl.due <= S.day ? 'It\'s due.' : `You have ${pl.due - S.day} day${pl.due - S.day === 1 ? '' : 's'}.`}` }
    : pl.stage === 'quiet' ? { t: `Has stopped asking about ${w}.`, bad: true, why: `You're not close, and ${q.pro === 'he' ? 'he' : 'she'} doesn't trust you. People in that position stop asking and start deciding.` } : { t: `Still wants ${typeof x.still === 'function' ? x.still(S, q) : x.still || w}. You said no.` };
}
export function partnerBrewing(S, add) {
  const q = partner(S), pl = q?.plan; if (!pl) return;
  if (pl.stage === 'quiet') add(`${q.name} has stopped asking`, `It was about ${it(S, q)}. Affection and trust are both low, and they may just go and do it.`, true);
  if (pl.stage === 'promised') add(`You promised ${q.name}`, `You owe them an answer about ${it(S, q)}${pl.due - S.day > 0 ? ` in ${pl.due - S.day} day${pl.due - S.day === 1 ? '' : 's'}` : ''}.`);
}

// ---------- what changes at home ----------
export const share = w => (w.study ? .2 : w.part ? .3 : .5); // how much of their pay reaches the house
function graduate(S, q) { q.study = null; q.edu = Math.min(2, (q.edu || 0) + 1); q.skills.smarts = Math.max(q.skills.smarts, 40); q.off = null; q.job = { id: q.edu > 1 ? 'nurse' : 'office', perf: 55, level: 0, days: 0 }; rel(S, q, me(S)).aff = clamp(rel(S, q, me(S)).aff + 8, -100, 100); if (partner(S) === q) { log(S, `${q.name} finished the course, and starts as a ${JOBS[q.job.id].name.toLowerCase()} on Monday.`, 'good'); story(S, `${q.name} graduated`); } }
export const guest = S => { const g = S.guest && P(S, S.guest); return g && g.alive ? g : null; };
export function motherOf(S, q) { const m = (q.parents || []).map(id => P(S, id)).find(x => x?.alive && x.id !== S.playerId && x.pro === 'she'); return m || null; }
export function bringMother(S, q) {
  const p = me(S); let m = motherOf(S, q);
  if (!m) { m = makeNpc(S, `${q.name}'s mother`, { last: q.last, pro: 'she', body: 'neither', into: [], age0: q.age0 + int(S, 21, 29) }); m.job = null; m.money = int(S, 60, 300); q.parents = [...(q.parents || []), m.id]; for (const [a, b, v] of [[q, m, 45], [m, q, 60], [p, m, 0], [m, p, 5]]) { const r = rel(S, a, b); r.aff = v; r.trust = 50; r.attr = 0; } }
  (m.law ??= []).includes(p.id) || m.law.push(p.id); m.retired = true; m.job = null; S.guest = m.id; rel(S, p, m).known = rel(S, m, p).known = true; settle(S, m); story(S, `${q.name}'s mother, ${m.name}, moved in`); return m;
}
export function sendGuest(S) { const g = S.guest && P(S, S.guest); S.guest = null; if (g?.alive) { sendAway(g); } return g; }
export function forgetPlans(q) { for (const k of ['plan', 'planAt', 'study', 'part', 'off', 'asked']) delete q[k]; }
