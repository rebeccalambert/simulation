// Bad ideas about people, and bad temper: affairs, phones, rumors, sabotage, blackmail, fights, broken plates, revenge. And what comes back.
// Same rules as vices.js: only ever chosen by you, and the odds and the risk you see are the ones used.
// Never aimed at children, family, or (for anything rough) the people you live with. Temper at home is only ever aimed at things.
// S.vice.known = what you know about people. wrongs = who has really done something to you. foes = who is going to do something back.
import { ACTIONS, PRONOUNS } from './data.js';
import { me, P, others, rel, has, age, chance, int, pick, clamp, fx, log, story, remember, later, trigger, partner, aftermath, workplace, wantsRomance, makeNpc } from './sim.js';
import { minor, baby, lives, isKin, kidsHome, maybeConceive } from './family.js';
import { hurt, getHome, level, nicked, jailDays } from './vices.js';
import { arc } from './storylines.js';

const pr = p => PRONOUNS[p.pro] || PRONOUNS.they, cap = s => s[0].toUpperCase() + s.slice(1), f = (S, o) => fx(S, me(S), o);
const seen = (S, q) => rel(S, me(S), q).known, aff = (S, q) => rel(S, q, me(S)).aff;
const days = n => `${n} days in jail and a $100 fine`;
const guilt = (S, n) => f(S, { stress: n * (has(me(S), 'loyal') || has(me(S), 'anxious') ? 1.6 : has(me(S), 'reckless') ? .5 : 1) });
export const outsider = (S, q) => !!q && q.alive && q !== me(S) && !minor(S, q) && !isKin(me(S), q) && q.id !== me(S).partner; // the only people any of this can be done to
const elsewhere = (S, q) => outsider(S, q) && !lives(S, q) && S.guest !== q.id;

// ---------- what you know ----------
export const SECRETS = ['made up the degree on the wall', 'hasn\'t paid any tax since the flood', 'takes a bit out of the office birthday fund', 'gets paid for a bad back, and plays squash', 'hit a parked car, looked at it, and drove off', 'sold a ring, and then told the insurance it was stolen', 'wrote every one of those references personally', 'won the cake contest with a cake from a shop'];
export function secretOf(S, q) { // only things you found out in this life
  if (!q) return null; const r = arc(S, 'rival'), b = arc(S, 'friend');
  if (r?.who === q.id && (r.v.dirt || r.v.knows) && r.v.why !== 'scared') return r.v.why === 'sick' ? 'has a second job, at night, that isn\'t allowed' : 'puts eleven dinners a week on expenses';
  if (b?.who === q.id && b.v.saw && b.v.truth === 'crook') return 'takes money out of the business every Friday';
  const k = S.vice.known[q.id]; return k ? SECRETS[k.k] : null;
}
export function learn(S, q) { if (!outsider(S, q) || S.vice.known[q.id]) return false; q.secret ??= int(S, 0, SECRETS.length - 1); S.vice.known[q.id] = { k: q.secret, d: S.day }; log(S, `So ${q.name} ${SECRETS[q.secret]}. You didn't ask. You know it now.`); return true; }
export function overheard(S, kind, q) { // talking to people, sometimes you're told a thing
  if (kind === 'deep' && chance(S, .15)) learn(S, q);
  if (kind === 'gossip' && chance(S, .2)) { const c = others(S).filter(o => o !== q && seen(S, o) && outsider(S, o) && !S.vice.known[o.id]); if (c.length) learn(S, pick(S, c)); }
}

// ---------- who has wronged you ----------
export function wronged(S, q, t) { if (outsider(S, q) || q?.id === me(S).partner) S.vice.wrongs[q.id] = { t, d: S.day }; }
export const wrongOf = (S, q) => { const w = q && S.vice.wrongs[q.id]; return w && S.day - w.d < 40 ? w.t : null; };
export function noteWrong(S, id, q, e) { // called whenever something happens to you
  if (id === 'cryptoLose') wronged(S, q, 'your $80'); if (id === 'rumor') wronged(S, q, 'the things they said about you'); if (id === 'rvKnows') wronged(S, q, 'using what they knew against you');
  if (id === 'fbCrook' && arc(S, 'friend')?.v.stake) wronged(S, q, 'the money they took from you');
  if (id === 'cheatedOn') { wronged(S, q, 'cheating on you'); const o = others(S).filter(x => x !== q && seen(S, x) && outsider(S, x) && !lives(S, x) && wantsRomance(S, q, x) && wantsRomance(S, x, q)); if (o.length) { const x = pick(S, o); e.data = { ...e.data, with: x.name }; wronged(S, x, `going behind your back with ${q.name}`); } }
  if (id === 'breakin' && chance(S, .5)) later(S, int(S, 3, 6), 'yourLamp');
}

// ---------- the things themselves ----------
const RIVAL = (S, q) => arc(S, 'rival')?.who === q.id;
const share = q => Math.min(150, Math.floor(Math.max(0, q.money) * .5));
const seenOut = S => `${partner(S)?.name} hears about it`;
const same = (S, q) => { const j = me(S).job; return j && j.id !== 'own' && q.role === 'Works with you' && q.job?.id === j.id; };
const firedNow = S => me(S).job && me(S).job.perf - 32 < 12;
export const DARES = {
  affairQuiet: { base: .78, sk: { charm: .002 }, max: .95, quiet: 1, label: (S, q) => tryst(S, q, 'the careful way'), gain: 'An evening where nobody needs anything from you', win: 'Nobody seeing you', risk: seenOut, note: 'Two trains, a different town, and cash: $45. While you\'re careful, suspicion grows at half the speed.', mod: jealous },
  affairOpen: { base: .45, sk: { charm: .002 }, max: .85, quiet: 1, label: (S, q) => tryst(S, q, 'round the corner'), gain: 'An evening where nobody needs anything from you', win: 'Nobody seeing you', risk: seenOut, note: 'It\'s free, it\'s close, and everyone you know drinks there. Suspicion grows every day.', mod: jealous },
  phone: { base: .52, sk: { smarts: .003 }, max: .9, quiet: 1, label: (S, q) => `Read ${q.name}'s phone`, gain: 'Whatever\'s in there. It could be nothing', win: 'Not being caught', risk: (S, q) => `${q.name} finds you holding it, and trusts you a lot less`, mod: (S, q, plus) => { if (q.act?.id === 'sleep') plus(.25, `${q.name} is asleep`); } },
  rumorTrue: { base: .68, sk: { charm: .003 }, max: .93, quiet: 1, label: (S, q) => `Tell people about ${q.name}`, gain: (S, q) => `Everyone finds out that ${q.name} ${secretOf(S, q)}`, win: 'It not leading back to you', risk: traced, note: 'It\'s true. That makes it stick. After this it isn\'t a secret, so it isn\'t worth anything.' },
  rumorFalse: { base: .5, sk: { charm: .004 }, max: .88, quiet: 1, label: (S, q) => `Make something up about ${q.name}`, gain: (S, q) => `People stop trusting ${q.name}`, win: 'It not leading back to you', risk: traced, note: 'It isn\'t true. You\'d have to remember which bits you said.' },
  sabotage: { base: .48, sk: { smarts: .0035, handiness: .001 }, max: .88, quiet: 1, label: (S, q) => `Wreck ${q.name}'s work`, gain: 'You look good next to them. It helps with the next promotion', win: 'Nobody working it out', risk: S => (firedNow(S) ? 'You\'d be fired on the spot. Your standing\'s too low to survive it' : 'You lose most of your standing at work, and they know it was you'), mod: (S, q, plus, minus) => { if (RIVAL(S, q)) minus(.1, `${q.name} is already watching you`); } },
  blackmail: { base: .62, sk: { charm: .003 }, max: .9, label: (S, q) => `Blackmail ${q.name}`, gain: (S, q) => `About $${share(q)}`, win: 'Them paying', risk: () => 'They tell everyone themselves, and then they tell the police', note: 'It works more than once. Each time, they\'ve got less to lose.', mod: (S, q, plus, minus) => { const n = S.vice.black[q.id]?.n; if (n) minus(Math.min(.35, n * .12), `you've done this to them ${n === 1 ? 'before' : `${n} times`}`); } },
  fight: { base: .3, sk: { fitness: .0065 }, max: .88, quiet: 1, label: () => 'Pick a fight', gain: 'A lot of stress gone, for about an hour', win: 'Winning', risk: S => `You get hurt. One time in three, it's also ${days(jailDays(S, 2))}`, note: 'Win or lose, you\'re barred for three days.', mod: (S, q, plus) => { if (has(me(S), 'hothead')) plus(.05, 'you\'ve got a temper'); } },
  revSmall: { base: .8, sk: { handiness: .002 }, max: .95, quiet: 1, label: (S, q) => `Something small, for ${q.name}`, gain: 'A bit of peace', win: 'Them never knowing who', risk: (S, q) => `${q.name} works it out, and thinks less of you` },
  revNasty: { base: .56, sk: { handiness: .002, smarts: .002 }, max: .88, label: (S, q) => `Something nasty, for ${q.name}`, gain: (S, q) => `It costs ${q.name} money, and a lot of sleep`, win: 'Getting away with it', risk: () => 'You pay $80 for the damage, and they do something back' },
  revFar: { base: .4, sk: { handiness: .003 }, max: .78, label: (S, q) => `Far too much, for ${q.name}`, gain: (S, q) => `${q.name}'s whole year`, win: 'Getting away with it', risk: S => days(jailDays(S, 4)), note: 'Nobody will think this is fair. You won\'t either, afterwards.' },
};
function jealous(S, q, plus, minus) { const w = partner(S); if (w && has(w, 'jealous')) minus(.1, `${w.name} is the jealous type`); }
function traced(S, q) { return `${q.name} finds out it was you, and does something about it`; }
function tryst(S, q, how) { return S.affair === q.id ? `See ${q.name} again, ${how}` : `Start something with ${q.name}, ${how}`; }

const DEEDS = {
  affairQuiet: { name: 'An evening in another town', obj: 'door', mins: 170, cost: 45, away: true, from: 600, until: 1260, icon: '🚉', who: 1 },
  affairOpen: { name: 'An evening round the corner', obj: 'door', mins: 120, away: true, from: 600, until: 1320, icon: '🌙', who: 1 },
  affairEnd: { name: 'End it', obj: 'sofa', mins: 20, icon: '📱', who: 1 },
  phone: { name: 'Read their phone', obj: 'bed', mins: 10, icon: '📱', who: 1 },
  rumorTrue: { name: 'Spread what you know', obj: 'sofa', mins: 20, icon: '🗣️', any: 1, who: 1 },
  rumorFalse: { name: 'Spread a rumor', obj: 'sofa', mins: 20, icon: '🗣️', any: 1, who: 1 },
  sabotage: { name: 'Back at work, in the dark', obj: 'door', mins: 90, away: true, from: 1080, until: 1380, icon: '🔧', who: 1 },
  blackmail: { name: 'Blackmail', obj: 'door', mins: 45, away: true, from: 540, until: 1380, icon: '✉️', who: 1 },
  fight: { name: 'Pick a fight', obj: 'booth', mins: 10, icon: '🥊', bar: 1 },
  smashSmall: { name: 'Smash some plates', obj: 'counter', mins: 5, icon: '🍽️' },
  smashBig: { name: 'Smash something big', obj: 'sofa', mins: 10, icon: '💥' },
  revSmall: { name: 'Something small', obj: 'door', mins: 45, away: true, from: 540, icon: '🐟', who: 1 },
  revNasty: { name: 'Something nasty', obj: 'door', mins: 60, away: true, from: 1080, icon: '🐟', who: 1 },
  revFar: { name: 'Far too much', obj: 'door', mins: 90, away: true, from: 1140, icon: '🔥', who: 1 },
};
for (const [k, d] of Object.entries(DEEDS)) ACTIONS[k] = { fx: {}, deed: true, spite: true, out: !!d.bar, ...d };
export const SMASH = { smashSmall: 25, smashBig: 90 };
export const PERSONAL = Object.keys(DEEDS).filter(k => DEEDS[k].who);
const ago = (S, k) => S.day - (S.vice.at[k] ?? -99);
// Does this make sense with this person at all? If not, their page doesn't mention it.
export function fits(S, id, who) {
  const q = P(S, who), p = me(S); if (!q?.alive || !seen(S, q) || minor(S, q)) return false;
  if (id === 'phone') return q.id === p.partner && lives(S, q);
  if (!outsider(S, q)) return false;
  if (id === 'affairQuiet' || id === 'affairOpen') return !!partner(S) && !lives(S, q) && (S.affair === q.id || !S.affair) && wantsRomance(S, p, q) && wantsRomance(S, q, p);
  if (id === 'affairEnd') return !!partner(S) && S.affair === q.id;
  if (id === 'rumorTrue' || id === 'blackmail') return !!secretOf(S, q) && (id !== 'blackmail' || elsewhere(S, q)); if (id === 'rumorFalse') return true;
  if (id === 'sabotage') return !!same(S, q);
  if (id.startsWith('rev')) return elsewhere(S, q) && !!wrongOf(S, q); return false;
}
export function spiteReason(S, id, who) { // the general checks (where you are, money, time of day) have already been done
  const q = who && P(S, who);
  if (id === 'fight') return S.vice.at.fight === S.day ? 'Once a night is plenty' : null;
  if (SMASH[id]) return S.vice.at.smash === S.day ? 'You\'ve run out of plates you hate' : null;
  if (!fits(S, id, who)) return 'Not them';
  if (id.startsWith('affair') && id !== 'affairEnd') return level(S) ? 'Not until you\'re sober' : S.affair !== q.id && (rel(S, q, me(S)).attr <= 28 || aff(S, q) < 5) ? `${q.name} isn't interested. Not yet, anyway` : ago(S, 'tryst') < 1 ? 'You\'ve only just got back' : q.where === 'home' ? 'Not here' : null;
  if (id === 'phone') return q.where !== 'home' ? 'The phone\'s with them' : ago(S, 'phone') < 4 ? 'You looked a few days ago' : null;
  if (id.startsWith('rumor')) return ago(S, `r${q.id}`) < 5 ? 'People are still talking about the last thing' : ago(S, 'rumor') < 2 ? 'One story at a time' : null;
  if (id === 'sabotage') return ago(S, 'sab') < 6 ? 'Too soon. People are still asking' : null;
  if (id === 'blackmail') return ago(S, `b${q.id}`) < 4 ? 'You asked them a few days ago' : share(q) < 10 ? 'They\'ve got nothing left to give you' : null;
  return null;
}
const stamp = (S, k) => { S.vice.at[k] = S.day; };
export function addFoe(S, q, why) { if (outsider(S, q) && !S.vice.foes.some(x => x.who === q.id)) S.vice.foes.push({ who: q.id, why, since: S.day, d: S.day + int(S, 4, 9) }); }
const shun = (S, q, n) => { for (const o of others(S)) if (o !== q && o !== me(S)) { const r = S.rels[o.id]?.[q.id]; if (r) { r.aff = clamp(r.aff - n, -100, 100); r.trust = clamp(r.trust - n); } } };
function slip(S, q, n) { if (!q.job) return ''; q.job.perf = clamp(q.job.perf - n); if (q.job.perf >= 8 || RIVAL(S, q)) { q.job.perf = Math.max(12, q.job.perf); return ''; } q.job = null; q.stress = clamp(q.stress + 20); return ` ${q.name} is out of a job by the weekend.`; }

const DEED = {
  affair(S, q, ok, quiet) {
    const w = partner(S), first = S.affair !== q.id; stamp(S, 'tryst'); if (!w) return 'You get all the way there, and remember you\'re single. It takes something out of it.';
    if (first) { S.affair = q.id; story(S, `Started seeing ${q.name} behind ${w.name}'s back`); } S.vice.careful = quiet ? q.id : null;
    f(S, { fun: 30, social: 26, energy: -10, stress: has(me(S), 'loyal') || has(me(S), 'anxious') ? 14 : -14 }); remember(S, q, me(S), first ? 'that evening' : 'another evening', first ? 14 : 5, first ? 4 : 1); maybeConceive(S, q, .08);
    S.suspicion = clamp(S.suspicion + (quiet ? 3 : 9) + (ok ? 0 : 36));
    if (!ok) return pick(S, [`You're putting your coat on when somebody says your name. It's a neighbor. "And this is?" says the neighbor. ${w.name} hears about it before you're home.`, `There's a photo. It isn't even of you, it's of somebody's birthday. You're in the back of it, with ${q.name}, looking happy. ${w.name} has zoomed in.`]);
    return quiet ? pick(S, [`You get off one stop early and walk. ${q.name} is already there, reading a menu in a town neither of you can pronounce. You leave ten minutes apart, like spies, or like idiots.`, `${q.name} has brought a timetable. You've never been so attracted to planning. You're home by ten, with a very detailed story about a printer.`]) : pick(S, [`Nobody saw. You check that nobody saw, about four times, which is how people get seen.`, `${q.name} laughs at everything you say. You'd forgotten you said things. You walk home the long way, putting your face back.`]);
  },
  affairEnd(S, q) { S.affair = null; S.vice.careful = null; f(S, { stress: -8, social: -10 }); remember(S, q, me(S), 'the way you ended it', -26, -20); if (partner(S) && chance(S, .3)) later(S, int(S, 2, 4), 'exposed', partner(S).id, { teller: q.name }); return `"Okay," writes ${q.name}. Then, a minute later, "okay." You delete the whole thing. There was a lot of it. Some of it was quite good.`; },
  phone(S, q, ok) {
    stamp(S, 'phone'); if (!ok) { remember(S, q, me(S), 'you going through that phone', -16, -24); f(S, { stress: 10 }); return `It lights up your whole face. "What are you looking for?" says ${q.name}, from the doorway. The terrible thing is that you hadn't found it yet.`; }
    guilt(S, 4); const cold = aff(S, q) < 12, pl = q.plan;
    if (cold && chance(S, .4)) { trigger(S, 'cheatedOn', q.id); return 'You scroll up. And up. There\'s a nickname in there, and it isn\'t yours.'; }
    if (pl && ['refused', 'quiet'].includes(pl.stage)) { trigger(S, 'phoneReal', q.id); return `There are forty messages to a friend, and you're in all of them. You sit down on the edge of the bath.`; }
    if (chance(S, .45)) { trigger(S, 'phoneOdd', q.id); return `"Can't wait," it says. "Don't tell ${me(S).name}!!" It's from somebody saved as Plumber.`; }
    f(S, { stress: -6 }); return pick(S, ['Eleven alarms, all called "UP." A photo of a wasp. A note that says "buy the good cheese, hide it." That\'s it. That\'s the person you live with.', `There's nothing. There's a list called "things ${me(S).name} likes." It has soup on it twice.`]);
  },
  rumor(S, q, ok, real) {
    stamp(S, `r${q.id}`); stamp(S, 'rumor'); const said = real ? secretOf(S, q) : pick(S, ['has a second family, in a caravan', 'cried at a trampoline park until they closed it', 'was asked to leave a choir', 'isn\'t allowed near the ducks']);
    if (real) { delete S.vice.known[q.id]; const r = arc(S, 'rival'); if (r?.who === q.id) { r.v.dirt = 0; r.v.knows = 0; } }
    shun(S, q, real ? 18 : 12); q.stress = clamp(q.stress + (real ? 24 : 16)); if (RIVAL(S, q)) arc(S, 'rival').v.h = clamp(arc(S, 'rival').v.h + 10); const lost = slip(S, q, real ? 26 : 14); f(S, { fun: 10, stress: -5 }); guilt(S, real ? 6 : 9);
    if (ok) return `You only tell one person, and you say "don't tell anyone," which is how you tell everyone. By Thursday the whole town knows that ${q.name} ${said}.${lost}`;
    remember(S, q, me(S), real ? 'you telling everyone' : 'the story you made up', -34, -36); addFoe(S, q, `told everyone that ${q.name} ${said}`); return `By Thursday everyone knows that ${q.name} ${said}. By Friday everyone knows who said it. ${q.name} doesn't shout.${lost} ${cap(pr(q).s)} just nods, as if writing something down.`;
  },
  sabotage(S, q, ok) {
    stamp(S, 'sab'); const j = me(S).job, rival = RIVAL(S, q) ? arc(S, 'rival') : null; if (!j || j.id === 'own') return 'You stand outside in the dark. You don\'t work there. You go home.';
    if (rival) rival.v.h = clamp(rival.v.h + (ok ? 6 : 22));
    if (ok) { const lost = slip(S, q, 34); q.stress = clamp(q.stress + 18); j.perf = clamp(j.perf + 9); j.days += 3; if (rival) rival.v.edge = .14; guilt(S, 12); return `You change one number, on page nine. That's all. In the morning ${q.name} presents page nine to the whole building.${lost} Your boss looks round the room for somebody sensible, and stops at you.`; }
    remember(S, q, me(S), 'what you did to their work', -44, -46); addFoe(S, q, `wrecked ${q.name}'s work`); const out = firedNow(S); f(S, { perf: -32, stress: 14 }); if (out) trigger(S, 'fired'); return `The lights come on by themselves. They're motion lights. You've worked here for years, and you're standing at ${q.name}'s desk, holding ${pr(q).p} stapler, lit like a play.${out ? ' They\'d like a word. It\'s the last one.' : ''}`;
  },
  blackmail(S, q, ok) {
    stamp(S, `b${q.id}`); const b = (S.vice.black[q.id] ??= { n: 0, got: 0 });
    if (ok) { const n = share(q); q.money -= n; me(S).money += n; b.n++; b.got += n; S.heat = clamp(S.heat + 5); q.stress = clamp(q.stress + 24); remember(S, q, me(S), 'what you made them pay for', -30, -40); guilt(S, 12); if (b.n >= 2 && !S.sched.some(e => e.id === 'bmEnd' && e.who === q.id)) later(S, int(S, 2, 4), 'bmEnd', q.id); return b.n > 1 ? `$${n}. It's in smaller notes this time. ${q.name} doesn't ask if this is the last one. You'd both prefer it if ${pr(q).s} had.` : `You slide it across. You've written "no hurry!" at the bottom, and you don't know why. ${q.name} reads it twice, and gives you $${n}, and asks if you want a coffee. You both have a coffee.`; }
    remember(S, q, me(S), 'the envelope', -50, -60); delete S.vice.known[q.id]; delete S.vice.black[q.id]; S.sched = S.sched.filter(e => !(e.id === 'bmEnd' && e.who === q.id)); const r = arc(S, 'rival'); if (r?.who === q.id) { r.v.dirt = 0; r.v.knows = 0; }
    S.heat = clamp(S.heat + 26); f(S, { stress: 18 }); addFoe(S, q, `tried to blackmail ${q.name}`); return `${q.name} reads it, and puts on a coat, and goes and tells everyone personally. It takes an afternoon. "There," says ${q.name}. "That's all you had." Then ${pr(q).s} goes to the police station, which is on the way home.`;
  },
  fight(S, q, ok) {
    const lit = level(S) > 1; stamp(S, 'fight'); S.vice.barred = S.day + 3;
    if (ok) { hurt(S, 5); S.heat = clamp(S.heat + 9); f(S, { stress: lit ? -28 : -22, fun: 16 }); getHome(S); return pick(S, ['You win. You\'re not sure what. He sits down on the floor and says "fair enough," and somebody holds your coat for you like you\'re a boxer. You\'re barred for three days.', `He was talking about his ex, loudly, for an hour. Now he isn't. Your hand's the size of a ham. ${lit ? 'You feel wonderful. You feel absolutely nothing. ' : ''}You're barred for three days.`]); }
    hurt(S, lit ? 24 : 18); f(S, { stress: 8 }); getHome(S);
    if (chance(S, 1 / 3)) return nicked(S, 'You swing, and the room moves out of the way. When you get up there are two officers holding your arms, and one of them is saying "easy" in a voice for horses.', 2);
    return lit ? 'You feel ten feet tall, right up until you\'re lying on the floor. He asks if you\'re okay. He gets you a chair. It\'s the nicest anyone\'s been to you all week. You\'re barred for three days.' : 'It turns out he used to do this for a living. It turns out he used to do this on television. You\'re barred for three days.';
  },
  smash(S, id) {
    const n = SMASH[id], big = id === 'smashBig', v = S.vice, again = v.smashed.filter(d => S.day - d < 6).length; stamp(S, 'smash'); v.smashed = [...v.smashed.filter(d => S.day - d < 12), S.day];
    f(S, { stress: -(big ? 34 : 18) / (1 + again * .5), fun: big ? 10 : 6, money: -n }); const saw = [], up = q => q.where === 'home' && q.act?.id !== 'sleep';
    for (const q of others(S)) if (q !== me(S) && up(q)) { saw.push(q.name); remember(S, q, me(S), big ? 'the night you broke the furniture' : 'the plates', big ? -14 : -7, big ? -14 : -6); q.stress = clamp(q.stress + (big ? 14 : 7)); }
    for (const k of kidsHome(S)) if (!baby(S, k) && up(k)) { saw.push(k.name); k.stress = clamp(k.stress + (big ? 24 : 14)); const r = rel(S, k, me(S)); r.aff = clamp(r.aff - (big ? 8 : 4), -100, 100); r.trust = clamp(r.trust - 6); }
    if (v.smashed.length >= 3) { const w = partner(S); if (w && lives(S, w) && !S.sched.some(e => e.id === 'smashTalk') && !(S.cd.smashTalk > S.day)) later(S, 1, 'smashTalk', w.id); }
    const who = saw.length > 1 ? `${saw.slice(0, -1).join(', ')} and ${saw.at(-1)}` : saw[0];
    return `${big ? pick(S, ['The coffee table was from a kit, and it goes back into being one. You stand there holding a leg.', 'It turns out a wardrobe is mostly air. It turns out so were you.']) : pick(S, ['One plate. Then the one that never matched it. By the fifth you\'re choosing them.', 'You start with the mug from your old job. It\'s the best that mug has ever been.'])} It's $${n} to replace.${who ? ` You weren't alone. In the next room, ${who} ${saw.length > 1 ? 'have' : 'has'} stopped talking.` : again ? ' It doesn\'t help as much as last time.' : ' Then it\'s very quiet, and you look for the broom.'}`;
  },
  revenge(S, q, ok, how) {
    const t = wrongOf(S, q); delete S.vice.wrongs[q.id];
    if (how === 'revSmall') { q.stress = clamp(q.stress + 7); if (ok) { f(S, { stress: -14, fun: 14 }); return pick(S, [`You sign ${q.name} up for every catalog there is. Boats. Hearing aids. Boats for people with hearing aids. It's for ${t}. You feel about nine percent better, which is a lot.`, `There's a fish. It's in ${q.name}'s radiator. It'll be weeks before anyone works out that it's a fish.`]); } remember(S, q, me(S), 'the fish', -14, -10); f(S, { stress: 6 }); return `"Was this you?" says ${q.name}, holding the fish. You say "what fish?" You're holding the bag the fish came in.`; }
    if (how === 'revNasty') { q.stress = clamp(q.stress + 24); if (ok) { q.money = Math.max(0, q.money - 90); slip(S, q, 14); f(S, { stress: -20, fun: 14 }); guilt(S, 9); return `${q.name}'s car starts every morning now, at four, by itself, with the horn. Nobody can find out why. It's been to three garages. It's for ${t}. You've stopped sleeping too, but only because you're listening for it.`; } remember(S, q, me(S), 'what you did to the car', -32, -34); addFoe(S, q, `did something to ${q.name}'s car`); f(S, { stress: 12, money: -80 }); return `There was a camera in the doorbell. There's always a camera in the doorbell. You pay $80 for the damage, and ${q.name} watches you count it out. It was for ${t}. It's hard to say that with your face on the screen.`; }
    q.stress = clamp(q.stress + 45); if (ok) { q.money = Math.max(0, q.money - 260); slip(S, q, 40); q.habit = clamp((q.habit || 0) + 12); S.heat = clamp(S.heat + 24); f(S, { stress: -24 }); guilt(S, 26); story(S, `Took revenge on ${q.name}, and went too far`); return `It takes one night. ${q.name}'s car, ${pr(q).p} garden, the shed ${pr(q).p} dad built. Nobody was home. You made sure of that, and you hold on to it. You see ${q.name} at the bus stop in the morning, in the wrong shoes. It was for ${t}. It doesn't look like it was for anything.`; }
    remember(S, q, me(S), 'the night of the shed', -65, -65); addFoe(S, q, `burned down ${q.name}'s shed`); return nicked(S, `Nobody was home. That's the only good thing the officer can find to write down. There's nothing left of ${q.name}'s shed but the lock, and you're still holding the thing you did it with.`, 4);
  },
};
const TITLE = { affairQuiet: 'A different town', affairOpen: 'Round the corner', affairEnd: 'It\'s over', phone: 'Somebody else\'s phone', rumorTrue: 'You didn\'t hear it from me', rumorFalse: 'You didn\'t hear it from me', sabotage: 'Page nine', blackmail: 'An envelope', fight: 'Outside', smashSmall: 'Plates', smashBig: 'Furniture', revSmall: 'Even', revNasty: 'Even', revFar: 'More than even' };
export function spiteDone(S, a, odds) {
  const id = a.id, q = a.who && P(S, a.who); if (ACTIONS[id].who && !fits(S, id, a.who)) return log(S, 'You\'d planned something, and then it didn\'t make sense anymore.');
  const ok = DARES[id] ? chance(S, odds) : true;
  aftermath(S, TITLE[id], () => (id === 'affairQuiet' || id === 'affairOpen' ? DEED.affair(S, q, ok, id === 'affairQuiet') : id.startsWith('rumor') ? DEED.rumor(S, q, ok, id === 'rumorTrue') : id.startsWith('rev') ? DEED.revenge(S, q, ok, id) : SMASH[id] ? DEED.smash(S, id) : DEED[id](S, q, ok)));
}

// ---------- and then it's their turn ----------
export function myDirt(S) { const j = me(S).job, l = []; if (S.affair && partner(S) && P(S, S.affair)) l.push('affair'); if (j && j.id !== 'own') { if (j.bluff) l.push('bluff'); if (j.fake) l.push('fake'); if (S.chain.books) l.push('books'); } if (S.record) l.push('record'); if (S.debt + S.shark > 300) l.push('debt'); return l; }
export function grudgeNight(S) {
  const v = S.vice, due = v.foes.filter(x => S.day >= x.d); if (!due.length) return; v.foes = v.foes.filter(x => S.day < x.d);
  for (const x of due) {
    const q = P(S, x.who); if (!outsider(S, q)) continue; const r = rel(S, q, me(S));
    if (r.aff > 10 || r.mem.some(m => m.s && m.w < 0 && m.d >= x.since)) { log(S, `${q.name} was going to do something about you, and didn't. You'll never know how close it was.`, 'good'); continue; }
    const j = me(S).job, dirt = myDirt(S), c = ['cbDoor']; if (j && j.id !== 'own') c.push('cbJob', 'cbJob'); if (dirt.length) c.push('cbTalk', 'cbTalk'); wronged(S, q, 'what they did to get back at you');
    trigger(S, pick(S, c), q.id, { why: x.why, k: dirt.length ? pick(S, dirt) : null, at: j ? workplace(j) : null });
  }
}
export function grudgeBrewing(S, add) {
  for (const x of S.vice.foes) { const q = P(S, x.who); if (q?.alive) add(`${q.name} hasn't forgotten`, `You ${x.why}. They're going to do something back, unless you make it right first.`, true); }
  for (const e of S.sched) if (e.id === 'bmEnd' && P(S, e.who)?.alive) add(`${P(S, e.who).name} is getting desperate`, 'People with nothing left stop being scared of you.', true);
  if (S.vice.smashed.filter(d => S.day - d < 12).length > 1) add('Things keep getting broken', 'The people you live with have started moving quietly.');
}
export function thief(S) { // somebody has your lamp
  const c = others(S).filter(q => seen(S, q) && elsewhere(S, q) && aff(S, q) < 12 && !S.arcs.friend && q.id !== S.affair), q = c.length ? pick(S, c) : makeNpc(S, 'Has your lamp'); rel(S, me(S), q).known = rel(S, q, me(S)).known = true; q.money = Math.max(q.money, 70); wronged(S, q, 'breaking into your place'); return q;
}
