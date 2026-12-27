// How you treat your body, over years. What you eat, whether you move, whether you smoke. It adds up slowly, and it can be turned round.
// p.hb: diet and active are habits, 0 to 100. smoke is how hooked you are. wear is the damage, 0 to 100. worst is the most it has ever been.
// At two days a year, eating badly and never moving gets most people in their late 50s or 60s. Smoking on top of that brings it forward.
import { JOBS } from './data.js';
import { me, has, age, chance, clamp, fx, log, trigger, partner } from './sim.js';

const FOOD = { cook: 92, juice: 96, cafe: 26, snack: 34, takeout: 6, fries: 6 };
const MOVE = { workout: 100, run: 100, lift: 100, punch: 90, walk: 60, dance: 50 };
const PHYSICAL = { warehouse: 60, trainer: 80, contractor: 55, sparky: 45, dish: 35, bartender: 35, nurse: 40 };
export const hb = p => (p.hb ??= { diet: 62, active: 40, moved: 0, ate: 0, smoke: 0, today: 0, dry: 0, years: 0, patch: 0, wear: 0, worst: 0, told: 0, toldDay: 0 });
export function bodyAct(S, id) { // the player has just finished doing something
  const p = me(S), h = hb(p);
  if (FOOD[id] != null) { h.diet += (FOOD[id] - h.diet) * ({ snack: .07, cafe: .09, juice: .09 }[id] || .15); h.ate++; }
  h.moved = Math.max(h.moved, MOVE[id] || (id === 'work' && PHYSICAL[p.job?.id]) || 0);
  if (id === 'group') h.smoke = Math.max(0, h.smoke - 12);
  if (id === 'patches') { h.patch = S.day + 5; log(S, 'You stick one on. It itches. It\'s supposed to itch.'); }
  if (id === 'smoke') smokeOne(S);
}
// The first ones work best. Anxious people get the most out of it, which is the trap.
export const relief = p => Math.round((has(p, 'anxious') ? 24 : 14) * (1 - hb(p).smoke / 180) * 1 / (1 + hb(p).today * .35));
export function smokeOne(S) {
  const p = me(S), h = hb(p), first = !h.years && !h.smoke; fx(S, p, { stress: -relief(p) }); h.today++; h.dry = 0; h.smoke = clamp(h.smoke + (h.today > 3 ? 2 : 5));
  if (first) log(S, 'You cough for a minute. Then everything gets a bit further away. Oh, that\'s nice.', 'bad'); else if (h.smoke >= 40 && !h.hooked) { h.hooked = true; log(S, 'You counted how many were left, before you counted your money. You\'re a smoker now.', 'bad'); }
}
export const smoker = p => hb(p).smoke >= 25;
export function rate(h, a) { // what a day like this does to you
  let d = 0; if (h.diet < 48) d += (48 - h.diet) / 48 * .95; if (h.active < 22) d += (22 - h.active) / 22 * .62; d += [0, .55, .85, 1.1][Math.min(3, h.today)];
  if (d > 0) return Math.min(1.7, d) * (a < 30 ? .7 : 1);
  return h.diet > 55 && h.active > 28 ? -.5 : -.12;
}
export function bodyNight(S) {
  const p = me(S), h = hb(p), a = age(S, p);
  if (!h.ate) h.diet += (30 - h.diet) * .08; h.active += (h.moved - h.active) * .16;
  if (h.today) { h.years += .5; } else if (h.smoke > 0) {
    h.dry++; const patched = h.patch > S.day; h.smoke = Math.max(0, h.smoke - (patched ? 9 : 5));
    if (h.smoke > 28 && !patched) { fx(S, p, { stress: has(p, 'anxious') ? 11 : 8 }); log(S, 'You didn\'t smoke today. You\'ve told everyone. Twice.'); }
    if (h.dry === 2 && h.smoke > 24) trigger(S, 'dayThree'); if (h.smoke < 20) h.hooked = false;
  }
  h.wear = clamp(h.wear + rate(h, a)); h.worst = Math.max(h.worst, h.wear); h.wear = Math.max(h.wear, h.worst * .4); // some of it never goes
  const top = 100 - Math.max(0, h.wear - 30) * .65; if (p.health > top) p.health = Math.max(top, p.health - 5);
  if (h.years >= 5 && !h.cough) { h.cough = true; trigger(S, 'cough'); }
  if (h.told < 1 && h.wear >= 30) { h.told = 1; trigger(S, 'stairs'); }
  else if (h.told < 2 && h.wear >= 52) { h.told = 2; h.toldDay = S.day; trigger(S, 'cuff'); }
  else if (h.told >= 2 && S.day - h.toldDay >= 3 && h.wear > 66 && chance(S, (h.wear - 60) / 40 * .11)) trigger(S, 'heart');
  h.moved = 0; h.ate = 0; h.today = 0;
}
// ---------- what you can see of it ----------
const eats = h => (h.diet < 25 ? ['Terribly', 1] : h.diet < 48 ? ['Badly', 1] : h.diet < 66 ? ['All right', 0] : ['Well', 0]);
const moves = h => (h.active < 10 ? ['Never', 1] : h.active < 22 ? ['Hardly ever', 1] : h.active < 48 ? ['Enough', 0] : ['A lot', 0]);
const heart = h => (h.wear < 12 ? ['Fine', 0] : h.wear < 30 ? ['A bit worn', 0] : h.wear < 52 ? ['Worn', 1] : h.wear < 67 ? ['In a bad way', 1] : ['Could stop', 1]);
export function bodyLines(S) {
  const h = hb(me(S)), l = [['You eat', ...eats(h)], ['You exercise', ...moves(h)]]; if (h.years || h.today || h.smoke) l.push(['You smoke', ...(h.smoke >= 40 ? ['Every day, more or less', 1] : h.smoke >= 12 ? ['Now and then', 1] : ['Not anymore', 0])]);
  return [...l, ['Your heart', ...heart(h)]];
}
export function causes(p) { const h = hb(p), w = []; if (h.diet < 48) w.push('what you eat'); if (h.active < 22) w.push('never moving'); if (h.smoke >= 25) w.push('smoking'); return w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w.at(-1)}` : w[0] || ''; }
export function bodyBrewing(S, add) {
  const p = me(S), h = hb(p), w = causes(p);
  if (h.told >= 2 && h.wear > 60) add('Your heart', `It could stop.${w ? ` It's ${w}. It's not too late to change that.` : ' You\'re doing the right things now. Keep going.'}`, true);
  else if (h.wear >= 30 && w) add('Your body is keeping count', `It's ${w}. Cook, walk, or go to the gym, and it slowly gets better.`, h.wear >= 52);
  else if (w && age(S, p) >= 25) add('Bad habits', `It's ${w}. You won't feel it for years.`);
  if (h.smoke >= 40) add('Hooked on cigarettes', 'Days without one are stressful. Patches or the support group help you stop.');
}
