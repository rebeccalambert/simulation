// How a career goes after the first promotion: what the next title needs, bluffing into it, and the three ways to spend the rest of it.
// path = 'manage' | 'own' | 'coast', kept on the job itself, so losing the job loses the path.
import { JOBS, SKILLS } from './data.js';
import { me, P, others, chance, int, pick, clamp, fx, log, story, trigger, charge, book, rel, has, jobTitle, wage, partner, pump } from './sim.js';
import { is } from './twists.js';
import { kidsHome } from './family.js';

export const TITLES = ['', 'Senior', 'Lead', 'Head'];
export const owner = S => me(S).job?.id === 'own';
export const pathOf = S => me(S).job?.path || null;
export const workplace = j => j.name || JOBS[j.id].at;
export const hours = j => ({ start: JOBS[j.id].start, end: JOBS[j.id].end - (j.path === 'coast' ? 120 : 0) });
// Things that only happen to people with a boss.
export const NOT_OWNER = new Set(['promotion', 'promoGap', 'promoBack', 'bluffFound', 'fired', 'workWarning', 'layoff', 'doubleShift', 'till', 'caught', 'mistake', 'blameOut', 'injury', 'skipWork', 'skipFound', 'quitDay', 'padCV', 'cvFound', 'cooking', 'audit']);

// ---------- what the next title needs ----------
// Senior only takes good shifts. Lead takes the job's own skill. Head takes more of it, and one other.
const other = id => (JOBS[id].uses === 'charm' ? 'smarts' : 'charm');
export function needs(id, level) {
  const d = JOBS[id], base = Math.max(34, 17 + (d.req[d.uses] || 0)); if (level < 2) return [];
  return level === 2 ? [[d.uses, base]] : [[d.uses, Math.min(90, base + 16)], [other(id), Math.round(30 + base * .25)]];
}
export const gap = (S, level) => { const p = me(S), j = p.job; return !j || j.id === 'own' ? [] : needs(j.id, level).filter(([k, n]) => p.skills[k] < n).map(([k, n]) => [k, n, Math.floor(p.skills[k])]); };
const say = ([k, n, have]) => `${k} ${n}, you have ${have}`;
export const gapText = g => g.map(say).join(', and ');
export function nextStep(S) { // for the Life page
  const p = me(S), j = p.job; if (!j || j.id === 'own' || j.level >= 3) return null;
  const level = j.level + 1; return { title: TITLES[level], level, wait: !!j.wait, list: needs(j.id, level).map(([k, n]) => ({ k, n, have: Math.floor(p.skills[k]), ok: p.skills[k] >= n })) };
}
export const needsNow = S => { const p = me(S), j = p.job; return j && j.id !== 'own' ? needs(j.id, j.level).map(([k, n]) => ({ k, n, have: Math.floor(p.skills[k]), ok: p.skills[k] >= n })) : []; };
// Every step up goes through here, so nobody gets past the skill by another door.
export function climb(S, perf, how = 'Promoted') {
  const j = me(S).job; j.level = Math.min(3, j.level + 1); S.promos = (S.promos || 0) + 1; j.perf = perf; j.days = 0; j.wait = false; j.bluff = gap(S, j.level).length ? { slips: 0 } : null;
  story(S, `${how}: ${jobTitle(j)}`); return wage(j);
}
export function demote(S, perf) { const j = me(S).job; j.level--; S.promos = Math.max(0, (S.promos || 0) - 1); j.bluff = null; j.burned = true; j.path = null; j.crew = null; j.perf = perf; j.days = -8; for (const q of others(S)) if (q.role === 'Works with you' && rel(S, me(S), q).known) { rel(S, q, me(S)).trust = clamp(rel(S, q, me(S)).trust - 12); } story(S, `Found out, and moved back down to ${jobTitle(j).toLowerCase()}`); }
export function promoCheck(S) {
  const j = me(S).job; if (!j || j.id === 'own' || j.level >= 3 || j.path === 'coast' || j.bluff) return; const g = gap(S, j.level + 1);
  if (j.wait) { if (!g.length && j.perf >= 45) { j.wait = false; j.days = 0; trigger(S, 'promoBack'); } return; }
  if (j.perf > 72 && j.days >= 5 + j.level * 5) { j.days = 0; trigger(S, g.length ? 'promoGap' : 'promotion'); }
}
export function bluffShift(S) { // returns how badly today went
  const j = me(S).job; if (!j.bluff) return 0;
  if (!gap(S, j.level).length) { j.bluff = null; log(S, `You realize you've been doing the job properly for a week. You're a real ${jobTitle(j).toLowerCase()} now.`, 'good'); fx(S, me(S), { stress: -12 }); return 0; }
  if (!chance(S, .4)) return 0; j.bluff.slips++; if (j.bluff.slips >= 2 && chance(S, .4)) trigger(S, 'bluffFound'); return 13;
}

// ---------- your people ----------
const CREW = [['Dot', 'she'], ['Marv', 'he'], ['Priti', 'she'], ['Colm', 'he'], ['Big Lou', 'he'], ['Tanya', 'she'], ['Ezra', 'he'], ['Noor', 'she'], ['Gus', 'he'], ['Wendy', 'she'], ['Femi', 'he'], ['Ines', 'she'], ['Trev', 'he'], ['Agnes', 'she'], ['Bogdan', 'he'], ['Kiki', 'she']];
export function hire(S, m = 55) {
  const j = me(S).job, used = [...(j.crew || []).map(c => c.n), ...(j.gone || []), ...Object.values(S.people).map(p => p.name)], pool = CREW.filter(([n]) => !used.includes(n)), [n, pro] = pick(S, pool.length ? pool : CREW.filter(([n]) => !(j.crew || []).some(c => c.n === n)));
  const c = { n, pro, m: clamp(m + int(S, -8, 8)) }; (j.crew ??= []).push(c); return c;
}
export const crewSize = j => (j.id === 'own' ? 1 + j.size : 3);
export function sack(S, n) { const j = me(S).job; j.crew = j.crew.filter(c => c.n !== n); j.gone = [n, ...(j.gone || [])].slice(0, 6); }
export const mood = j => (j.crew?.length ? j.crew.reduce((a, c) => a + c.m, 0) / j.crew.length : 30);
export const cheer = (S, n, not = null) => { for (const c of me(S).job?.crew || []) if (c.n !== not) c.m = clamp(c.m + n); };
export const crewLine = c => (c.out ? 'Looking for another job' : c.m < 38 ? 'Fed up' : c.m < 62 ? 'Fine' : 'Happy');

// ---------- the three ways to go on ----------
export const OPEN = { 1: 600, 2: 1800 };
const PLACES = { food: ['Second Helpings', 'Crumbs & Regrets', 'The Last Resort Café'], trade: ['Level Enough', 'It Was Like That When We Got Here', 'Two Vans'], desk: ['Loose Ends Ltd', 'Best Guess Consulting', 'Per My Last Email'], gym: ['No Refunds Fitness', 'Sweat & Tears'], care: ['Mostly Healed', 'Bedside & Co'], move: ['Handle With Care', 'It Was Already Scratched'] };
const KIND = { dish: 'food', barista: 'food', bartender: 'food', sparky: 'trade', contractor: 'trade', trainer: 'gym', nurse: 'care', warehouse: 'move' };
export function startPath(S, path) {
  const p = me(S), j = p.job; j.path = path; j.wait = false; S.cd.path = S.day + 6; j.crew = null; S.sched = S.sched.filter(e => e.id !== 'numbersFound');
  if (path === 'manage') { for (let i = 0; i < 3; i++) hire(S); story(S, `Started managing people at ${workplace(j)}`); }
  if (path === 'coast') { fx(S, p, { stress: -15 }); story(S, 'Decided work was just work'); }
  if (S.phase !== 'day') return; for (const b of S.blocks) if (b.act === 'work' && !b.done) b.end = hours(j).end;
}
export function openBiz(S, size) {
  const p = me(S), was = p.job; if (S.chain.books) S.chain.books = 0; S.sched = S.sched.filter(e => !['cvFound', 'audit', 'caught', 'skipFound'].includes(e.id));
  charge(S, OPEN[size]); p.job = { id: 'own', path: 'own', perf: 52, level: 0, days: 0, size, uses: JOBS[was.id].uses, from: { id: was.id, level: was.level }, name: pick(S, PLACES[KIND[was.id] || 'desk']), books: [], in: OPEN[size], spell: null, last: S.day };
  while ((p.job.crew || []).length < crewSize(p.job)) hire(S, 62); S.cd.path = S.day + 6; S.blocks = S.blocks.filter(b => b.done || b.act !== 'work'); story(S, `Opened ${p.job.name}`); return p.job;
}
export const takings = j => (j.books?.length ? Math.round(j.books.reduce((a, b) => a + b, 0) / j.books.length) : 0);
export const bizWorth = j => Math.max(0, Math.round((j.perf - 25) * 8 * j.size + Math.max(0, takings(j)) * 2.5));
export const closing = j => 40 * (j.crew?.length || 0); // what you owe everyone on the last day
export function ownShift(S) {
  const p = me(S), j = p.job, sk = (p.skills[j.uses] + p.skills.charm + p.skills.smarts) / 3, why = [];
  let d = (sk - 40) / 13 + (mood(j) - 50) / 18 - (j.size - 1) * .9 - (crewSize(j) - (j.crew?.length || 0)) * 1.2 - (j.perf - 55) * .09 + int(S, -6, 6);
  if (S.focus?.id === 'work') { d += 5; fx(S, p, { stress: 6 }); } if (p.needs.energy < 14) { d -= 7; why.push('exhausted'); } if (p.stress > 78) { d -= 4; why.push('frazzled'); } if (p.habit > 50) { d -= 5; why.push('hungover'); }
  j.perf = clamp(j.perf + d); j.days++; j.last = S.day; fx(S, p, { stress: 3 }); for (const k of new Set([j.uses, 'charm', 'smarts'])) fx(S, p, { [k]: .5 });
  if (j.spell && --j.spell.n < 0) { log(S, j.spell.x > 1 ? 'The rush is over. It was nice being popular.' : 'People are coming back. Nobody says where they were.', j.spell.x > 1 ? '' : 'good'); j.spell = null; }
  if (!j.spell && j.days > 3 && chance(S, .08)) { const up = chance(S, clamp(j.perf / 110, .2, .75)); j.spell = { x: up ? 1.8 : .3, n: int(S, 2, 4) }; log(S, up ? `Word's got around about ${j.name}. There's a line.` : `It's gone very quiet at ${j.name}. You can hear the fridge.`, up ? 'good' : 'bad'); }
  let t = j.size * ((j.perf - 38) * 6 + int(S, -75, 85)); t = Math.round(t > 0 && j.spell ? t * j.spell.x : t); if (is(S, 'storm')) t = Math.min(t, 20);
  bank(S, t); log(S, `${t >= 0 ? `${j.name} made $${t} today, after wages.` : `${j.name} lost $${-t} today.`}${why.length ? ` You were ${why.join(' and ')}, and it showed.` : ''}`, t < 0 || why.length ? 'bad' : ''); if (j.perf < 12) trigger(S, 'bizBust'); return t;
}
function bank(S, t) { const p = me(S), j = p.job; if (t > 0) p.money += t; else if (t < 0) charge(S, -t); book(S, 'The business'); j.books = [t, ...j.books].slice(0, 6); }
export function careerNight(S) {
  const p = me(S), j = p.job; if (!j) return;
  if (j.id === 'own' && j.last !== S.day) { const c = 15 * j.crew.length; j.perf = clamp(j.perf - 5); j.last = S.day; bank(S, -c); log(S, `You weren't at ${j.name} today. It cost you $${c} in wages and a few regulars.`, 'bad'); if (j.perf < 12) trigger(S, 'bizBust'); }
  if (j.crew) {
    for (const c of j.crew) {
      c.m = clamp(c.m + int(S, -6, 5) + (55 - c.m) * .07 - (p.stress > 72 ? 3 : 0));
      if (c.out && c.m >= 36) { c.out = null; log(S, `${c.n} has stopped taking calls in the stairwell.`, 'good'); }
      else if (!c.out && c.m < 26) { c.out = S.day + int(S, 3, 5); log(S, `${c.n} has started taking calls in the stairwell.`, 'bad'); }
      else if (c.out && S.day >= c.out && !S.pending.some(e => e.id === 'crewQuit')) trigger(S, 'crewQuit', null, { n: c.n });
    }
    if (j.crew.length < crewSize(j) && chance(S, .22)) log(S, `You took on someone new at work: ${hire(S).n}.`);
  }
  if (j.path === 'coast') { fx(S, p, { stress: -5, fun: 7, energy: 4 }); const w = partner(S); if (w) { const r = rel(S, w, p); r.aff = clamp(r.aff + .8, -100, 100); r.last = S.day; } for (const k of kidsHome(S)) k.care = clamp(k.care + 5); }
  if (!j.path && j.level >= 2 && !j.bluff && !(S.cd.crossroads > S.day) && !S.pending.some(e => e.id === 'crossroads')) trigger(S, 'crossroads');
}

// ---------- changing your mind, from the Life page ----------
export function careerReason(S, id) {
  const p = me(S), j = p.job; if (!j) return 'You need a job first'; if (S.dead || S.event || S.outcome || S.skip || !['morning', 'day'].includes(S.phase)) return 'Not right now';
  if (p.act?.id === 'work') return 'Not in the middle of a shift';
  if (id === 'sell') return j.id !== 'own' ? 'Nothing to sell' : j.perf < 35 ? 'Nobody would buy it like this' : null;
  if (id === 'close') return j.id !== 'own' ? 'Nothing to close' : null;
  if (j.id === 'own') return 'Sell or close the business first'; if (j.level < 2) return 'You need two promotions first';
  if ((id === 'plain' ? null : id) === (j.path || null)) return 'That\'s what you do now'; if (S.cd.path > S.day) return 'You only just changed'; if (j.bluff && id !== 'coast') return 'Learn the job you have first';
  if (id === 'own1') return p.money < OPEN[1] ? `You need $${OPEN[1]}` : null; if (id === 'own2') return p.money < 900 ? `You need at least $900 of the $${OPEN[2]}` : null; return null;
}
export function changeCareer(S, id) {
  if (careerReason(S, id)) return false; const j = me(S).job;
  if (id === 'sell' || id === 'close') { leaveBiz(S, id === 'sell' ? bizWorth(j) : 0); pump(S); return true; }
  if (id === 'own1' || id === 'own2') { openBiz(S, +id[3]); book(S, 'Opening the business'); log(S, `${me(S).job.name} is open. So are you, to suggestions.`, 'good'); return true; }
  startPath(S, id === 'plain' ? null : id); log(S, { manage: 'You have a team now. They\'re all looking at you.', coast: 'You start leaving at the time it says on the contract. People stare.' }[id] || 'Back to just doing the job. It\'s quieter than you remembered.'); return true;
}
export function leaveBiz(S, price, label = null) { // sold for a price, or closed: everyone gets paid off, and that's that
  const p = me(S), j = p.job, owed = price ? 0 : closing(j); if (price) p.money += price; else charge(S, owed);
  book(S, label || (price ? `Selling ${j.name}` : `Closing ${j.name}`)); story(S, price ? `Sold ${j.name} for $${price}` : `Closed ${j.name}`); log(S, price ? `You sold ${j.name} for $${price}.` : `You closed ${j.name}, and paid everyone's last week: $${owed}.`, price ? 'good' : 'bad');
  endBiz(S); trigger(S, 'afterBiz', null, { from: j.from, name: j.name, sold: !!price }); return owed;
}
export function endBiz(S) { const p = me(S); p.job = null; S.blocks = S.blocks.filter(b => b.done || b.act !== 'work'); S.sched = S.sched.filter(e => !['taxAudit'].includes(e.id)); }
// When you stop being the person who owns it: the parent you left keeps a normal job, and an estate sells at half price.
export function settleBiz(S, p, dead) { const j = p.job; if (j?.id !== 'own') { if (j) { j.crew = null; j.bluff = null; j.wait = false; } return 0; } const n = dead ? Math.round(bizWorth(j) / 2) : 0; p.money += n; p.job = dead ? null : { id: j.from.id, level: j.from.level, perf: 55, days: 0 }; return n; }
export function careerBrewing(S, add) {
  const j = me(S).job; if (!j) return;
  if (j.bluff) { const g = gap(S, j.level); if (g.length) add('You\'re out of your depth at work', `You need ${gapText(g)}. Until then you'll have bad shifts, and they could find out.`, j.bluff.slips > 1); }
  if (j.id === 'own' && j.perf < 34) add(`${j.name} is in trouble`, 'If it hits the floor, you close owing people money. Put a day into it, or sell while you can.', j.perf < 22);
  for (const c of j.crew || []) if (c.out) add(`${c.n} is about to quit`, 'Your people get fed up when you\'re stressed, or when you let them down.');
  if (S.sched.some(e => e.id === 'taxAudit')) add('A creative tax return', 'It could come back to you, and it would cost more than the tax.');
  if (S.sched.some(e => e.id === 'numbersFound')) add('The numbers you fixed', 'Head office has a department for that.');
}
