// Some mornings the day itself is different. One twist at a time, never one you've had in the last few, and always something you can use.
// notes = what it does to each focus: [text, good for you?]. off = things you can't do today, and why. The rest is read by the rules through is(S, id).
import { ACTIONS } from './data.js';
import { me, chance, pick, fx, log, remember } from './sim.js';
import { spouse, kidsHome, minor, baby, isKin } from './family.js';
import { placeBlocked } from './places.js';

const employed = S => !!me(S).job && me(S).job.id !== 'own';
const going = { goGym: 1, goSchool: 1, bar: 1 }, only = (ids, why) => Object.fromEntries(ids.map(k => [k, why]));
const bigKids = S => kidsHome(S).filter(k => !baby(S, k) && k.where === 'home');
export const TWISTS = {
  heat: { t: 'Heatwave', d: 'You\'ll tire half again as fast, everywhere except the gym, the school and the bar. They have air con. You have a window.', notes: { out: ['Air con', 1], hustle: ['Sweatier than usual', 0] } },
  power: { t: 'The power\'s out', d: 'No TV and no online work until tomorrow. There are candles, though: time with someone is free today, and lands better.', notes: { person: ['Free, and lands better', 1] }, focusOff: { hustle: 'No power' }, off: only(['tv', 'gig'], 'No power') },
  drinks: { if: S => employed(S) && !placeBlocked(S, 'bar'), t: 'Payday drinks', d: 'Everyone from work is going to The Wet Sock, and the boss left a card behind the bar. Getting in and every round are free. Turning up is good for your standing.', notes: { out: ['The bar is free, +8 standing', 1] } },
  street: { t: 'Street party', d: 'Somebody closed the road and nobody asked why. Time with someone is free today and lands better. Resting will only half work, because of the tuba.', notes: { person: ['Free, and lands better', 1], rest: ['Half as good: tuba', 0] } },
  double: { if: employed, t: 'Short-staffed', d: 'They\'re desperate. Today\'s shift pays half as much again, and it\'ll feel like it.', notes: { work: ['Pays half as much again', 1] } },
  strike: { if: S => me(S).job, t: 'No buses', d: 'The drivers are on strike, and they\'re right. Going out and night class are off. Walking to work will cost you energy, and nobody will blame you for calling in sick.', notes: { rest: ['Calling in sick is forgiven today', 1] }, focusOff: { out: 'No buses', class: 'No buses' }, off: only(Object.keys(going), 'No buses') },
  openday: { if: S => me(S).edu < 2, t: 'Open day at the night school', d: 'Classes are free today. There\'s also a sandwich, with its own queue.', notes: { class: ['Free today', 1], out: ['Classes at the school are free', 1] } },
  fair: { t: 'Everyone\'s hiring', d: 'There\'s a job fair in the parking lot. Your odds are a good bit better today, whatever you go for.', notes: { hunt: ['Better odds today', 1] } },
  storm: { t: 'Storm warning', d: 'Nothing\'s open, and there\'s a trampoline in the road. No going out. Resting works half again as well with rain on the window.', notes: { rest: ['Half again as good', 1] }, focusOff: { out: 'Everything\'s shut', class: 'Everything\'s shut' }, off: only([...Object.keys(going), 'walk'], 'Not in this') },
  badnight: { t: 'You didn\'t sleep', d: 'The neighbors argued until four, about a kayak. You\'re starting with less energy. Resting and naps do half as much again today.', notes: { rest: ['Half again as good', 1] }, start: S => fx(S, me(S), { energy: -22 }) },
  sharp: { t: 'You woke up clear', d: 'No reason. It won\'t last. Everything you practice or study today sticks twice as well.', notes: { practice: ['Twice as good', 1], class: ['You\'ll learn twice as much', 1] } },
  order: { t: 'A big order', d: 'Someone online wants four hundred of the thing you do. Hustling pays double today.', notes: { hustle: ['Pays double', 1] } },
  visit: { if: employed, t: 'The regional manager is in', d: 'Whatever you do at work today counts double, good or bad. Don\'t turn up exhausted.', notes: { work: ['Counts double', 1] } },
  bossaway: { if: employed, t: 'Your boss is away', d: 'Golf, or a hearing. Calling in sick won\'t hurt your standing today. Trying to impress anyone won\'t help it.', notes: { work: ['Nobody\'s there to impress', 0], rest: ['Calling in sick is free', 1] } },
  bug: { t: 'Something\'s going around', d: 'Everyone at the gym, the school and the bar is coughing. Going to any of them today will cost you some health.', notes: { out: ['−12 health', 0] } },
  snowday: { if: S => bigKids(S).some(k => minor(S, k) && k.livesWith === S.playerId), t: 'School\'s closed', d: S => `Burst pipe. ${bigKids(S).map(k => k.name).join(' and ')} will be home all day. A day out with a child is free, and counts for a lot more.`, notes: { person: ['Free with a child, and counts for more', 1] } },
  anniv: { if: S => spouse(S)?.where === 'home', t: 'It\'s your anniversary', d: S => `${spouse(S).name} hasn't mentioned it. ${spouse(S).name} is waiting to see if you will. Spend the evening together, or at least go and talk to them.`, notes: { person: S => [`${spouse(S)?.name || 'They'} will remember`, 1] }, end: S => { const q = spouse(S); if (!q || S.twist.done) return; remember(S, q, me(S), 'you forgetting the anniversary', -16, -7); log(S, `${q.name} went to bed early. There was a card on the table, with your name on it.`, 'bad'); } },
};
export const is = (S, id) => S.twist?.d === S.day && S.twist.id === id;
const now = S => (S.twist?.d === S.day ? TWISTS[S.twist.id] : null);
const v = (S, x) => (typeof x === 'function' ? x(S) : x);
export const twist = S => { const t = now(S); return t ? { t: t.t, d: S.twist.text } : null; };
export const note = (S, focus) => { const n = v(S, now(S)?.notes?.[focus]); return n ? { t: n[0], good: !!n[1] } : null; };
export const focusOff = (S, focus) => now(S)?.focusOff?.[focus] || null;
export const actOff = (S, id) => now(S)?.off?.[id] || null;
export function newTwist(S) {
  S.twist = null; if (S.day < 3 || !chance(S, .36)) return;
  S.pastTwists ??= []; const ids = Object.keys(TWISTS).filter(k => !S.pastTwists.includes(k) && (!TWISTS[k].if || TWISTS[k].if(S))); if (!ids.length) return;
  const id = pick(S, ids), t = TWISTS[id]; S.pastTwists = [id, ...S.pastTwists].slice(0, 5); S.twist = { id, d: S.day, text: v(S, t.d) };
  log(S, `${t.t}.`); t.start?.(S);
}
export const twistNight = S => now(S)?.end?.(S);
// ---------- what it changes ----------
export const price = (S, id) => ((is(S, 'openday') && ['class', 'lecture'].includes(id)) || (is(S, 'drinks') && ['bar', 'round'].includes(id)) ? 0 : ACTIONS[id].cost || 0);
export const drain = S => (is(S, 'heat') && !S.at ? 1.5 : 1);
export const effect = (S, id) => (id === 'rest' ? (is(S, 'street') ? .5 : is(S, 'storm') || is(S, 'badnight') ? 1.5 : 1) : id === 'nap' && is(S, 'badnight') ? 1.5 : 1);
export const learning = S => (is(S, 'sharp') ? 2 : 1);
export const freeEvening = (S, q) => is(S, 'power') || is(S, 'street') || (is(S, 'snowday') && minor(S, q) && isKin(q, me(S)));
