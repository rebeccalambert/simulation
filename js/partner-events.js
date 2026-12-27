// What partners want. Each plan: what shows on their page while they think about it, how they ask, what yes, a bargain and no do,
// and what happens if they stop asking and go ahead on their own (alone). No alone = they never would.
import { HOMES, JOBS } from './data.js';
import { me, P, rel, has, age, chance, int, pick, clamp, fx, story, remember, later, charge, book, partner, wage, homeReason, moveTo } from './sim.js';
import { spouse, kids, kidsHome, couldConceive, maybeConceive } from './family.js';
const inLawHere = S => { const g = guest(S); return g && !g.sib ? g : null; }; // a sibling on the sofa has their own story
import { planDone, refuse, promise, wouldAct, guest, bringMother, sendGuest, motherOf } from './partner.js';

const f = (S, o) => fx(S, me(S), o), pr = q => (q.pro === 'he' ? { s: 'he', o: 'him', p: 'his' } : { s: 'she', o: 'her', p: 'her' }), Cap = s => s[0].toUpperCase() + s.slice(1);
const poor = n => S => (me(S).money < n ? `You have $${me(S).money}` : null), CARD = 'What you can\'t cover goes on your card';
const glad = (S, q, t, a = 14, tr = 8) => remember(S, q, me(S), t, a, tr);
const check = (S, base, skill) => chance(S, clamp(base + me(S).skills[skill] * .006 - (me(S).stress > 80 ? .1 : 0) - (S.drunk > 41 ? .15 : 0), .05, .95));
const stopWork = (S, q, days) => { q.job = null; q.off = S.day + days; q.stress = Math.max(5, q.stress - 30); };
const study = (S, q, days) => { q.study = S.day + days; if (!q.job) q.off = S.day + days; };
const stall = (S, q, n) => later(S, int(S, 6, 10), 'stallResult', q.id, { n });

export const PLANS = {
  move: {
    it: 'moving', still: 'to move', if: S => S.home === 'apartment' && !!me(S).job && !S.strikes,
    mind: 'Keeps "accidentally" leaving house listings open.',
    title: (S, q) => `${q.name} has measured the sofa`, text: S => `"It'd fit. In a house. In a room that's only for the sofa." There's one on Orchard Lane: $${HOMES.house.deposit} down, and $${HOMES.house.rent} rent instead of $${S.rent}.`, because: () => 'Three floors, one bathroom, and a neighbor who\'s learning the drums.',
    yes: { label: S => `Take it: $${HOMES.house.deposit}`, hint: S => `Rent goes from $${S.rent} to $${HOMES.house.rent}`, off: S => homeReason(S, 'house'), run: (S, q) => { moveTo(S, 'house'); glad(S, q, 'getting out of that apartment', 20, 10); return `$${HOMES.house.deposit}, and it's yours until you miss a payment. ${q.name} runs from room to room, turning lights on and off.`; } },
    deal: { label: '"In a couple of years. I promise"', hint: 'You\'ll have to answer for it', days: 5, run: (S, q) => { glad(S, q, 'you promising to move', 5, 3); return `${q.name} writes the date on the calendar, in pen.`; } },
    no: (S, q) => `"It's got character here," you say. Something falls off the wall in the next room.`,
    alone: { title: (S, q) => `${q.name} has put money down on a house`, text: (S, q, e) => `There's a receipt on the counter. A holding deposit: $${e.data.n}, not refundable. "One of us had to do something."`, enter: (S, q, e) => { const n = 120; charge(S, n); book(S, `${q.name}'s holding deposit`); e.data.n = n; } },
  },
  baby: {
    it: 'another baby', if: (S, q) => kids(S).length > 0 && kids(S).length < 3 && !S.adopting && !!couldConceive(S, me(S), q) && age(S, me(S)) < 44,
    mind: 'Has been folding very small clothes, and not giving them away.',
    title: (S, q) => `${q.name} hasn't thrown out the crib`, text: (S, q) => `"We're good at it," says ${q.name}. ${kidsHome(S)[0] ? `${kidsHome(S)[0].name} is eating a crayon in the background.` : 'You both look at the quiet end of the table.'} "One more. While we still remember how."`, because: () => 'You had one, and you both lived.',
    yes: { label: '"One more"', hint: 'Babies cost about $18 a day, and your sleep', run: (S, q) => { glad(S, q, 'you saying yes to another baby', 18, 10); f(S, { fun: 14, stress: 5 }); maybeConceive(S, q, .8); return `${q.name} is already moving furniture.`; } },
    deal: { label: '"Ask me again in a year or two"', hint: 'They will', days: 3, run: (S, q) => { glad(S, q, 'you not saying no to a baby', 3, 2); return `"A year or two," says ${q.name}, and puts the crib back behind the coats. It sticks out.`; } },
    no: (S, q) => `${q.name} says "okay" in a very small voice, and gives the crib to a neighbor. You see it go past the window.`, hurt: [-14, -5],
  },
  school: {
    it: 'going back to school', still: 'to go back to school', dating: 1, if: (S, q) => !q.study && (q.edu || 0) < 2 && age(S, q) < 56,
    mind: 'Has a night school brochure folded into a book. It\'s been there a while.',
    title: (S, q) => `${q.name} wants to go back to school`, text: (S, q) => `"I'd be the oldest one there. I'd be older than the building." It's $160 for the course.${me(S).spouse === q.id && q.job ? ` For four years, ${pr(q).s}'d bring home about $${Math.round(wage(q.job) * .2)} a day instead of $${Math.round(wage(q.job) * .5)}. Then a better job.` : ` ${Cap(pr(q).s)}'s hoping you'll help.`}`, because: (S, q) => `${q.name} is tired of being the smartest person in a room full of ${q.job ? 'idiots' : 'nobody'}.`,
    yes: { label: 'Pay for it: $160', hint: CARD, run: (S, q) => { f(S, { money: -160 }); study(S, q, 8); glad(S, q, 'you paying for school', 22, 14); return `$160. ${q.name} buys a pencil case. ${Cap(pr(q).s)}'s ${age(S, q)}. ${Cap(pr(q).s)} shows you the pencil case twice.`; } },
    deal: { label: '"Slowly. In the evenings"', hint: 'Half the price now, and it takes six years instead of four', run: (S, q) => { f(S, { money: -80 }); study(S, q, 12); glad(S, q, 'you meeting halfway on school', 9, 6); return `$80 for the first part. ${q.name} does the reading in the bath. The books all go wavy.`; } },
    no: (S, q) => `"We need the money," you say, which is true. ${q.name} puts the brochure back in the book, a bit further in.`,
    alone: { title: (S, q) => `${q.name} has a student card`, text: (S, q, e) => `It fell out of ${pr(q).p} coat. The photo's good. The course cost $${e.data.n}, out of the shared money, and it started last week.`, enter: (S, q, e) => { charge(S, 160); book(S, `${q.name}'s course`); e.data.n = 160; study(S, q, 8); } },
  },
  quit: {
    it: 'quitting', still: 'to quit', dating: 1, if: (S, q) => !!q.job && !q.study && age(S, q) < 60,
    mind: (S, q) => `Sits in the car for ten minutes before going in to ${JOBS[q.job?.id]?.at || 'work'}.`,
    title: (S, q) => `${q.name} hates ${pr(q).p} job`, text: (S, q) => `"I cried in the freezer today. It was the best part." ${q.name} wants to quit ${JOBS[q.job.id].at}. Not someday. Friday.${me(S).spouse === q.id ? ` That's $${Math.round(wage(q.job) * .5)} a day you'd stop getting.` : ''}`, because: (S, q) => `${q.name} has been saying "it's fine" since the spring.`,
    yes: { label: '"Quit. We\'ll manage"', hint: S => (me(S).spouse ? 'No pay from them for a year or two' : 'They\'ll be broke, and around a lot'), run: (S, q) => { stopWork(S, q, 4); glad(S, q, 'you telling them to quit', 24, 14); f(S, { stress: 5 }); return `${q.name} sleeps for eleven hours, wakes up, and sings in the shower. You'd forgotten ${pr(q).s} did that.`; } },
    deal: { label: '"Find something else first"', hint: 'Slower. It doesn\'t always work', run: (S, q) => { if (chance(S, .6)) { q.job = { id: pick(S, ['barista', 'bartender', 'call', 'office'].filter(k => k !== q.job.id)), perf: 55, level: q.job.level, days: 0 }; q.stress = Math.max(5, q.stress - 15); glad(S, q, 'you helping them find something better', 12, 8); return `You do the applications together, on the floor, with chips. By the end of the month ${q.name} works at ${JOBS[q.job.id].at}. It's a different freezer.`; } remember(S, q, me(S), 'being told to stick it out', -6, -3); q.stress = clamp(q.stress + 10); return `Nobody's hiring. ${q.name} stays, and starts counting things.`; } },
    no: (S, q) => `"Everyone hates their job," you say. ${q.name} looks at you like you've just explained the freezer.`,
    alone: { title: (S, q) => `${q.name} quit on Tuesday`, text: (S, q) => `It's Friday. ${Cap(pr(q).s)}'s been leaving the house every morning with a packed lunch, and sitting in the library. "I stopped thinking you'd want to know."`, enter: (S, q) => stopWork(S, q, 6) },
  },
  mother: {
    it: (S, q) => `${pr(q).p} mother moving in`, still: (S, q) => `${pr(q).p} mother to move in`, if: (S, q) => !guest(S) && S.home !== 'motel' && (!q.parents?.length || !!motherOf(S, q)) && age(S, q) >= 27 && age(S, q) < 56,
    mind: (S, q) => `Phones ${pr(q).p} mother every night, and comes back looking at the sofa.`,
    title: (S, q) => `${q.name}'s mother fell`, text: (S, q) => `"She's fine. She says she's fine. She said it from the floor." ${q.name} isn't looking at you. "She could have the sofa. She'd help. She'd cost us maybe $10 a day."`, because: () => 'Nobody\'s mother gets younger.',
    yes: { label: 'Make up the sofa', hint: '$10 a day, help at home, and opinions', run: (S, q) => { const m = bringMother(S, q); glad(S, q, `you taking ${pr(q).p} mother in`, 26, 18); return `${m.name} arrives with four bags and her own kettle. She looks at your kettle. She doesn't say anything about your kettle.`; } },
    deal: { label: 'Pay for someone to look in on her: $150', hint: CARD, run: (S, q) => { f(S, { money: -150 }); glad(S, q, `you paying for help for ${pr(q).p} mother`, 10, 6); return `$150 buys a woman called Bev, twice a week. ${q.name}'s mother likes Bev more than either of you by Thursday.`; } },
    no: (S, q) => `"There isn't room," you say. You both look at the room.`, hurt: [-15, -9],
    alone: { title: 'There\'s a woman on your sofa', text: (S, q, e) => `She has her own kettle. "${q.name} said you wouldn't mind," says ${P(S, e.data.m)?.name}. ${q.name} is very busy in the kitchen, with nothing. She'll cost about $10 a day.`, enter: (S, q, e) => { e.data.m = bringMother(S, q).id; } },
  },
  boat: {
    it: 'the boat', dating: 1, if: S => me(S).money > 200,
    mind: 'Has been watching videos of a man restoring a boat. All the videos. All the way through.',
    title: 'There is a boat', text: (S, q) => `It's $260 and it's in a field. "It doesn't float *yet*," says ${q.name}. ${Cap(pr(q).s)}'s already named it. ${Cap(pr(q).s)} won't tell you the name until you agree.`.replace(/\*/g, ''), because: S => `You have $${me(S).money}, and ${partner(S).name} can see it too.`,
    yes: { label: 'Buy the boat: $260', off: poor(260), run: (S, q) => { f(S, { money: -260, fun: 22, stress: -8 }); glad(S, q, 'the boat', 22, 8); story(S, 'Bought a boat. It was in a field'); return `$260. It's called Second Wind. It sinks on the second weekend, slowly, with both of you in it, laughing.`; } },
    deal: { label: 'Rent one, for a day: $60', off: poor(60), run: (S, q) => { f(S, { money: -60, fun: 16 }); glad(S, q, 'the day on the boat', 11, 4); return `$60. ${q.name} wears a hat. By four o'clock, ${pr(q).s} never wants to see a boat again. You've saved $200, and possibly two lives.`; } },
    no: (S, q) => `"It's in a field," you say. "So was Stonehenge," says ${q.name}.`,
    alone: { title: 'There is a boat outside', text: (S, q, e) => `It's on the sidewalk, on bricks. It cost $${e.data.n}, out of the savings. ${q.name} is sitting in it, facing away from the house.`, enter: (S, q, e) => { const n = Math.min(260, Math.max(100, me(S).money)); charge(S, n); book(S, `${q.name}'s boat`); e.data.n = n; } },
  },
  hours: {
    it: 'working less', still: 'to work less', if: (S, q) => !!q.job && !q.part && !q.study && (kidsHome(S).length > 0 || age(S, q) > 42),
    mind: 'Has done some math on the back of an envelope, and hidden the envelope.',
    title: (S, q) => `${q.name} has an envelope`, text: (S, q) => `There's math on it. "If I went part time, I'd bring in about $${Math.round(wage(q.job) * .3)} a day instead of $${Math.round(wage(q.job) * .5)}. ${kidsHome(S).length ? 'And I\'d be here when they get home.' : 'And I\'d remember what a Tuesday looks like.'}"`, because: (S, q) => `${q.name} is tired, and has noticed there's no prize for it.`,
    yes: { label: '"Do it"', hint: S => (kidsHome(S).length ? 'Less money. The children get more of someone' : 'Less money, and a happier house'), run: (S, q) => { q.part = true; q.stress = Math.max(5, q.stress - 25); glad(S, q, 'you choosing time over money', 18, 10); f(S, { stress: -4 }); return `${q.name} is home at two. There's soup. There's never been soup.`; } },
    deal: { label: '"After we\'ve saved a bit"', hint: 'You\'ll have to answer for it', days: 5, run: (S, q) => { glad(S, q, 'you saying "soon" about working less', 2, 1); return `The envelope goes on the fridge, under a magnet shaped like a lobster. It can see you.`; } },
    no: (S, q) => `"We can't afford it," you say. ${q.name} turns the envelope over. There's more math on the back. It says you can.`,
    alone: { title: (S, q) => `${q.name} has cut ${pr(q).p} hours`, text: (S, q) => `You find out from the bank. There's a lot less in there. "I told you why," says ${q.name}. "You were looking at your phone."`, enter: (S, q) => { q.part = true; } },
  },
  trip: {
    it: 'the trip', dating: 1, if: S => me(S).money > 150,
    mind: 'Has a new picture on the phone. It\'s a beach. It isn\'t a beach either of you has been to.',
    title: (S, q) => `${q.name} has found a cheap flight`, text: () => '"It\'s $180 for both of us. It leaves at four in the morning, from the other airport. When did we last go anywhere that wasn\'t your work thing?"', because: () => 'You can\'t remember either.',
    yes: { label: 'Go: $180', off: poor(180), run: (S, q) => { f(S, { money: -180, stress: -26, fun: 30, energy: -8, perf: -4 }); glad(S, q, 'that trip', 20, 8); rel(S, me(S), q).aff += 8; story(S, `Went to the sea with ${q.name}`); return `$180. It rains for three days, and you eat fries in a bus shelter. You both bring it up for the rest of your lives.`; } },
    deal: { label: 'One night, somewhere near: $60', off: poor(60), run: (S, q) => { f(S, { money: -60, stress: -10, fun: 14 }); glad(S, q, 'the night in that awful hotel', 9, 4); return `$60. The hotel has a carpet on the wall. You laugh so much that somebody bangs on it. It makes no sound.`; } },
    no: (S, q) => `"Maybe in the summer," you say. It's June.`,
    alone: { title: (S, q) => `${q.name} went without you`, text: (S, q, e) => `There's a postcard. It's from the actual beach. $${e.data.n} is gone from the savings. ${q.name} comes home on Sunday, brown, and very polite.`, enter: (S, q, e) => { charge(S, 180); book(S, `${q.name}'s trip`); e.data.n = 180; f(S, { stress: 8, social: -15 }); } },
  },
  stall: {
    it: 'the stall', dating: 1, if: (S, q) => age(S, q) >= 25 && !S.sched.some(e => e.id === 'stallResult'),
    mind: 'Has filled the fridge with small labeled jars.',
    title: (S, q) => `${q.name} has a business idea`, text: (S, q) => `It's hot sauce. It's in the bath. "I need $300 for a stall, and a license, and a sign." You try some. You can't feel your ears.`, because: (S, q) => `${q.name} turned ${age(S, q)}, and nothing has exploded yet.`,
    yes: { label: 'Put in $300', bad: 1, hint: 'You could double it. You could lose it all', off: poor(300), run: (S, q) => { f(S, { money: -300 }); glad(S, q, 'you believing in the sauce', 22, 14); stall(S, q, 300); return `$300. The sign says REGRET. "It's the name," says ${q.name}. "It's also the warning."`; } },
    deal: { label: 'Put in $100, and see', hint: 'Smaller stall, smaller hole', off: poor(100), run: (S, q) => { f(S, { money: -100 }); glad(S, q, 'you putting $100 in the sauce', 9, 5); stall(S, q, 100); return `$100 gets you a folding table and half a sign. It says REG.`; } },
    no: (S, q) => `"It's sauce," you say. ${q.name} looks at the bath for a long time.`,
    alone: { title: 'The money went into sauce', text: (S, q, e) => `There's a stall. It has a sign and a license and a small, frightened crowd. ${q.name} took $${e.data.n} to start it. "You'd have said no," ${pr(q).s} says. You did say no.`, enter: (S, q, e) => { charge(S, 300); book(S, `${q.name}'s stall`); e.data.n = 300; stall(S, q, 300); } },
  },
};
const X = e => PLANS[e.data.plan], v = (x, ...a) => (typeof x === 'function' ? x(...a) : x);
const live = (S, q, e) => !!q && q === partner(S) && !!e.data?.plan && q.plan?.id === e.data.plan;
const said = (S, q, e) => `saying no to ${v(X(e).it, S, q)}`;
const no = (S, q, e, extra = 0) => { const h = X(e).hurt || [-9, -6]; refuse(S, q, said(S, q, e), h[0] + extra, h[1] + extra); };

export const PARTNER_EVENTS = {
  planAsk: { cd: 0, ok: (S, q, e) => live(S, q, e) && ['thinking', 'refused'].includes(q.plan.stage) && X(e).if(S, q), title: (S, q, e) => v(X(e).title, S, q), text: (S, q, e) => (q.plan?.n ? '"I know what you said. I\'m asking again." ' : '') + v(X(e).text, S, q), because: (S, q, e) => (q.plan?.n ? `You said no last time, and ${q.name} still wants it.` : v(X(e).because, S, q)), choices: [
    { label: (S, q, e) => v(X(e).yes.label, S, q), hint: (S, q, e) => v(X(e).yes.hint, S, q), off: (S, q, e) => X(e).yes.off?.(S, q) || null, run: (S, q, e) => { const t = X(e).yes.run(S, q); planDone(S, q); return t; } },
    { label: (S, q, e) => v(X(e).deal.label, S, q), hint: (S, q, e) => v(X(e).deal.hint, S, q), off: (S, q, e) => X(e).deal.off?.(S, q) || null, if: (S, q, e) => !(q.plan?.n && X(e).deal.days), run: (S, q, e) => { const d = X(e).deal, t = d.run(S, q); if (d.days) promise(S, q, d.days); else planDone(S, q); return t; } },
    { label: '"No"', hint: (S, q) => (rel(S, q, me(S)).aff < 30 || rel(S, q, me(S)).trust < 46 ? `${q.name} will remember. Things aren't great already` : `${q.name} will remember`), run: (S, q, e) => { no(S, q, e); return X(e).no(S, q); } }] },
  planDue: { cd: 0, ok: (S, q, e) => live(S, q, e) && q.plan.stage === 'promised', title: 'You said you\'d think about it', text: (S, q, e) => `${q.name} has the calendar. ${Cap(pr(q).s)}'s holding it the way people hold evidence. "You said by now. About ${v(X(e).it, S, q)}."`, because: () => 'You promised.', choices: [
    { label: (S, q, e) => `Keep your word${e.data.plan === 'move' ? `: $${HOMES.house.deposit}` : ''}`, hint: (S, q, e) => v(X(e).yes.hint, S, q), off: (S, q, e) => (X(e).if(S, q) ? X(e).yes.off?.(S, q) || null : 'It\'s too late for that now'), run: (S, q, e) => { const t = X(e).yes.run(S, q); remember(S, q, me(S), 'you keeping a promise', 6, 14); planDone(S, q); return t; } },
    { label: '"A bit longer"', hint: 'It worked last time', off: (S, q) => (q.plan?.late ? 'You already said that' : null), run: (S, q) => { q.plan.late = 1; promise(S, q, 5); remember(S, q, me(S), 'you putting it off again', -6, -9); return `${q.name} doesn't write it down this time.`; } },
    { label: 'Break it', hint: 'Worse than saying no in the first place', run: (S, q, e) => { no(S, q, e, -7); return `"Right," says ${q.name}, and hangs the calendar back up. It's a bit crooked. It stays crooked.`; } }] },
  planAlone: { cd: 0, ok: (S, q, e) => !!e.data?.plan && live(S, q, e) && wouldAct(S, q), enter: (S, q, e) => { X(e).alone.enter(S, q, e); e.data.done = true; q.plan.stage = 'done'; story(S, `${q.name} went ahead without you`); },
    title: (S, q, e) => v(X(e).alone.title, S, q, e), text: (S, q, e) => v(X(e).alone.text, S, q, e), because: (S, q) => `${q.name} asked, and you said no. Then ${pr(q).s} stopped asking.`, choices: [
      { label: '"You should have told me"', hint: 'Charm', run: (S, q, e) => { const t = check(S, .3, 'charm'); planDone(S, q); if (t) { remember(S, q, me(S), 'the talk you finally had', 9, 12); f(S, { stress: 5 }); return `"I did tell you," says ${q.name}. And then, because you don't argue, ${pr(q).s} tells you again, from the beginning. It takes until two. You should have done it in March.`; } remember(S, q, me(S), 'you making it about you', -7, -4); f(S, { stress: 14 }); return `"I did," says ${q.name}. That's the whole conversation.`; } },
      { label: 'Try to make the best of it', run: (S, q) => { planDone(S, q); remember(S, q, me(S), 'you letting it go', 7, 6); f(S, { stress: 11 }); return `You ask how it's going. ${q.name} waits for the rest of the sentence. There isn't one. ${Cap(pr(q).s)} looks at you properly, for the first time in a while.`; } },
      { label: (S, q, e) => (e.data.plan === 'mother' ? 'Send her home' : 'Have it out, all of it'), hint: 'This could be the end of the two of you', run: (S, q, e) => { const m = e.data.plan === 'mother' && sendGuest(S); planDone(S, q); remember(S, q, me(S), m ? `you putting ${pr(q).p} mother out` : 'that fight', -17, -8); f(S, { stress: has(me(S), 'hothead') ? -10 : 8 }); return m ? `${m.name} takes her kettle. ${q.name} carries the bags out, and stands in the road for a long time after the taxi's gone.` : 'It starts with the money and ends with a wedding you both went to in 2009. Nobody wins. The neighbors turn their TV down to listen.'; } }] },
  stallResult: { cd: 0, ok: (S, q, e) => !!e.data?.n && q === partner(S), enter: (S, q, e) => { e.data.win = chance(S, .48); }, title: (S, q, e) => (e.data.win ? 'People like the sauce' : 'People don\'t like the sauce'), text: (S, q, e) => (e.data.win ? `There's been an article. There's a line. A man bought nine, "for a grudge." ${q.name} has made $${e.data.n * 2}, and puts it on the table, a bit sticky.` : `There's been an incident. "It said REGRET on the sign," ${q.name} tells the man from the city. The stall's gone, and so is the $${e.data.n}.`), because: (S, q, e) => `$${e.data.n} went into ${q.name}'s stall.`, choices: [
    { label: (S, q, e) => `Bank it: $${e.data.n * 2}`, if: (S, q, e) => !!e.data.win, run: (S, q, e) => { f(S, { money: e.data.n * 2, stress: -8 }); glad(S, q, 'the sauce money', 10, 6); return `$${e.data.n * 2}. ${q.name} sells the recipe and the bath. You'd wondered about the bath.`; } },
    { label: 'Say you always believed in it', if: (S, q, e) => !!e.data.win, run: (S, q, e) => { f(S, { money: e.data.n * 2, fun: 12 }); const r = rel(S, q, me(S)), lie = r.mem.some(m => /no to the stall/.test(m.t)); remember(S, q, me(S), lie ? 'you taking credit for the sauce' : 'you believing in it', lie ? -8 : 16, lie ? -8 : 6); return lie ? `$${e.data.n * 2} goes in the bank. "You called it a chemical weapon," says ${q.name}.` : `$${e.data.n * 2} goes in the bank. "You did," says ${q.name}. "You cried, but you did."`; } },
    { label: 'Hold them', if: (S, q, e) => !e.data.win, run: (S, q) => { glad(S, q, 'you not saying anything about the sauce', 14, 12); f(S, { stress: 5 }); return `You don't say anything. You're quite proud of that. Your eyes are streaming, but that's the sauce.`; } },
    { label: '"I did wonder"', if: (S, q, e) => !e.data.win, run: (S, q) => { remember(S, q, me(S), '"I did wonder"', -14, -8); f(S, { stress: 3 }); return `Three words. You'll be hearing them back for a decade.`; } }] },
  // ---------- somebody's mother ----------
  motherRules: { home: 1, who: S => inLawHere(S), w: () => 5, cd: 9, title: (S, m) => `${m.name} has moved the pans`, text: (S, m) => `"I've put things where they go." Nothing is where it was. The knives are in with the towels. ${m.name} is waiting to be thanked.`, because: () => 'She lives here now. That\'s how it starts.', choices: [
    { label: 'Thank her', run: (S, m) => { remember(S, m, me(S), 'you being gracious about the pans', 14, 6); f(S, { stress: 8 }); return 'You find the spatula in April. It was in the hall.'; } },
    { label: 'Move them all back', run: (S, m) => { remember(S, m, me(S), 'the pans', -12, -4); const q = partner(S); if (q) remember(S, q, me(S), `the war with ${pr(q).p} mother`, -5, 0); f(S, { stress: -5 }); return 'She moves them again in the night. This is going to be a long war, and she\'s got nothing else on.'; } },
    { label: 'Ask her where she\'d like the pans', hint: 'Charm', run: (S, m) => { if (check(S, .35, 'charm')) { remember(S, m, me(S), 'being asked', 20, 14); f(S, { stress: -4, fun: 8 }); return 'It turns out nobody\'s asked her what she\'d like since 1988. She tells you about a man called Derek. You have wine. You have a lot of wine.'; } f(S, { stress: 7 }); return '"Where they go," she says again, slower.'; } }] },
  motherHelp: { home: 1, who: S => (partner(S) ? inLawHere(S) : null), w: () => 5, cd: 10, title: (S, m) => `${m.name} has opinions`, text: (S, m) => `"I'm not saying anything," says ${m.name}, for the fourth time today. ${kidsHome(S).some(k => age(S, k) > 3) ? 'The children have started saying it too.' : 'She\'s looking at your shoes, your dinner and your whole career.'}`, because: () => 'The sofa\'s taken, and so is her side.', choices: [
    { label: 'Ask what she isn\'t saying', run: (S, m) => { f(S, { stress: 9 }); remember(S, m, me(S), 'you asking', 10, 8); fx(S, me(S), { charm: 2 }); return 'It takes an hour and ten minutes. Some of it\'s right. That\'s the worst hour and ten minutes of your year.'; } },
    { label: S => `Let ${partner(S).name} deal with it`, run: (S, m) => { remember(S, partner(S), me(S), 'being left in the middle', -8, -3); f(S, { stress: -4 }); return `${partner(S).name} goes in. You hear "Mom." You hear it again, with more vowels.`; } },
    { label: 'Tell her it\'s time to go home', hint: S => `${partner(S).name} won't forget it`, run: (S, m) => { sendGuest(S); remember(S, m, me(S), 'being asked to leave', -26, -12); remember(S, partner(S), me(S), `you sending ${pr(partner(S)).p} mother home`, -15, -8); f(S, { stress: -12 }); return `She's packed in nine minutes. She'd never really unpacked. The house is quiet, and there's a kettle-shaped space on the counter.`; } }] },
};
