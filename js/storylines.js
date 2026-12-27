// Longer stories: a rival, a friend's bad business, a sibling nobody mentioned. Each one lasts weeks and remembers what you did.
// S.arcs holds the ones running: { who, st (the stage waiting to happen), next (the day it can), v (what's been said and done) }.
// Stage events are always triggered from here, never drawn at random, so nothing that thins out repeats can hold one back.
import { PRONOUNS } from './data.js';
import { me, P, others, rel, age, chance, int, pick, clamp, log, story, trigger, partner, makeNpc } from './sim.js';
import { isKin, spouse } from './family.js';
import { sendGuest } from './partner.js';

const pr = p => PRONOUNS[p.pro] || PRONOUNS.they;
const EV = { rival: 'rv', friend: 'fb', sibling: 'sb' };
export const arc = (S, id) => S.arcs?.[id] || null;
export const eventOf = (id, st) => EV[id] + st;
export function go(S, id, st, a = 1, b = a) { const x = arc(S, id); if (x) { x.st = st; x.next = S.day + int(S, a, b); } }
export function end(S, id, how, line) { // one ending each, written down
  const a = arc(S, id); if (!a) return; const q = P(S, a.who); S.lastArc = a; delete S.arcs[id]; (S.arcsDone ??= []).push({ id, how, day: S.day, t: line }); story(S, line);
  if (id === 'friend' && q) q.off = ['sold', 'rich', 'merged', 'friends'].includes(how) ? S.day + 30 : null;
  if (id === 'sibling' && S.guest === a.who) sendGuest(S);
}

// ---------- who it could be ----------
const taken = (S, q) => Object.values(S.arcs).some(a => a.who === q.id);
const free = (S, q) => q.alive && q !== partner(S) && S.affair !== q.id && !isKin(me(S), q) && !taken(S, q) && !q.retired && age(S, q) < 64;
export const START = {
  rival(S) {
    const p = me(S), j = p.job, c = others(S).filter(q => q.role === 'Works with you' && rel(S, p, q).known && free(S, q)); let q = c.length ? pick(S, c) : null;
    if (!q) { q = makeNpc(S, 'Works with you', { age0: p.age0 + int(S, -2, 4) }); for (const [a, b] of [[p, q], [q, p]]) { rel(S, a, b).known = true; rel(S, a, b).aff = 4; } }
    q.job = { id: j.id, perf: 66, level: Math.max(0, j.level - 1), days: 9 };
    return { who: q.id, st: 'Meet', v: { h: 50, job: j.id, why: pick(S, ['greedy', 'sick', 'scared']) } };
  },
  friend(S) {
    const p = me(S), c = others(S).filter(q => rel(S, p, q).known && rel(S, q, p).aff > 8 && free(S, q) && !q.study && q.role !== 'Works with you').sort((a, b) => rel(S, b, p).aff - rel(S, a, p).aff); if (!c.length) return null;
    return { who: c[0].id, st: 'Pitch', v: { h: 50, idea: int(S, 0, 3), truth: pick(S, ['good', 'good', 'doomed', 'doomed', 'crook']), stake: 0, sign: 0 } };
  },
  sibling(S) {
    const p = me(S), folks = (p.parents || []).map(id => P(S, id)).filter(Boolean), old = folks.find(x => x.pro === 'he') || folks[0] || null, a = age(S, p), top = old ? Math.min(62, age(S, old) - 17) : 62, low = old && old.pro !== 'he' ? a + 1 : 21; if (low > top) return null; // the years have to work
    const q = makeNpc(S, '', { age0: clamp(a + int(S, -7, 7), low, top) - (a - p.age0) }), truth = pick(S, ['real', 'real', 'wrong', 'con', 'trouble']);
    q.role = `Says ${pr(q).s}'s family`; q.sib = 'maybe'; makeKin(p, q); const w = spouse(S); if (w) (q.law ??= []).push(w.id); // family from the first knock, whatever turns out to be true: never a romance
    for (const [x, z] of [[p, q], [q, p]]) { const r = rel(S, x, z); r.attr = 0; r.known = true; r.aff = 0; r.trust = 40; }
    return { who: q.id, st: 'Door', v: { truth, via: old?.id || null, dad: !old || old.pro === 'he' ? 'father' : 'mother' } };
  },
};
export function makeKin(a, b) { for (const [x, y] of [[a, b], [b, a]]) if (!(x.kin ??= []).includes(y.id)) x.kin.push(y.id); }
const ready = {
  rival: S => { const j = me(S).job, a = age(S, me(S)); return j && j.id !== 'own' && a >= 26 && a < 56 && (j.level >= 1 ? j.days >= 2 : j.days >= 4); },
  friend: S => { const a = age(S, me(S)); return a >= 27 && a < 57 && me(S).money > 60; },
  sibling: S => { const a = age(S, me(S)); return a >= 28 && a < 58 && S.home !== 'motel'; },
};
export function begin(S, id) { const a = START[id](S); if (!a) return false; S.arcs[id] = { next: S.day + int(S, 1, 2), since: S.day, ...a }; S.arcAt = S.day; return true; }

// ---------- every night ----------
export function arcNight(S) {
  for (const id of Object.keys(S.arcs)) check(S, id);
  const on = Object.keys(S.arcs), had = on.length + S.arcsDone.length; if (on.length >= 2 || S.day - (S.arcAt ?? -99) < 7) return;
  const c = Object.keys(START).filter(id => !S.arcs[id] && !S.arcsDone.some(d => d.id === id) && ready[id](S)); if (!c.length) return;
  if (chance(S, had >= 2 ? .006 : had ? .022 : .055)) begin(S, pick(S, c.includes('rival') ? [...c, 'rival'] : c)); // needs a job you've got somewhere in, so it gets first call when you have one
}
const SETTLED = ['Love', 'Left', 'Biz', 'Sacked', 'Caught'];
function check(S, id) { // the world moves on without asking: people die, get fired, fall in love
  const a = arc(S, id), q = P(S, a.who), p = me(S), now = st => { a.st = st; a.next = S.day; };
  if (!q?.alive) {
    if (id === 'friend' && !['Pitch', 'Estate'].includes(a.st)) return now('Estate'); if (a.st === 'Estate') return;
    return end(S, id, 'died', id === 'rival' ? `${q.name} died, and the two of you never settled it` : id === 'friend' ? `${q.name} died with one last idea` : `${q.name} died, and took the rest of the story along`);
  }
  if (S.day - a.next > 16) return end(S, id, 'faded', id === 'rival' ? `You and ${q.name} forgot what the fight was about` : `Lost touch with ${q.name}`);
  if (id !== 'rival' || SETTLED.includes(a.st)) return;
  if (partner(S) === q) return now('Love'); if (p.job?.id === 'own') return now('Biz');
  if (a.st !== 'Later' && p.job?.id !== a.v.job) {
    if (!p.job || a.v.moved || !['Meet', 'Idea', 'Dirt', 'Post'].includes(a.st) || !chance(S, .5)) return now('Left');
    a.v.moved = 1; a.v.job = p.job.id; q.job = { id: p.job.id, perf: 62, level: 0, days: 0 }; a.next = Math.max(a.next, S.day + 3); log(S, `${q.name} has just started at your new place too. "Small world," says ${q.name}.`, 'bad'); return;
  }
  if (['Meet', 'Idea', 'Dirt', 'Knows', 'Post', 'Boss', 'Under'].includes(a.st) && q.job?.id !== a.v.job) now('Sacked');
}
// A stage waits for the right moment: work things at work, the rest at home.
export function arcMinute(S) {
  if (S.minute % 10 || S.pending.length) return; const p = me(S);
  for (const [id, a] of Object.entries(S.arcs)) {
    if (S.day < a.next || a.told === S.day) continue; const work = id === 'rival' && !['Love', 'Left', 'Biz', 'Later'].includes(a.st);
    if (work ? !(p.act?.id === 'work' && p.act.t > 60) : p.where !== 'home' || S.minute < 570 || p.act?.id === 'sleep') continue;
    a.told = S.day; a.seen = true; trigger(S, eventOf(id, a.st), a.who); return;
  }
}

// ---------- when the person living this stops being you ----------
export function leaveArcs(S, old, dead) { // pays out what was theirs, and returns lines for the next person's story
  const out = [];
  for (const [id, a] of Object.entries(S.arcs || {})) {
    const q = P(S, a.who); if (q) q.off = null;
    if (id === 'friend' && a.v.stake) { const n = Math.round(a.v.stake / 2); old.money += n; out.push(q?.alive ? `${q.name} bought back ${old.name}'s share for $${n}` : `${old.name}'s share of a bad idea was worth $${n}`); }
    else if (dead && id === 'sibling' && a.seen && q?.alive) out.push(`${q.name} came to the funeral, and stood at the back`);
  }
  S.arcs = {}; return out;
}
export const freshArcs = S => ({ arcs: {}, arcsDone: [], arcAt: S.day, lastArc: null });

// ---------- what you can see of it ----------
export function arcLines(S) { // for the Life page: where things stand, never where they're going
  const on = Object.entries(S.arcs || {}).filter(([, a]) => a.seen && P(S, a.who)).map(([id, a]) => {
    const q = P(S, a.who), n = q.name, v = a.v;
    if (id === 'rival') return { on: true, t: `${n}, at work`, d: a.st === 'Later' ? 'It feels finished.' : a.st === 'Boss' || a.st === 'Under' ? `${n} is above you now.` : v.h > 65 ? 'It\'s become a thing. People go quiet when you\'re both in the kitchen.' : v.h < 36 ? 'You nearly get along. It\'s confusing for everybody.' : 'You both want the same thing, and there\'s one of it.' };
    if (id === 'friend') return { on: true, t: `${n}'s big idea`, d: `${v.stake ? `You have $${v.stake} in it.` : 'You have no money in it.'}${v.sign ? ` Your name is on a $${v.sign} loan.` : ''} ${v.saw ? 'You\'ve seen the books, so you know what you know.' : a.st === 'Open' ? 'It hasn\'t opened yet.' : 'You haven\'t seen the books.'}` };
    return { on: true, t: `${n}, who knocked`, d: v.proof ? 'You\'ve seen a piece of paper about it.' : v.test ? 'There\'s a test at a lab with both your names on it.' : `${S.guest === q.id ? 'On your sofa. ' : ''}You only have ${pr(q).p} word for it.` };
  });
  return [...on, ...(S.arcsDone || []).filter(d => d.how !== 'faded').map(d => ({ on: false, t: d.t, d: '' }))];
}
export function arcBrewing(S, add) {
  const r = arc(S, 'rival'), b = arc(S, 'friend'), s = arc(S, 'sibling'), nm = a => P(S, a.who).name;
  if (r?.seen && r.v.h > 65 && !['Later', ...SETTLED].includes(r.st)) add(`${nm(r)} is keeping score`, 'It gets worse until one of you wins, or one of you is nice.');
  if (r?.v.dirt) add(`What you know about ${nm(r)}`, 'It works on them. If it\'s found on you, it works on you.');
  if (b?.v.sign) add(`${nm(b)}'s loan`, `If ${nm(b)} can't pay, you owe the $${b.v.sign}.`, true);
  if (b?.st === 'Raid') add(`The books at ${nm(b)}'s place`, 'Your name is in them now, next to the numbers.', true);
  if (s?.v.hid) add('A letter from a lab', `You know what it says. ${nm(s)} doesn't.`);
  if (s?.v.truth === 'trouble' && s.st === 'Turn' && s.seen) add('A car across the road', `It's been there two days. ${nm(s)} keeps the curtains shut.`, true);
}
