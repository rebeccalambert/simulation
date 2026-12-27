// Bad ideas you choose yourself: getting drunk, taking something, taking somebody else's things.
// Nothing here is ever picked for you. Every crime shows its odds, the take and the sentence first, and those are the numbers used.
// S.drunk = 0 to 100, now. S.peak = the most it got today. S.hung = how bad this morning is (0 to 2). S.vice = everything else.
import { ACTIONS, PRONOUNS } from './data.js';
import { me, P, others, rel, has, chance, int, pick, clamp, fx, log, pop, story, remember, later, trigger, book, partner, aftermath, objs, owner, workplace } from './sim.js';
import { minor, baby, lives, isKin, kidsHome } from './family.js';
import { jail } from './events.js';
import { leaveVenue } from './places.js';
import { DARES, spiteReason, spiteDone, grudgeBrewing } from './grudges.js';

const pr = p => PRONOUNS[p.pro] || PRONOUNS.they, f = (S, o) => fx(S, me(S), o);
export const freshVice = () => ({ up: 0, down: 0, calmDay: -9, plan: null, barred: 0, did: [], told: null, known: {}, wrongs: {}, foes: [], black: {}, at: {}, smashed: [], careful: null });
export const hurt = (S, n) => { const p = me(S); p.health = Math.max(Math.min(p.health, 6), p.health - n); }; // a bad night never kills you by surprise

// ---------- drink ----------
const AT = [18, 42, 75], WORD = ['', 'Tipsy', 'Drunk', 'Wasted'];
export const level = S => AT.filter(x => (S.drunk || 0) >= x).length;
export const drunkWord = S => WORD[level(S)];
export const mixing = S => S.vice?.calmDay === S.day;
export function sip(S, n = 24) {
  const p = me(S), was = S.drunk || 0, l = level(S); S.drank = true;
  S.drunk = clamp(was + n * (p.needs.hunger < 25 ? 1.35 : 1) * (1 - p.habit / 250)); S.peak = Math.max(S.peak || 0, S.drunk);
  if (mixing(S) && chance(S, .6)) return trigger(S, 'slowBreath');
  if (l === 3 && S.drunk >= 97) return trigger(S, 'collapse');
  if (l < 3 && level(S) === 3) trigger(S, 'wasted'); else if (l < 2 && level(S) === 2) log(S, 'You\'re drunk. Everything is a good idea now.', 'bad');
}
export const soak = (S, n) => { S.drunk = Math.max(0, (S.drunk || 0) - n); };
export function getHome(S) { const p = me(S); if (S.at) leaveVenue(S); p.where = 'home'; p.act = null; p.queue = []; p.pos = { f: objs(S).door.f, x: objs(S).door.x }; }
export function viceMinute(S) { // fades, and is noticed
  const p = me(S); if (!S.drunk) return; soak(S, p.act?.id === 'nap' && p.act.phase === 'do' ? .3 : .1); const l = level(S);
  if (l < 2 || p.where !== 'home' || S.minute % 20) return; const told = S.vice.told; if (told?.d === S.day && told.l >= l) return; const first = told?.d !== S.day;
  const awake = q => q.where === 'home' && q.act?.id !== 'sleep', w = partner(S); let any = false;
  if (w && awake(w)) { any = true; remember(S, w, p, l > 2 ? 'the state of you that night' : 'you, drunk, in the hallway', l > 2 ? -10 : -5, l > 2 ? -7 : -3); pop(S, w.id, '😒'); log(S, `${w.name} watched you miss the chair.`, 'bad'); }
  for (const k of kidsHome(S)) if (!baby(S, k) && awake(k)) { any = true; if (first) { k.sawDrunk = S.day; k.stress = clamp(k.stress + 6); rel(S, k, p).aff = clamp(rel(S, k, p).aff - 3, -100, 100); log(S, `${k.name} asked why you're talking like that.`, 'bad'); } }
  if (any) S.vice.told = { d: S.day, l };
}
export function sleepItOff(S, hrs) { // the morning after
  const p = me(S), top = S.peak || 0; soak(S, hrs * 14); S.peak = 0; S.hung = top >= AT[2] ? 2 : top >= AT[1] ? 1 : 0; if (!S.hung) return;
  fx(S, p, { energy: -10 * S.hung, stress: 5 * S.hung }); hurt(S, S.hung); log(S, S.hung > 1 ? 'You wake up in stages, and regret each one.' : 'You wake up with a headache shaped like last night.', 'bad');
}

// ---------- pills ----------
export const tolerance = S => S.chain.pills || 0;
const HEART = 'Your heart has been skipping. This could be the one';
export function pillRisk(S, id) { // what a person should know before taking it, worst first
  if (id === 'takeDown' && level(S)) return 'You\'ve been drinking. The two together can stop your breathing.';
  if (tolerance(S) >= 3) return `${HEART}.`; return null;
}
function take(S, id) {
  const n = tolerance(S), risky = id === 'takeDown' && level(S) > 0; S.chain.pills = n + 1; S.chain.pillsDay = S.day;
  if (id === 'takeUp') {
    S.vice.up--; f(S, { energy: Math.max(20, 55 - n * 8), stress: 5, fun: 6 }); if (!S.sched.some(e => e.id === 'pillsCrash')) later(S, 2, 'pillsCrash');
    if (n >= 3 && chance(S, .4)) trigger(S, 'pillsHeart');
    return n ? 'It works, a bit less than last time. You organize the spices by how you feel about them.' : 'Oh, hello. You could do anything. You do the grouting.';
  }
  S.vice.down--; S.vice.calmDay = S.day; f(S, { stress: -Math.max(10, 38 - n * 7), energy: -8, fun: 4 }); if (!S.sched.some(e => e.id === 'calmCrash')) later(S, 2, 'calmCrash');
  if (risky ? chance(S, .6) : n >= 3 && chance(S, .4)) trigger(S, 'slowBreath');
  return n ? 'Everything goes quiet, but not as quiet as before.' : 'Somebody turns the world down. All your problems are still there. They\'re just in another room.';
}
export function dryNight(S) { // nights without, once your body has got used to it
  if (tolerance(S) >= 3 && S.chain.pillsDay !== S.day) { f(S, { stress: 8, energy: -6 }); log(S, 'You didn\'t take anything today. Your body has questions.', 'bad'); }
}
export const getClean = (S, n) => { if (tolerance(S)) S.chain.pills = Math.max(0, S.chain.pills - n); };

// ---------- crime ----------
const seen = (S, q) => rel(S, me(S), q).known;
const JOBS_DONE = S => S.vice.did.filter(d => S.day - d < 10).length;
export const jailDays = (S, n) => n + (S.record ? 1 : 0);
const days = n => `${n} days in jail and a $100 fine`;
export const CRIMES = {
  shoplift: { base: .66, sk: { handiness: .002, charm: .002 }, max: .92, take: [15, 45], heat: 7, risk: S => (S.record ? `${days(2)}. You have a record` : 'A $60 fine, and a photo by the till') },
  pocket: { base: .5, sk: { handiness: .0045 }, max: .88, take: [20, 70], heat: 7, risk: () => 'A punch, and you\'re barred for four days' },
  dip: { base: .52, sk: { handiness: .0045 }, max: .88, cap: 90, share: .4, heat: 4, risk: (S, q) => `${q.name} would never forget it` },
  wallet: { base: .72, sk: { handiness: .002, charm: .0015 }, max: .93, cap: 90, share: .35, heat: 0, risk: (S, q) => `${q.name} lives with you. You'd be having breakfast` },
  burgle: { base: .46, sk: { handiness: .0038 }, max: .85, cap: 280, share: .6, heat: 16, plan: 1, risk: (S, q) => (friendly(S, q) ? `${q.name} wouldn't call the police. It might be worse` : `${days(jailDays(S, 3))}`) },
  breakin: { base: .34, sk: { handiness: .004, fitness: .001 }, max: .82, take: [140, 380], heat: 24, plan: 1, risk: S => `${days(jailDays(S, 4))}, or a bad fall` },
  shop: { base: .22, sk: { charm: .002, fitness: .0025 }, max: .72, take: [200, 520], heat: 42, plan: 1, risk: S => `${days(jailDays(S, 6))}. That's three years. You'd probably get hurt` },
};
const friendly = (S, q) => rel(S, q, me(S)).aff > 40 || isKin(q, me(S));
export const takeOf = (S, id, q) => { const c = CRIMES[id]; if (c.take) return c.take; const hi = Math.min(c.cap, Math.floor((q?.money || 0) * c.share)); return [Math.ceil(hi / 2), hi]; };
export function oddsOf(S, id, who = null) { // rounded to the nearest 5%, and that rounded number is the one used
  const c = CRIMES[id] || DARES[id], p = me(S), q = who && P(S, who), good = [], bad = []; let o = c.base;
  for (const [k, w] of Object.entries(c.sk)) { o += p.skills[k] * w; if (p.skills[k] >= 25) good.push(`${k} ${Math.floor(p.skills[k])}`); }
  const pl = S.vice.plan; if (c.plan && pl && pl.id === id && pl.who === who && S.day - pl.d < 8) { o += .1 * pl.n; good.push(`you've watched the place${pl.n > 1 ? ' twice' : ''}`); }
  const minus = (n, t) => { o -= n; bad.push(t); };
  const l = level(S); if (l > 1) minus(.18, l > 2 ? 'you\'re wasted' : 'you\'re drunk'); else if (l) minus(.05, 'you\'re tipsy');
  if (p.stress > 75) minus(.1, 'your hands are shaking'); if (p.needs.energy < 15) minus(.08, 'you\'re exhausted'); if (S.heat > 12 && !c.quiet) minus(Math.min(.25, S.heat / 220), 'the police are curious');
  const n = c.quiet ? 0 : JOBS_DONE(S); if (n) minus(Math.min(.24, n * .05), 'you\'ve done this a lot lately'); if (id === 'wallet' && q.where === 'home' && q.act?.id !== 'sleep') minus(.15, `${q.name} is home`);
  c.mod?.(S, q, (x, t) => { o += x; good.push(t); }, minus);
  return { p: Math.round(clamp(o, .05, c.max) * 20) / 20, good, bad };
}
const loot = (S, id, q) => { const [a, b] = takeOf(S, id, q), n = int(S, a, b); if (q) q.money -= n; me(S).money += n; S.heat = clamp(S.heat + CRIMES[id].heat); S.vice.did.push(S.day); S.vice.plan = null; return n; };
const guilt = (S, n) => f(S, { stress: n * (has(me(S), 'loyal') || has(me(S), 'anxious') ? 1.6 : has(me(S), 'reckless') ? .5 : 1) });
export function nicked(S, t, n) { // caught, properly
  S.vice.did.push(S.day); S.vice.plan = null; S.vice.up = S.vice.down = 0; const p = me(S), w = partner(S);
  if (w) remember(S, w, p, 'the call from the police station', -14, -16); for (const k of kidsHome(S)) k.stress = clamp(k.stress + 12);
  return jail(S, t, jailDays(S, n) - 2);
}
function ashamed(S, q, what, aff, trust) { S.vice.did.push(S.day); S.vice.plan = null; remember(S, q, me(S), what, aff, trust); f(S, { stress: 12 }); q.stress = clamp(q.stress + 10); }
const DEED = {
  shoplift: [S => { const n = loot(S, 'shoplift'); f(S, { fun: 10 }); guilt(S, 4); return pick(S, [`You sell it in the parking lot for $${n}. It was cheese. It was all cheese.`, `$${n}, once you've sold it on. Your heart's going like you did something interesting.`, `You walk out with a coat you didn't walk in with, and get $${n} for it. The alarm doesn't care. It's never cared.`]); },
    S => { S.heat = clamp(S.heat + 8); if (S.record) return nicked(S, '"Can you empty your pockets?" You can. It takes a while. Then they look up your name.', 1); S.vice.did.push(S.day); f(S, { money: -60, stress: 14 }); return 'The guard is about seventy, and very disappointed. It\'s a $60 fine. They take your photo and put it by the till, next to someone who looks just like you.'; }],
  pocket: [S => { const n = loot(S, 'pocket'); f(S, { fun: 8 }); guilt(S, 5); return pick(S, [`$${n} and a photo of a dog. You keep looking at the dog.`, `$${n}. He buys a round with his card, and hands you one. "You look like you need it."`, `$${n} and a loyalty card, one stamp short of a free coffee. That's the part you feel bad about.`]); },
    S => { S.vice.did.push(S.day); S.vice.barred = S.day + 4; S.heat = clamp(S.heat + 6); hurt(S, 12); f(S, { stress: 12 }); getHome(S); return 'There\'s already a hand in that pocket. It\'s his. He hits you with the other one. You\'re barred for four days, and the whole of The Wet Sock claps you out.'; }],
  dip: [(S, q) => { const n = loot(S, 'dip', q); guilt(S, 9); found(S, q, n, .4); return `$${n}, out of ${q.name}'s jacket, while ${pr(q).s}'s telling you a story about ${pr(q).p} week. You nod in the right places.`; },
    (S, q) => { ashamed(S, q, 'your hand in the wrong jacket', -34, -40); return `"Are you cold?" says ${q.name}. "Why are you in my jacket?" It's a kind question. Then ${pr(q).s} sees your hand.`; }],
  wallet: [(S, q) => { const n = loot(S, 'wallet', q); guilt(S, 10); found(S, q, n, .45); return pick(S, [`You take $${n} and leave the rest, so it looks natural. You leave the wallet at a natural angle.`, `$${n}. There's a list in there, too. It says "milk, stamps, something nice for ${me(S).name}."`]); },
    (S, q) => { ashamed(S, q, 'you going through that wallet', -26, -38); if (q.id === S.roommateId && q.id !== me(S).partner && rel(S, q, me(S)).aff < -25) later(S, 1, 'roommateLeaves', q.id); return `${q.name} is in the doorway. You're holding ${pr(q).p} wallet. "I was looking for a pen," you say. There's no pen. There's never been a pen.`; }],
  burgle: [(S, q) => { const n = loot(S, 'burgle', q); guilt(S, 14); found(S, q, n, .5); return `You know where ${pr(q).s} keeps it. That's the whole trick. You were told, once, as a joke. You leave with $${n}, and water the plant on the way out.`; },
    (S, q) => { const kind = friendly(S, q); ashamed(S, q, 'finding you in the kitchen', kind ? -55 : -70, -70); if (!kind) return nicked(S, `The light comes on. ${q.name} is holding a tennis racket, and then a phone.`, 3); return `The light comes on. It's ${q.name}, in socks. ${pr(q).s[0].toUpperCase() + pr(q).s.slice(1)} doesn't shout. "What do you need?" says ${q.name}. "What do you need, that you couldn't ask?" You go home. Nobody calls anybody.`; }],
  breakin: [S => { const n = loot(S, 'breakin'); f(S, { fun: 8 }); guilt(S, 12); seenYou(S, .25); story(S, 'Broke into a house'); return pick(S, [`They've got a drawer just for batteries. They've got a drawer for everything. You leave with $${n}, and a feeling about drawers.`, `$${n} and a watch that turns out to be from a cereal box. There's a height chart on the kitchen door. You try not to read the names.`]); },
    S => { if (chance(S, .35)) { S.vice.did.push(S.day); S.vice.plan = null; S.heat = clamp(S.heat + 26); hurt(S, 24); f(S, { stress: 18 }); return 'You were halfway in when the dog introduced itself. You leave through a different window, which was closed. You get away. You leave some of yourself behind.'; } return nicked(S, 'They were home. They were all home. It was somebody\'s birthday. You stood there in the dark, and they yelled "surprise."', 4); }],
  shop: [S => { const n = loot(S, 'shop'); f(S, { stress: 14 }); guilt(S, 14); seenYou(S, .4); story(S, 'Robbed the corner shop'); return pick(S, [`$${n}. He gives it to you in a bag. "You want a receipt?" he says, because he's said it nine thousand times. You say "no, thank you."`, `$${n}. You ran so fast that you're now in a town you don't know. You have to ask for directions. You say please.`]); },
    S => { hurt(S, chance(S, .6) ? 20 : 4); return nicked(S, '"Is that you?" says the man behind the counter. He\'s sold you milk since you were eighteen. He sounds so sorry when he presses the button.', 6); }],
};
function found(S, q, n, odds) { q.robbed = S.day; if (chance(S, odds)) later(S, int(S, 1, 3), 'missing', q.id, { amt: n }); }
function seenYou(S, odds) { if (chance(S, odds)) later(S, int(S, 2, 4), 'poster'); }

// ---------- all of it, as things you can do ----------
const DEEDS = {
  buyUp: { name: 'Buy something to stay awake', obj: 'booth', mins: 15, cost: 30, icon: '💊', bar: 1 },
  buyDown: { name: 'Buy something to calm down', obj: 'booth', mins: 15, cost: 30, icon: '💊', bar: 1 },
  takeUp: { name: 'Take something to stay awake', obj: 'counter', mins: 5, icon: '💊' },
  takeDown: { name: 'Take something to calm down', obj: 'counter', mins: 5, icon: '💊' },
  textEx: { name: 'Text an ex', obj: 'sofa', mins: 10, icon: '📱', any: 1 },
  tellBoss: { name: 'Tell your boss the truth', obj: 'sofa', mins: 10, icon: '📧', any: 1 },
  sing: { name: 'Sing to everyone', obj: 'sofa', mins: 15, icon: '🎤', any: 1 },
  scout: { name: 'Watching the place', obj: 'door', mins: 60, away: true, icon: '👀' },
  shoplift: { name: 'Shoplift', obj: 'door', mins: 40, away: true, from: 480, until: 1320, icon: '🧥' },
  pocket: { name: 'Pick a stranger\'s pocket', obj: 'booth', mins: 20, icon: '🤏', bar: 1 },
  dip: { name: 'Pick their pocket', obj: 'booth', mins: 15, icon: '🤏', bar: 1, who: 1 },
  wallet: { name: 'Go through their wallet', obj: 'counter', mins: 10, icon: '👛', who: 1 },
  burgle: { name: 'Rob their place', obj: 'door', mins: 80, away: true, from: 600, icon: '🔦', who: 1 },
  breakin: { name: 'Break into a house', obj: 'door', mins: 100, away: true, from: 1140, icon: '🔦' },
  shop: { name: 'Rob the corner shop', obj: 'door', mins: 60, away: true, from: 480, until: 1440, icon: '🥷' },
};
for (const [k, d] of Object.entries(DEEDS)) ACTIONS[k] = { fx: {}, deed: true, out: !!d.bar, ...d };
export const exes = S => others(S).filter(q => q.ex && q.alive && q.id !== me(S).partner && seen(S, q) && !isKin(me(S), q));
export function deedReason(S, id, who) {
  const p = me(S), a = ACTIONS[id], v = S.vice, q = who && P(S, who);
  if (p.where === 'venue' ? S.at !== 'bar' || (!a.bar && !a.any) : p.where !== 'home') return 'You\'re out'; if (p.where === 'home' && a.bar) return 'Not here';
  if (a.cost && p.money < a.cost) return `You need $${a.cost}`; if (a.from && S.minute < a.from) return a.from > 1000 ? 'Wait until it\'s dark' : 'Not open yet'; if (a.until && S.minute > a.until) return 'Closed for today';
  if (a.spite) return spiteReason(S, id, who);
  if (id === 'takeUp' && !v.up || id === 'takeDown' && !v.down) return 'You don\'t have any. Someone at The Wet Sock might';
  if (id.startsWith('take') && S.pending.length) return 'Not right now';
  if (['textEx', 'tellBoss', 'sing'].includes(id) && level(S) < 2) return 'You\'re not drunk enough to think this is a good idea';
  if (id === 'textEx') return exes(S).length ? null : 'You have no ex to text';
  if (id === 'tellBoss') return !p.job ? 'You don\'t have a boss' : owner(S) ? 'You\'re the boss' : v.boss === S.day ? 'You already did' : null;
  if (id === 'sing') return v.sang === S.day ? 'They\'ve heard it' : null;
  if (id === 'scout') return null;
  if (a.who) {
    if (!q?.alive || q === p || minor(S, q)) return 'Not them'; if (!seen(S, q)) return 'You haven\'t met'; const home = lives(S, q) || S.guest === q.id;
    if (id === 'wallet' && !home || id === 'burgle' && home) return 'They don\'t live there'; if (id === 'dip' && q.where !== 'venue') return 'They\'re not here'; if (id === 'burgle' && q.where === 'home') return 'They\'re standing right there';
    if (S.day - (q.robbed ?? -9) < 4) return 'Not again. Not so soon'; if (takeOf(S, id, q)[1] < 10) return 'They have less than you do';
  }
  return null;
}
export const plan = (S, id, who) => { const x = S.vice.plan; return x && x.id === id && x.who === (who || null) && S.day - x.d < 8 ? x.n : 0; };
export function deedDone(S, a) { // what actually happened. Crimes use the odds you were shown
  const id = a.id, q = a.who && P(S, a.who), v = S.vice, p = me(S);
  if (q && !q.alive) return; if (ACTIONS[id].spite) return spiteDone(S, a, DARES[id] ? a.arg?.odds ?? oddsOf(S, id, a.who).p : 1);
  if (id === 'scout') { const t = a.arg, n = plan(S, t.id, t.who); v.plan = { id: t.id, who: t.who || null, n: Math.min(2, n + 1), d: S.day }; return log(S, n ? 'You watch the place again. You know its bins better than your own.' : 'You watch the place for an hour. The lights go off at the same time as yours.'); }
  if (id === 'buyUp' || id === 'buyDown') { v[id === 'buyUp' ? 'up' : 'down'] += 2; S.heat = clamp(S.heat + 3); return log(S, `A person called Uncle shakes your hand, and now there's something in it. ${id === 'buyUp' ? 'For staying awake' : 'For calming down'}, twice.`); }
  if (CRIMES[id]) { const ok = chance(S, a.arg?.odds ?? oddsOf(S, id, a.who).p); return aftermath(S, `${ok ? '' : 'Caught: '}${{ shoplift: 'shoplifting', pocket: 'a stranger\'s pocket', dip: `${q?.name}'s pocket`, wallet: `${q?.name}'s wallet`, burgle: `${q?.name}'s place`, breakin: 'somebody\'s house', shop: 'the corner shop' }[id]}`.replace(/^./, c => c.toUpperCase()), () => DEED[id][ok ? 0 : 1](S, q)); }
  if (id === 'takeUp' || id === 'takeDown') return aftermath(S, id === 'takeUp' ? 'Wide awake' : 'Quiet', () => take(S, id));
  if (id === 'textEx') return aftermath(S, 'You up?', () => {
    const x = q || pick(S, exes(S)); if (!x) return 'You look for the number. You deleted it. Good for you.'; const w = partner(S);
    if (w && chance(S, .4)) { S.suspicion = clamp(S.suspicion + 22); remember(S, w, p, `the message to ${x.name}`, -10, -14); f(S, { stress: 12 }); return `You wrote "i still have your lamp." You sent it to ${w.name}.`; }
    if (chance(S, .3)) { remember(S, x, p, 'a message about a lamp', 7, 2); f(S, { social: 18, stress: -8, fun: 8 }); return `"I miss the lamp too," writes ${x.name}. You put the phone down very carefully, as if it were asleep.`; }
    remember(S, x, p, 'eleven messages about a lamp', -7, -4); f(S, { stress: 10, social: 6 }); return `You send eleven messages. ${x.name} has seen all eleven. The last one is just the word "lamp."`;
  });
  if (id === 'tellBoss') return aftermath(S, 'Dear all', () => {
    v.boss = S.day; f(S, { stress: -16, fun: 20 }); if (chance(S, .2)) { f(S, { perf: 8 }); return `You tell your boss at ${workplace(p.job)} everything that's wrong with it. The reply comes at six in the morning. "Finally," it says.`; }
    f(S, { perf: -22 }); if (p.job.perf < 12) trigger(S, 'fired'); else p.job.warned = true; return `You explain, in detail, what's wrong with ${workplace(p.job)}. You attach a drawing. You copy in a supplier.`;
  });
  if (id === 'sing') return aftermath(S, 'By popular demand', () => {
    v.sang = S.day; f(S, { fun: 20, social: 12, stress: -10 }); if (S.at) { p.skills.charm = clamp(p.skills.charm + .5); return 'You get up on the table and sing the whole thing. All of it, including the drums. The Wet Sock has never been so quiet, and then it\'s never been so loud.'; }
    for (const o of others(S)) if (o.where === 'home') remember(S, o, p, 'the concert', -5, 0); if (chance(S, .15)) { S.heat = clamp(S.heat + 6); return 'You sing out of the window. A police car slows down to listen. They write something in a notebook. You hope it\'s about your voice.'; }
    return 'You sing out of the window. Somebody across the road joins in, and then somebody shouts, and then a dog has a view as well.';
  });
}

// ---------- what's visible ----------
export function viceBrewing(S, add) {
  const l = level(S), v = S.vice; if (!v) return;
  if (l > 1) add(l > 2 ? 'You\'re wasted' : 'You\'re drunk', l > 2 ? 'Another drink could put you in the hospital. Water, food, bed.' : 'You\'re worse at everything, and you don\'t know it. Food and sleep help.', l > 2);
  if (S.chain.od && me(S).habit > 40) add('The doctor was clear', 'You nearly drank yourself to death. If you get that bad again, you might not wake up.', me(S).habit > 60);
  if (S.hung) add(S.hung > 1 ? 'A terrible hangover' : 'Hungover', 'Today is harder than it should be. It\'s gone by tomorrow.');
  if (mixing(S)) add('You took something to calm down', 'Don\'t drink today. The two together can stop your breathing.', true);
  if (S.sched.some(e => e.id === 'calmCrash')) add('The quiet won\'t last', 'What you turned down comes back louder.');
  for (const e of S.sched) if (e.id === 'missing' && P(S, e.who)?.alive) add(`${P(S, e.who).name}'s money`, 'They might notice it\'s gone.');
  grudgeBrewing(S, add);
  if (S.sched.some(e => e.id === 'poster')) add('Somebody may have seen you', 'You keep thinking about that camera.', true);
}
