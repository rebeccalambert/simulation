// Screens, taps and the clock. All rules live in sim.js.
import * as G from './sim.js';
import * as R from './render.js';
import * as Store from './save.js';
import { NEEDS, SKILLS, LABEL, TRAITS, JOBS, EDU, EDU_CREDITS, ACTIONS, SOCIALS, FOCUS, LOOKS, HOMES, OBJ_ACTS, VENUES, VENUE_ACTS, GOALS } from './data.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hud = $('hud'), dock = $('dock'), scrim = $('scrim'), sheet = $('sheet'), toast = $('toast'), cv = $('world'), ctx = cv.getContext('2d');
let S = null, speed = 1, wasSpeed = 1, open = null, title = true, seenLog = 0, set = Store.settings();
const demo = G.newGame({ name: 'Demo', look: { skin: '#c98a5e', hair: '#2a1d1a', style: 'curly', shirt: '#ee9a1f' }, traits: ['reckless', 'romantic'], seed: 42 });
G.setPlan(demo, { focus: 'rest', sick: true }); demo.troubleAt = [];

// ---------- sound: small synthesized blips, unlocked by the first tap ----------
let ac = null;
function sound(kind) {
  if (!set.sound) return;
  try {
    ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume();
    const notes = { tap: [[520, 0, .05]], good: [[523, 0, .1], [659, .08, .1], [784, .16, .18]], bad: [[330, 0, .16], [247, .14, .28]], trouble: [[196, 0, .16], [185, .15, .16], [175, .3, .4]], night: [[392, 0, .3], [330, .22, .3], [262, .44, .5]], dead: [[220, 0, .5], [208, .4, .5], [165, .8, 1.1]] }[kind];
    for (const [f, at, len] of notes) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.0001, ac.currentTime + at); g.gain.linearRampToValueAtTime(.09, ac.currentTime + at + .012); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + at + len); o.connect(g).connect(ac.destination); o.start(ac.currentTime + at); o.stop(ac.currentTime + at + len + .02); }
  } catch { /* no audio, no problem */ }
}

const clock = m => { const h = Math.floor(m / 60) % 24, x = Math.floor((m % 60) / 10) * 10; return `${h % 12 || 12}:${String(x).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const say = (text, k = '') => { const d = document.createElement('div'); d.className = k; d.textContent = text; toast.append(d); while (toast.children.length > 2) toast.firstChild.remove(); setTimeout(() => d.remove(), 3800); };
const feeling = v => v > 60 ? 'Adores you' : v > 35 ? 'Really likes you' : v > 14 ? 'Likes you' : v > -8 ? 'Neutral' : v > -25 ? 'Annoyed with you' : v > -50 ? 'Dislikes you' : 'Hates you';
const save = () => { if (S) { if (!Store.saveLife(S) && !save.warned) { save.warned = true; say('This browser is blocking saves. Your life won\'t be kept.', 'bad'); } } };

// ---------- sheets ----------
function show(name, html, { cls = '', close = true } = {}) {
  const fresh = open !== name; open = name; sheet.className = cls; sheet.innerHTML = html; scrim.hidden = false; scrim.dataset.close = close ? '1' : '';
  if (fresh) { sheet.scrollTop = 0; sheet.focus({ preventScroll: true }); sheet.style.animation = 'none'; void sheet.offsetWidth; sheet.style.animation = ''; }
  sheet.querySelectorAll('canvas[data-p]').forEach(c => { const p = G.P(S, c.dataset.p); if (p) R.portrait(c, p, +c.dataset.m || 0, G.kinship(S, p) ? '#f0b63f' : '#8ccbe6', G.age(S, p)); });
}
function hide() { open = null; scrim.hidden = true; sheet.innerHTML = ''; }
const X = '<button class="x" data-do="close" aria-label="Close">×</button>';
const top = (h, p = '', x = true, pre = '') => `<div class="top">${pre}<div><h2>${esc(h)}</h2>${p ? `<p>${p}</p>` : ''}</div>${x ? X : ''}</div>`;
const face = (p, m = 0, s = '') => `<canvas class="face ${s}" data-p="${p.id}" data-m="${m}" aria-hidden="true"></canvas>`;
const moodAt = q => { const a = G.rel(S, q, G.me(S)).aff; return a > 14 ? 1 : a < -8 ? -1 : 0; };
const twistHtml = () => { const t = G.twist(S); return t ? `<div class="trouble twist"><b>Today: ${esc(t.t)}</b>${esc(t.d)}</div>` : ''; };
const troubleHtml = list => list.map(b => `<div class="trouble ${b.hot ? '' : 'mild'}"><b>${esc(b.t)}</b>${esc(b.d)}</div>`).join('');

let plan = {};
function showMorning() {
  const p = G.me(S), b = G.brewing(S), opts = G.focusOptions(S);
  if (plan.pick) return showPick();
  show('morning', `${top(`Day ${S.day}`, `${esc(p.name)}, ${G.age(S, p)}. ${p.job ? `${esc(G.jobTitle(p.job))}, ${clock(G.hours(p.job).start)} to ${clock(G.hours(p.job).end)}` : 'No job'}. Rent in ${G.rentIn(S)} day${G.rentIn(S) === 1 ? '' : 's'}.`, false)}
    ${S.day === 1 ? '<p class="lead">Pick one thing to focus on today. The rest of the day runs on habit and personality. Tap people and objects to step in.</p>' : ''}
    ${S.rentPaid?.d === S.day ? `<div class="trouble mild"><b>Rent day</b>You paid $${S.rentPaid.n}. You have $${p.money} left. Next rent in ${G.rentIn(S)} days.</div>` : ''}
    ${twistHtml()}${troubleHtml(b.slice(0, 3))}
    ${S.debt + S.shark && p.money ? `<button class="opt" data-do="money">Pay off what you owe<small>$${S.debt + S.shark} in total</small></button>` : ''}
    <h3>What's today about?</h3>
    <div class="list two">${opts.map(o => `<button class="opt" data-do="focus" data-id="${o.id}" ${o.blocked ? 'disabled' : ''}>${o.id === 'work' && G.owner(S) ? 'Work on the business' : FOCUS[o.id].name}<small>${o.blocked ? esc(o.blocked) : o.id === 'work' && G.owner(S) ? 'Better business, more stress' : FOCUS[o.id].sub}</small>${o.today && !o.blocked ? `<small class="${o.today.good ? 'yes' : 'no'}">Today: ${esc(o.today.t)}</small>` : ''}${o.against ? `<small class="no">${TRAITS[o.against].name}: hates this</small>` : o.loves ? `<small class="yes">${TRAITS[o.loves].name}: loves this</small>` : ''}</button>`).join('')}</div>
    ${p.job ? `<button class="opt" data-do="sick" aria-pressed="${!!plan.sick}">${G.owner(S) ? 'Don\'t open today' : 'Call in sick today'}<small>${G.owner(S) ? 'You still pay everyone, and business suffers' : G.sickFree(S) ? 'No pay, but nobody will blame you today' : 'No pay, and your boss will remember'}</small></button>` : ''}`, { close: false });
}
function showPick() {
  const p = G.me(S), kind = FOCUS[plan.pick].pick; let rows = '';
  if (kind === 'skill') rows = SKILLS.map(k => `<button class="opt" data-do="pick" data-arg="${k}">${LABEL[k]} ${Math.floor(p.skills[k])}<small>${{ smarts: 'Office, nursing and software jobs', charm: 'Talking your way in, and out', fitness: 'Physical jobs, health, running away', handiness: 'Trades, repairs, fewer kitchen fires' }[k]}</small></button>`).join('');
  if (kind === 'person') rows = G.folk(S).filter(q => G.rel(S, p, q).known && !G.baby(S, q) && q.livesWith !== 'care').sort((a, b) => G.rel(S, b, p).aff - G.rel(S, a, p).aff).map(q => `<button class="opt row" data-do="pick" data-arg="${q.id}">${face(q, moodAt(q), 's')}${esc(q.name)}<small>${G.kinship(S, q) ? `${G.kinship(S, q)}${G.minor(S, q) ? `, ${G.age(S, q)}` : ''}. ` : p.partner === q.id ? 'Your partner. ' : ''}${feeling(G.rel(S, q, p).aff)}</small></button>`).join('');
  if (kind === 'job') rows = Object.entries(JOBS).filter(([k, j]) => k !== p.job?.id && !j.own).map(([k, j]) => { const o = G.jobOdds(S, k), needs = [...Object.entries(j.req).map(([s, v]) => `${LABEL[s]} ${v}`), j.edu ? EDU[j.edu] : ''].filter(Boolean).join(', '); return `<button class="opt" data-do="pick" data-arg="${k}" ${o ? '' : 'disabled'}>${j.name}, $${j.pay} a shift<small>${clock(j.start)} to ${clock(j.end)}${needs ? `. Wants ${needs}` : '. Wants a pulse'}</small><small class="${o > .5 ? 'yes' : 'no'}">${o > .7 ? 'Good chance' : o > .4 ? 'Decent chance' : o > .15 ? 'Long shot' : o > 0 ? 'They\'ll laugh' : j.edu > p.edu ? 'You don\'t have the education' : 'Not a chance yet'}</small></button>`; }).join('');
  if (kind === 'place') rows = Object.entries(VENUES).map(([k, v]) => { const why = G.placeBlocked(S, k, plan.sick), r = { gym: '6 am to 10 pm', school: '8 am to 9 pm', bar: '5 pm to late' }[k]; return `<button class="opt" data-do="pick" data-arg="${k}" ${why ? 'disabled' : ''}>${v.name}<small>${why ? esc(why) : `${v.blurb}. ${r}`}</small></button>`; }).join('');
  show('pick', `${top({ place: 'Go where?', skill: 'Get better at what?', person: 'Spend time with who?', job: 'Which job?' }[kind], kind === 'place' ? 'You\'ll meet different people in each.' : '', false)}<div class="list">${rows || '<p>Nobody to spend time with.</p>'}</div><button class="big alt" data-do="unpick">Back</button>`, { close: false });
}
function begin(focus, arg) { G.setPlan(S, { focus, arg, sick: plan.sick }); plan = {}; hide(); sound('good'); save(); }

function showEvent() {
  const v = G.viewEvent(S); sound(v.mark ? 'night' : 'trouble');
  show('event', `${v.mark ? '<p class="mark">A new chapter</p>' : ''}${top(v.title, '', false, v.who ? face(v.who, moodAt(v.who)) : '')}<p class="lead">${esc(v.text)}</p>${v.because ? `<p class="why">Why: ${esc(v.because)}</p>` : ''}
    <div class="list">${v.choices.map(c => `<button class="opt" data-do="choose" data-i="${c.i}" ${c.off ? 'disabled' : ''}>${esc(c.label)}${c.off || c.hint ? `<small>${esc(c.off || (SKILLS.includes(c.hint.toLowerCase()) ? `Depends on ${c.hint} (yours is ${Math.floor(G.me(S).skills[c.hint.toLowerCase()])})` : c.hint))}</small>` : ''}</button>`).join('')}</div>`, { cls: v.mark ? 'event chapter' : 'event', close: false });
}
function showOutcome() {
  const o = S.outcome;
  show('outcome', `${top(o.title, '', false)}<p class="lead">${esc(o.text)}</p>${o.deltas.length ? `<div class="chips">${o.deltas.map(d => `<span class="chip ${d.good ? 'good' : 'bad'}">${esc(d.t)}</span>`).join('')}</div>` : ''}<button class="big" data-do="dismiss">Carry on</button>`, { close: false });
}
function showNight() {
  const r = S.report, b = G.brewing(S); sound('night');
  show('night', `${top(`Day ${S.day} is over`, `${r.slept ? `About ${Math.round(r.slept)} hours of sleep.` : ''}`, false)}
    ${r.rows.length ? `<div class="chips">${r.rows.map(x => `<span class="chip ${x.good ? 'good' : 'bad'}">${x.l} ${x.n > 0 ? '+' : '−'}${x.unit}${Math.abs(x.n)}</span>`).join('')}</div>` : ''}
    ${r.log.length ? `<div class="lines">${r.log.map(l => `<div class="${l.k === 'event' ? '' : esc(l.k)}">${esc(l.t)}</div>`).join('')}</div>` : '<p>Nothing happened. Enjoy it.</p>'}
    ${r.bills?.length ? `<h3>Money today</h3><div class="lines">${r.bills.slice().sort((a, b) => b.n - a.n).map(x => `<div class="${x.n < 0 ? 'bad' : 'good'}">${esc(x.t)}: ${x.move ? '' : x.n < 0 ? '−' : '+'}$${Math.abs(x.n)}</div>`).join('')}</div>` : ''}
    ${r.feel.length ? `<h3>How people feel about you</h3><div class="chips">${r.feel.map(f => `<span class="chip ${f.d > 0 ? 'good' : 'bad'}">${esc(f.name)} ${f.d > 0 ? '+' : '−'}${Math.abs(f.d)}</span>`).join('')}</div>` : ''}
    ${r.mad.length ? `<h3>Still mad</h3><div class="lines">${r.mad.map(m => `<div>${esc(m.name)}, about ${esc(m.why)}</div>`).join('')}</div>` : ''}
    ${r.news.length ? `<h3>Meanwhile</h3><div class="lines">${r.news.map(n => `<div>${esc(n)}</div>`).join('')}</div>` : ''}
    ${b.length ? `<h3>Brewing</h3>${troubleHtml(b.slice(0, 4))}` : ''}
    <button class="big" data-do="next">Wake up</button>`, { close: false });
}
function showDead() {
  const d = S.dead, p = G.me(S), top2 = SKILLS.slice().sort((a, b) => p.skills[b] - p.skills[a])[0]; const fans = G.folk(S).filter(q => G.rel(S, q, p).aff > 25).length, foes = G.folk(S).filter(q => G.rel(S, q, p).aff < -25).length;
  if (!S.buried) { S.buried = true; Store.addPast({ from: S.from ?? 18, gen: S.gen || 1, name: p.name, look: p.look, age: d.age, days: d.day, cause: d.cause, line: `${d.line} ${G.epitaph(S)}`, story: S.story, traits: p.traits.concat(p.hidden) }); sound('dead'); save(); }
  const heirs = G.heirs(S), from = S.from ?? 18;
  show('dead', `${top(`${p.name}, ${from} to ${d.age}`, `${S.gen > 1 ? `Generation ${S.gen}. ` : ''}${esc(d.cause)}`, false, face(p))}<p class="lead">${esc(d.line)}</p>
    <p><b>${esc(G.epitaph(S))}</b></p><p>${fans ? `${fans} ${fans === 1 ? 'person' : 'people'} cried.` : 'Nobody cried where anyone could see.'} ${foes ? `${foes} ${foes === 1 ? 'person' : 'people'} said "well."` : ''} Best known for ${LABEL[top2].toLowerCase()}. Left behind $${p.money}${S.debt + S.shark ? ` and $${S.debt + S.shark} in debt` : ''}.</p>
    ${heirs.length ? `<h3>Carry on as</h3><p>You take on what's left of the money, the debts and the grudges.</p><div class="list">${heirs.map(h => { const a = G.age(S, h), bits = `${G.kinship(S, h)}, ${a || 'a baby'}. ${G.minor(S, h) ? 'Skips ahead to 18' : feeling(G.rel(S, h, p).aff).replace('you', p.name)}`; return `<button class="opt row" data-do="heir" data-who="${h.id}">${face(h, moodAt(h), 's')}${esc(h.name)}<small>${esc(bits)}</small></button>`; }).join('')}</div>` : ''}
    <h3>A life</h3><div class="lines">${S.story.map(s => `<div><span>${s.age}</span>${esc(s.t)}</div>`).join('')}</div><button class="big ${heirs.length ? 'quiet' : ''}" data-do="again">${heirs.length ? 'Let this family go and start over' : 'Start a new life'}</button>`, { cls: 'dead full', close: false });
}

const kidTies = q => (G.minor(S, q) ? [] : G.ties(S, q));
function showSetup(id) {
  const p = G.me(S), q = G.P(S, id), list = G.others(S).filter(o => o !== q && o.id !== p.partner && G.rel(S, p, o).known && !G.rel(S, q, o).known);
  show('setup', `${top(`Who should ${q.name} meet?`, 'If they\'re both single, it might turn into something. You\'ll get the credit or the blame.')}<div class="list">${list.map(o => `<button class="opt row" data-do="setup" data-who="${id}" data-arg="${o.id}">${face(o, moodAt(o), 's')}${esc(o.name)}<small>${o.partner ? `Seeing ${esc(G.P(S, o.partner)?.name)}` : 'Single'}. ${TRAITS[o.traits[0]].name}</small></button>`).join('') || '<p>They already know everyone you know.</p>'}</div>`);
}
function showPerson(id) {
  const p = G.me(S), q = G.P(S, id); if (id === S.playerId) return showLife(); const r = G.rel(S, q, p), here = q.where === p.where && ['home', 'venue'].includes(p.where) && S.phase === 'day';
  if (!G.rel(S, p, q).known) return show('person', `${top('Someone new', `${G.gender(q)}, about ${G.age(S, q)}. You haven't met.`, true, face(q))}<p>${TRAITS[q.traits[0]].name}, by the look of it.</p>${here ? `<button class="big" data-do="social" data-id="introduce" data-who="${id}">Introduce yourself</button>` : ''}`);
  const ties = kidTies(q);
  const kin = G.kinship(S, q), kid = G.minor(S, q); const status = [G.gender(q), kin ? kin : p.partner === id ? S.engaged === id ? 'Engaged to you' : 'Your partner' : S.affair === id ? 'Your secret' : q.ex ? 'Your ex' : q.id === S.roommateId ? 'Roommate' : q.role, G.age(S, q) || 'newborn', kid ? (q.livesWith === p.id ? 'lives with you' : q.livesWith === 'care' ? 'in foster care' : `lives with ${G.P(S, q.livesWith)?.name}`) : q.job ? G.jobTitle(q.job) : 'Out of work', q.preg?.told ? 'Pregnant' : '', q.partner && q.partner !== p.id ? `${q.spouse ? 'Married to' : 'Seeing'} ${G.P(S, q.partner)?.name}` : ''].filter(Boolean).join(', ');
  const acts = Object.keys(SOCIALS).filter(k => { const why = G.reason(S, k, id); return !why && !(k === 'borrow' && r.aff < 0) && !(k === 'apology' && !r.mem.some(m => m.w < 0 && !m.s)); });
  show('person', `${top(q.name + ' ' + q.last, esc(status), true, face(q, moodAt(q)))}
    <div class="stat"><span>Affection</span><i style="--v:${(r.aff + 100) / 2}%;--c:${r.aff < 0 ? '#d8361f' : '#157a45'}"></i><em>${Math.round(r.aff)}</em></div><div class="stat"><span>Trust</span><i style="--v:${r.trust}%"></i><em>${Math.round(r.trust)}</em></div>${kid && q.livesWith === p.id ? `<div class="stat"><span>Looked after</span><i style="--v:${q.care}%;--c:${q.care < 32 ? '#d8361f' : '#157a45'}"></i><em>${Math.round(q.care)}</em></div>` : ''}${kid && G.age(S, q) >= 5 ? `<div class="stat"><span>Schoolwork</span><i style="--v:${q.school || 0}%;--c:#3558b8"></i><em>${Math.floor(q.school || 0)}</em></div><p>${(q.school || 0) >= 60 ? 'On track for a degree.' : (q.school || 0) >= 38 ? 'On track for a certificate. 60 gets a degree.' : 'On track to just finish school. 38 gets a certificate.'}</p>` : ''}${!kid && r.attr > 0 && r.known && (r.aff > 15 || p.partner === id) ? `<div class="stat"><span>Attraction</span><i style="--v:${r.attr}%;--c:#c8587d"></i><em>${Math.round(r.attr)}</em></div>` : ''}
    <p>${kid && G.age(S, q) < 5 ? 'Too small to have opinions. Almost.' : `<b>${feeling(r.aff)}.</b> ${kin ? `Traits: ${TRAITS[q.traits[0]].name.toLowerCase()}, ${TRAITS[q.traits[1]].name.toLowerCase()}.` : r.aff > 8 || r.trust > 50 || q.id === S.roommateId ? `${TRAITS[q.traits[0]].name}${r.trust > 55 ? ` and ${TRAITS[q.traits[1]].name.toLowerCase()}` : ', from what you can tell'}.` : 'You don\'t know them well yet.'}`}${q.habit > 45 && r.trust > 40 ? ' Drinking a lot lately.' : ''}${q.stress > 65 && !kid ? ' Seems to be struggling.' : ''}</p>${p.partner === id ? (m => `<p class="mind ${m.bad ? 'bad' : ''}"><b>On their mind:</b> ${esc(m.t)}${m.why ? `<small>${esc(m.why)}</small>` : ''}</p>`)(G.mind(S, q)) : ''}${kid && G.age(S, q) >= 3 && (q.livesWith === 'care' || G.kinship(S, q)) ? `<div class="stat"><span>Stress</span><i style="--v:${q.stress}%;--c:${q.stress > 65 ? '#d8361f' : '#c8587d'}"></i><em>${Math.round(q.stress)}</em></div>${q.stress > 35 ? `<p><b>On their mind:</b> ${esc(G.worries(S, q)[0]?.[1] || 'Nothing big. It will pass.')}</p>` : ''}` : ''}
    ${here ? `<div class="list two">${acts.map(k => `<button class="opt" data-do="social" data-id="${k}" data-who="${id}">${SOCIALS[k].name}</button>`).join('')}</div>` : S.phase === 'day' && !G.lives(S, q) && !kid ? `<button class="big" data-do="invite" data-who="${id}" ${q.where === 'home' || p.where !== 'home' ? 'disabled' : ''}>${p.where !== 'home' ? 'You\'re out right now' : q.where === 'home' ? 'Already here' : 'Invite over'}</button>` : ''}
    ${S.phase === 'day' && !kid && worse(id).length ? `<button class="opt bad" data-do="worse" data-who="${id}">Bad ideas<small>You'll see the odds first</small></button>` : ''}
    ${q.grown && q.parents?.includes(p.id) ? (w => `<button class="big alt" data-do="askswitch" data-who="${id}" ${w ? 'disabled' : ''}>${w || `Live as ${esc(q.name)}`}</button>`)(G.switchReason(S, id)) : ''}
    ${ties.length ? `<h3>Other people</h3><div class="lines">${ties.slice(0, 6).map(t => `<div class="${/^Can't/.test(t) ? 'bad' : 'good'}">${esc(t)}</div>`).join('')}</div>` : ''}
    ${r.mem.length ? `<h3>What ${esc(q.name)} remembers</h3><div class="lines">${r.mem.slice(0, 6).map(m => `<div class="${m.w < 0 && !m.s ? 'bad' : 'good'}">${esc(m.t[0].toUpperCase() + m.t.slice(1))}${m.s ? ' (forgiven)' : ''}</div>`).join('')}</div>` : ''}`);
}
function showPeople() {
  const p = G.me(S), list = G.folk(S).filter(q => G.rel(S, p, q).known).sort((a, b) => !!G.kinship(S, b) - !!G.kinship(S, a) || (p.partner === b.id) - (p.partner === a.id) || G.rel(S, b, p).aff - G.rel(S, a, p).aff);
  show('people', `${top('People', 'They all have lives of their own.')}<div class="list">${list.map(q => `<button class="opt row" data-do="person" data-who="${q.id}">${face(q, moodAt(q), 's')}${esc(q.name)}${G.minor(S, q) ? `, ${G.age(S, q) || 'newborn'}` : p.partner === q.id && !p.spouse ? ', your partner' : ''}<small>${G.gender(q)}. ${G.kinship(S, q) ? `${G.kinship(S, q)}. ` : ''}${feeling(G.rel(S, q, p).aff)}. ${kidTies(q)[0] && !G.kinship(S, q) ? `${esc(kidTies(q)[0])}. ` : ''}${q.where === p.where && p.where !== 'out' ? 'Here now' : q.where === 'home' ? 'At your place' : G.lives(S, q) ? 'Out' : q.livesWith === 'care' ? 'In foster care' : G.kinship(S, q) ? 'Lives elsewhere' : esc(q.role)}</small></button>`).join('') || '<p>There\'s nobody. That can change.</p>'}</div>`);
}
function showMoney() {
  const p = G.me(S), rent = G.rentIn(S);
  const block = (k, name, note) => { const owe = S[k]; if (!owe) return ''; const full = Math.min(owe, p.money), some = [50, 100, 250].filter(n => n < full); return `<h3>${name}: $${owe}</h3><p>${note}</p><div class="list two">${some.map(n => `<button class="opt" data-do="pay" data-k="${k}" data-n="${n}">Pay $${n}</button>`).join('')}<button class="opt" data-do="pay" data-k="${k}" data-n="${full}" ${full ? '' : 'disabled'}>${!full ? 'You have no cash' : full === owe ? `Pay it all: $${full}` : `Pay all you have: $${full}`}</button></div>`; };
  show('money', `${top('What you owe', `You have $${p.money}. Rent is $${S.rent}, due in ${rent} day${rent === 1 ? '' : 's'}.`)}${block('debt', 'Credit card', 'Grows 2.5% every day. Collectors call at $900.')}${block('shark', 'Sunshine Cash', `Due in ${Math.max(0, S.sharkDay - S.day)} day${S.sharkDay - S.day === 1 ? '' : 's'}. They come to your door.`)}${S.debt + S.shark ? '' : '<p class="lead">Nothing. Enjoy how that feels.</p>'}`);
}
function goalHtml() {
  const g = S.goal; if (!g || g.id === 'none') return '<p>Nothing big right now.</p><button class="big alt" data-do="goal">Choose a life goal</button>';
  const r = G.progress(S); return `<p><b>${GOALS[g.id].name}.</b> ${g.done ? 'You did it.' : `${esc(r.text)}.`}</p><div class="stat"><span>So far</span><i style="--v:${g.done ? 100 : r.pct * 100}%;--c:#157a45"></i><em>${g.done ? 100 : Math.floor(r.pct * 100)}%</em></div><button class="big alt" data-do="goal">${g.done ? 'Choose another goal' : 'Want something else'}</button>`;
}
function showGoal(forced) {
  const p = G.me(S), g = S.goal, l = S.legacy, mine = p.traits.concat(p.revealed ? [p.hidden] : []);
  show('goal', `${top('What do you want out of this?', g && g.id !== 'none' && !g.done ? 'Giving up on the old one will sting.' : 'One big thing for this whole life. You can change your mind, at a cost.', !forced)}<div class="list">${Object.entries(GOALS).filter(([k]) => k !== g?.id && !S.goalsDone.includes(k)).map(([k, x]) => `<button class="opt" data-do="setgoal" data-k="${k}">${x.name}<small>${x.sub}</small>${l?.id === k ? `<small class="${l.done ? 'yes' : 'no'}">${esc(l.name)} wanted this${l.done ? ', and got it' : ' and never got it'}</small>` : mine.includes(x.fits) ? `<small class="yes">${TRAITS[x.fits].name}: suits you</small>` : ''}</button>`).join('')}${g?.id === 'none' ? '' : '<button class="opt" data-do="setgoal" data-k="none">Nothing. Just get through it<small>You can choose one later, under Life</small></button>'}</div>`, { close: !forced });
}
function showHomes() {
  show('homes', `${top('Other homes', 'You pay the deposit once, then rent every few days. Miss it twice and you\'re out.')}<div class="list">${['apartment', 'house', 'loft'].map(k => { const h = HOMES[k], why = S.phase === 'night' ? 'Not tonight' : G.homeReason(S, k); return `<button class="opt" data-do="movehome" data-k="${k}" ${why ? 'disabled' : ''}>${h.name}<small>${h.blurb}</small><small>Rent $${h.rent}. Deposit $${h.deposit}.</small>${why ? `<small class="no">${esc(why)}</small>` : ''}</button>`; }).join('')}</div>`);
}
const PATHS = { manage: 'You manage people.', coast: 'You\'re coasting: home two hours early, and no more promotions.' };
function workHtml(j) {
  const own = j.id === 'own', n = G.nextStep(S), avg = G.takings(j), bar = (l, v, low) => `<div class="stat"><span>${l}</span><i style="--v:${v}%;--c:${v < low ? '#d8361f' : '#157a45'}"></i><em>${Math.floor(v)}</em></div>`;
  const spell = !j.spell ? '' : j.spell.x > 1 ? ' There\'s a line outside.' : ' It\'s been very quiet.';
  const about = own ? `You own <b>${esc(j.name)}</b>. ${j.books.length ? `It's ${avg >= 0 ? `making about $${avg}` : `losing about $${-avg}`} a day.` : 'It opens tomorrow.'}${spell}` : `${esc(G.jobTitle(j))} at ${esc(JOBS[j.id].at)}. $${G.wage(j)} a shift. ${PATHS[j.path] || ''}`;
  return `<p>${about}</p>${bar(own ? 'Business' : 'Standing', j.perf, 32)}
    ${own ? '<p>Your trade, charm and smarts all help it. So does a rested, happy team.</p>' : ''}${j.crew?.length ? `<div class="lines">${j.crew.map(c => `<div class="${c.out || c.m < 38 ? 'bad' : 'good'}">${esc(c.n)}: ${G.crewLine(c).toLowerCase()}</div>`).join('')}</div>` : ''}
    ${j.bluff ? '<p><b>You\'re bluffing.</b> You\'ll have bad shifts until your skills catch up with the title, and they could find out.</p>' : ''}${needHtml(j, n)}
    ${own || j.level >= 2 || j.path ? '<button class="big alt" data-do="career">Change how you work</button>' : ''}`;
}
function needHtml(j, n) {
  const row = x => `<div class="${x.ok ? 'good' : 'bad'}">${LABEL[x.k]} ${x.n}, you have ${x.have}</div>`;
  if (j.bluff) return `<div class="lines">${G.needsNow(S).map(row).join('')}</div>`;
  if (!n || j.path === 'coast') return '';
  return `<p><b>Next: ${n.title}.</b> ${n.wait ? 'They\'re holding it for you.' : n.list.length ? 'Good shifts, and:' : 'Takes good shifts. The one after that also takes skill.'}</p>${n.list.length ? `<div class="lines">${n.list.map(row).join('')}</div>` : ''}`;
}
function showCareer() {
  const j = G.me(S).job; if (!j) return showLife();
  const own = j.id === 'own', w = path => G.wage({ ...j, path }), money = n => n.toLocaleString('en-US');
  const o = (id, name, sub) => { const why = G.careerReason(S, id); return `<button class="opt" data-do="setcareer" data-k="${id}" ${why ? 'disabled' : ''}>${name}<small>${esc(sub)}</small>${why ? `<small class="no">${esc(why)}</small>` : ''}</button>`; };
  const list = own ? [o('sell', `Sell it for $${G.bizWorth(j)}`, 'What it\'s worth depends on how it\'s doing'), o('close', `Close it down: $${G.closing(j)}`, 'You pay everyone\'s last week, and that\'s the end of it')]
    : [o('manage', 'Manage people', `$${w('manage')} a shift, every shift. More stress, and three people's problems`), o('own1', `Open your own place: $${G.OPEN[1]}`, 'Some days pay double, some days cost you'), o('own2', `Open it properly: $${money(G.OPEN[2])}`, 'Twice the business, twice the hole. What you don\'t have goes on the card'), o('coast', 'Coast', `$${w('coast')} a shift, home two hours early, far less stress. No more promotions`), j.path ? o('plain', 'Just do the job', `$${w(null)} a shift, normal hours`) : ''];
  show('career', `${top(own ? j.name : 'How you work', own ? `Business is at ${Math.floor(j.perf)}. You've put $${money(j.in)} in.` : `Right now: ${esc(G.jobTitle(j).toLowerCase())}, $${G.wage(j)} a shift.`)}<div class="list">${list.join('')}</div><button class="big alt" data-do="life2">Back</button>`);
}
function showLife() {
  const p = G.me(S), j = p.job, need = EDU_CREDITS[p.edu]; const st = (l, v, c) => `<div class="stat"><span>${l}</span><i style="--v:${v}%;--c:${c}"></i><em>${Math.floor(v)}</em></div>`;
  show('life', `${top(p.name, `Age ${G.age(S, p)}. ${HOMES[S.home].name}.`, true, face(p, p.stress > 65 ? -1 : 1))}
    <div class="list">${p.traits.concat(p.revealed ? [p.hidden] : []).map(t => `<p><b>${TRAITS[t].name}.</b> ${TRAITS[t].blurb}</p>`).join('')}${p.revealed ? '' : '<p><b>Something else.</b> You haven\'t worked this one out yet.</p>'}</div>
    <h3>What you want</h3>${goalHtml()}
    <h3>Skills</h3>${SKILLS.map(k => st(LABEL[k], p.skills[k], '#3558b8')).join('')}
    <h3>Body</h3><div class="lines">${G.bodyLines(S).map(([l, v, bad]) => `<div class="${bad ? 'bad' : ''}"><span>${l}</span>${v}</div>`).join('')}</div>
    <h3>Work</h3>${j ? workHtml(j) : '<p>Unemployed. Choose "Look for a job" in the morning.</p>'}
    <p>Education: ${EDU[p.edu]}.${need ? ` ${Math.floor(p.credits)} of ${need} classes toward a ${EDU[p.edu + 1].toLowerCase()}.` : ''}${S.record ? ' There\'s a mark on your record.' : ''}</p>
    <h3>Money</h3><p>$${p.money} cash. Rent is $${S.rent}, due in ${G.rentIn(S)} day${G.rentIn(S) === 1 ? '' : 's'}.${S.debt ? ` You owe $${S.debt} on the card.` : ''}${S.shark ? ` You owe Sunshine Cash $${S.shark}.` : ''}</p>${S.debt + S.shark ? '<button class="big alt" data-do="money">Pay off what you owe</button>' : ''}
    <h3>Home</h3><p>${HOMES[S.home].name}. ${HOMES[S.home].blurb || 'Everything in here is damp, including the TV remote.'}</p><button class="big alt" data-do="homes">Look at other homes</button>
    <h3>Family</h3><p>${[G.spouse(S) ? `Married to ${esc(G.spouse(S).name)}.` : G.partner(S) ? `With ${esc(G.partner(S).name)}, not married.` : 'Single.', p.preg ? 'Pregnant.' : '', G.childrenOf(S).length ? `Children: ${G.childrenOf(S).map(k => `${esc(k.name)} (${G.age(S, k) || 'newborn'})`).join(', ')}.` : 'No children.', S.line?.length ? `You came after ${esc(S.line.map(x => x.name).join(', then '))}.` : ''].filter(Boolean).join(' ')}</p>
    ${arcHtml()}<h3>Your story so far</h3><div class="lines">${S.story.slice(-14).map(s => `<div><span>${s.age}</span>${esc(s.t)}</div>`).join('')}</div>`);
}
function arcHtml() { const l = G.arcLines(S), on = l.filter(x => x.on), done = l.filter(x => !x.on); return on.length || done.length ? `<h3>Unfinished business</h3>${on.length ? `<div class="list">${on.map(x => `<p><b>${esc(x.t)}.</b> ${esc(x.d)}</p>`).join('')}</div>` : '<p>Nothing, for once.</p>'}${done.length ? `<p><b>Finished:</b> ${done.map(x => esc(x.t)).join('. ')}.</p>` : ''}` : ''; }
function showTrouble() { const b = G.brewing(S); show('trouble', `${top('Brewing', b.length ? 'Most disasters give you a warning. These are yours.' : '')}${b.length ? troubleHtml(b) : '<p class="lead">Nothing you know about.</p>'}${twistHtml()}<h3>Today</h3><div class="lines">${S.log.filter(l => l.d === S.day).slice(-12).reverse().map(l => `<div class="${l.k === 'event' ? '' : esc(l.k)}">${esc(l.t)}</div>`).join('') || '<div>Nothing yet.</div>'}</div>`); }
function showObj(id) {
  const at = S.at && VENUES[S.at], o = (at || HOMES[S.home]).objs[id], p = G.me(S); if (!at && p.where !== 'home') return say('You\'re out. Home will have to wait.');
  let ids = at ? VENUE_ACTS[id] : OBJ_ACTS[id].filter(a => a !== 'apply' && !(a === 'fix' && !S.broken) && !(a === 'group' && p.habit < 20 && G.hb(p).smoke < 20 && G.tolerance(S) < 2) && !(a === 'patches' && G.hb(p).smoke < 10)); if (!at && id === 'desk' && HOMES[S.home].objs.toolbox.hide) ids = ids.concat(S.broken ? ['fix'] : [], 'tinker');
  show('obj', `${top(o.name)}<div class="list">${ids.map(a => { const A = ACTIONS[a], why = G.reason(S, a), good = Object.entries(A.fx).filter(([k, v]) => Math.abs(v) >= 4 && k !== 'habit').map(([k, v]) => `${LABEL[k]} ${v > 0 ? '+' : '−'}${Math.abs(v)}`).concat(Object.keys(A.xp || {}).map(k => `builds ${LABEL[k].toLowerCase()}`)).slice(0, 4).join(', '); return `<button class="opt" data-do="act" data-id="${a}" ${why ? 'disabled' : ''}>${A.name}<small>${why ? esc(why) : [A.cost && !/\$/.test(A.name) ? '$' + A.cost : '', good].concat(A.venue ? VENUES[A.venue].blurb.replace(/^\$\d+\. /, '') : '').filter(Boolean).join('. ') || (a === 'leave' ? 'Back in 15 minutes' : a === 'sleep' ? 'End the day' : '')}</small>${!why && bodyNote(a) ? `<small>${bodyNote(a)}</small>` : ''}${!why && ['drink', 'round'].includes(a) && drinkNote() ? `<small class="no">${drinkNote()}</small>` : ''}</button>`; }).join('')}${badHere(id) ? '<button class="opt bad" data-do="bad">Bad ideas<small>You\'ll be told what they could cost</small></button>' : ''}</div>`);
}
const bodyNote = a => a === 'takeout' ? 'Quick, and good. Bad for you if it\'s most days' : a === 'cook' ? 'Good for you' : a === 'smoke' || a === 'smokeBar' ? `Stress −${G.relief(G.me(S))}. You get hooked, and it takes years off you` : a === 'patches' ? 'Five days without the worst of it' : a === 'group' && G.hb(G.me(S)).smoke >= 20 ? 'Helps with smoking too' : '';
const drinkNote = () => G.mixing(S) ? 'You took something to calm down. Together, they can stop your breathing' : G.level(S) === 3 ? 'You\'re wasted. One more could put you in the hospital' : G.level(S) === 2 ? 'You\'re already drunk' : '';
const badHere = id => S.at ? S.at === 'bar' && ['taps', 'booth'].includes(id) : ['door', 'counter'].includes(id);
const pct = n => `${Math.round(n * 100)}%`, range = ([a, b]) => a === b ? `$${a}` : `$${a} to $${b}`;
function showBad() { // everything unwise you could do from here
  const p = G.me(S), bar = S.at === 'bar', v = S.vice; if (S.phase !== 'day' || !(bar || p.where === 'home')) return say('Not from here.');
  const row = (id, sub, act = 'deed') => { const why = G.reason(S, id); return `<button class="opt" data-do="${act}" data-id="${id}" ${why ? 'disabled' : ''}>${ACTIONS[id].name}<small>${esc(why || sub)}</small></button>`; };
  const crime = id => row(id, `${range(G.takeOf(S, id))}. About ${pct(G.oddsOf(S, id).p)} to get away with it`, 'crime');
  const drunk = G.level(S) > 1 ? `<h3>While you're drunk</h3><div class="list">${[['textEx', 'It\'s only a message'], ['tellBoss', 'Everything. In writing. With attachments'], ['sing', 'They\'ll thank you']].filter(([k]) => !G.reason(S, k)).map(([k, t]) => row(k, t)).join('')}</div>` : '';
  const heard = bar ? [] : Object.values(S.people).filter(q => q.alive && q.id !== S.playerId && q.where === 'home' && !G.baby(S, q)).map(q => q.name);
  const temper = bar ? row('fight', `About ${pct(G.oddsOf(S, 'fight').p)} to win`, 'crime') : ['smashSmall', 'smashBig'].map(k => row(k, `$${G.SMASH[k]} to replace. ${k === 'smashBig' ? 'A lot less stress' : 'Less stress'}${heard.length ? `, and ${heard.length > 1 ? 'everyone at home' : heard[0]} will hear it` : '. Nobody else is home'}`)).join('');
  const pills = bar ? row('buyUp', '$30, enough for twice') + row('buyDown', '$30, enough for twice') : row('takeUp', `You have ${v.up}. Energy now, and a crash in two days`, 'pill') + row('takeDown', `You have ${v.down}. Less stress now, and it comes back in two days`, 'pill');
  show('bad', `${top('Bad ideas', bar ? 'The Wet Sock is full of them.' : 'Nobody is making you. That\'s the worst part.')}${drunk}
    <h3>Something to take</h3><div class="list">${pills}</div>${G.tolerance(S) > 1 ? `<p class="why">${G.tolerance(S) > 2 ? 'Your body is used to this now, and your heart has started skipping.' : 'It\'s working less each time.'} A few days off helps. So does the support group, or the clinic.</p>` : ''}
    <h3>Other people's things</h3><div class="list">${bar ? crime('pocket') : ['shoplift', 'breakin', 'shop'].map(crime).join('')}</div><h3>Temper</h3><div class="list">${temper}</div><p>For bad ideas about someone you know, open their page.</p>`);
}
const worse = id => ['wallet', 'dip', 'burgle'].filter(k => !G.reason(S, k, id)).slice(0, 1).concat(G.PERSONAL.filter(k => G.fits(S, k, id)));
function showWorse(id) { // the same, about one person
  const q = G.P(S, id), w = G.wrongOf(S, q), k = G.secretOf(S, q), l = worse(id), theft = l.filter(x => G.CRIMES[x]), rest = l.filter(x => !G.CRIMES[x]);
  const row = x => { const why = G.reason(S, x, id), D = G.DARES[x]; return `<button class="opt" data-do="${D || G.CRIMES[x] ? 'crime' : 'deed'}" data-id="${x}" data-who="${id}" ${why ? 'disabled' : ''}>${D ? esc(D.label(S, q)) : x === 'affairEnd' ? `End it with ${esc(q.name)}` : dealName(x, q)}<small>${esc(why || (x === 'affairEnd' ? 'By message, from the sofa. It might still come out' : `About ${pct(G.oddsOf(S, x, id).p)} chance of ${G.CRIMES[x] ? 'getting away with it' : D.win[0].toLowerCase() + D.win.slice(1)}`))}</small></button>`; };
  const group = (t, sub, a) => (a.length ? `<h3>${t}</h3>${sub ? `<p>${esc(sub)}</p>` : ''}<div class="list">${a.map(row).join('')}</div>` : ''), g = r => rest.filter(x => r.test(x));
  show('worse', `${top('Bad ideas', `About ${esc(q.name)}, who's done ${w ? 'plenty to deserve it' : 'nothing to deserve it'}.`, true, face(q, moodAt(q)))}
    ${group('Behind someone\'s back', '', g(/^affair/))}${group('Things that aren\'t yours', '', theft.concat(g(/^phone/)))}${group('What you could say', k ? `You know that ${q.name} ${k}.` : 'You don\'t know anything real about them yet. Gossip and long talks are how people find out.', g(/^rumor|^black/))}${group('At work', '', g(/^sab/))}${group('Getting even', w ? `You haven't forgotten ${w}.` : '', g(/^rev/))}`);
}
const say1 = (x, q) => (typeof x === 'function' ? x(S, q) : x), dealName = (id, q) => (!q ? ACTIONS[id].name : { dip: `Pick ${esc(q.name)}'s pocket`, wallet: `Go through ${esc(q.name)}'s wallet`, burgle: `Rob ${esc(q.name)}'s place` }[id]);
function showCrime(id, who) {
  const q = who && G.P(S, who), o = G.oddsOf(S, id, who || null), D = G.DARES[id], C = G.CRIMES[id] || D, why = G.reason(S, id, who), n = G.plan(S, id, who);
  const name = D ? D.label(S, q) : dealName(id, q);
  show('crime', `${top(`${name}?`, '', true, q ? face(q, moodAt(q)) : '')}
    <div class="deal"><p><b>You'd get</b>${D ? esc(say1(D.gain, q)) : range(G.takeOf(S, id, q))}</p><p><b>${D ? D.win : 'Getting away with it'}</b>About ${pct(o.p)}</p><p><b>If it goes wrong</b>${esc(C.risk(S, q))}.</p></div>
    ${o.good.length ? `<p><b>Helps:</b> ${esc(o.good.join(', '))}.</p>` : ''}${o.bad.length ? `<p class="hurts"><b>Hurts:</b> ${esc(o.bad.join(', '))}.</p>` : ''}
    ${D ? (D.note ? `<p>${esc(D.note)}</p>` : '') : q ? `<p>It's ${esc(q.name)}'s money. They might notice later, even if you get away with it.</p>` : C.heat > 12 ? '<p>Even if it goes well, the police will take an interest.</p>' : ''}
    ${why ? `<p class="why">${esc(why)}.</p>` : ''}<button class="big danger" data-do="docrime" data-id="${id}" data-who="${who || ''}" data-n="${o.p}" ${why ? 'disabled' : ''}>Do it</button>
    ${C.plan ? `<button class="big alt" data-do="scout" data-id="${id}" data-who="${who || ''}" ${n > 1 || G.reason(S, 'scout') ? 'disabled' : ''}>${n > 1 ? 'You\'ve watched it enough' : `${n ? 'Watch it once more' : 'Watch the place first'}: better odds, one hour`}</button>` : ''}<button class="big alt" data-do="close">Don't</button>`);
}
function showMenu() {
  show('menu', `${top('Menu')}<div class="list"><button class="opt" data-do="sound" aria-pressed="${set.sound}">Sound is ${set.sound ? 'on' : 'off'}</button><button class="opt" data-do="backup">Back up or restore<small>Your life is saved only on this device</small></button><button class="opt" data-do="pasts">Past lives<small>${Store.past().length || 'None'} so far</small></button><button class="opt" data-do="howto">How this works</button><button class="opt" data-do="home">Save and go to the title</button>${S ? '<button class="opt" data-do="giveup">Abandon this life<small>There\'s no undo</small></button>' : ''}</div>`);
}
function showBackup(msg = '') {
  show('backup', `${top('Back up or restore', 'Deleting the app from your phone deletes your save. Keep a copy somewhere, like Notes.')}${msg ? `<p class="why">${esc(msg)}</p>` : ''}<button class="big" data-do="copy">Copy backup</button>${navigator.canShare && window.top === window ? '<button class="big alt" data-do="share">Save as a file</button>' : ''}<h3>Restore</h3><p>Paste a backup here. It replaces the life you have now.</p><textarea id="paste" aria-label="Backup text" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea><button class="big alt" data-do="restore">Restore from this</button>`);
}
function showPast(i) {
  const l = Store.past(); if (i != null && l[i]) { const x = l[i]; return show('past1', `${top(`${x.name}, ${x.from ?? 18} to ${x.age}`, esc(x.cause))}<p class="lead">${esc(x.line)}</p><div class="lines">${(x.story || []).map(s => `<div><span>${esc(s.age)}</span>${esc(s.t)}</div>`).join('')}</div><button class="big alt" data-do="pasts">All past lives</button>`); }
  show('past', `${top('Past lives')}<div class="list">${l.map((x, n) => `<button class="opt" data-do="past1" data-i="${n}">${esc(x.name)}, ${esc(x.from ?? 18)} to ${esc(x.age)}<small>${x.gen > 1 ? `Generation ${esc(x.gen)}. ` : ''}${esc(x.cause)}</small></button>`).join('') || '<p>Nobody has died yet. Give it time.</p>'}</div>`);
}
const HOWTO = `<div class="list"><p><b>Pick a focus each morning.</b> One big thing a day. There's never time for everything.</p><p><b>Step in when you want.</b> Tap a person or an object. Otherwise your personality takes over.</p><p><b>Watch the stress bar.</b> At the top, you stop being in charge.</p><p><b>Grant wants when you can.</b> Tap one to do it. It's the best stress relief there is.</p><p><b>Check Trouble.</b> Nearly every disaster shows up there first.</p><p><b>Read the small print on a bad idea.</b> It feels good now, and it always says what it could cost.</p><p><b>Or go looking for one.</b> Pills, stealing and drunk ideas are under Bad ideas: tap the counter, the front door, the bar, or someone you know. You'll see the odds and the risk first.</p><p><b>People remember.</b> Humiliate somebody, or blackmail them, and they may do it back. Trouble says who. Being kind to them first can stop it.</p><p><b>Look at the morning.</b> Some days are different, and one focus is worth much more than usual.</p><p><b>Go out to meet people.</b> Tap the front door, or pick Go out in the morning. The gym, night school and bar each draw a different crowd.</p><p><b>Good shifts get you asked. Skill gets you further.</b> The first promotion only takes good work. After that, the Life page says what you need. After two, you can manage people, open your own place, or take it easy.</p><p><b>Partners have plans.</b> Their page says what's on their mind. If they stop asking, worry.</p><p><b>Want something big.</b> Your life goal and other homes are under Life.</p><p><b>Family is up to you, mostly.</b> Partners move in when you marry. Pregnancy can happen without planning it. Children cost money and time, and they remember. Help with homework and they can start adult life with a degree. Once they're grown, open their page to live as them.</p><p><b>Death isn't always the end.</b> Carry on as your spouse or your child.</p><p><b>Time stops when you close the game.</b> There's one save, and no going back.</p></div>`;

// ---------- creating a person ----------
let mk = null;
const roll = () => { const r = a => a[Math.floor(Math.random() * a.length)]; return { name: '', look: { skin: r(LOOKS.skin), hair: r(LOOKS.hair), style: r(LOOKS.style), shirt: r(LOOKS.shirt) }, traits: [], into: ['she', 'he', 'they'], body: r(['carry', 'sire']) }; };
const BODY = { carry: 'Female', sire: 'Male' };
const askBody = () => show('body', `${top('One quick question', 'Everyone here is male or female now. Which are you?', false)}<div class="list">${Object.entries(BODY).map(([k, n]) => `<button class="opt" data-do="setbody" data-k="${k}">${n}</button>`).join('')}</div>`, { close: false });
const INTO = { all: ['Everyone', ['she', 'he', 'they']], w: ['Women', ['she', 'they']], m: ['Men', ['he', 'they']], none: ['Nobody', []] };
function showCreate() {
  const sw = (k, label, vals, txt) => `<h3>${label}</h3><div class="sw">${vals.map((v, i) => `<button data-do="look" data-k="${k}" data-v="${v}" ${txt ? 'class="w"' : `style="--c:${v}" aria-label="${label} ${i + 1}"`} aria-pressed="${mk.look[k] === v}">${txt ? v[0].toUpperCase() + v.slice(1) : ''}</button>`).join('')}</div>`;
  const y = open === 'create' ? sheet.scrollTop : 0;
  show('create', `<div class="top"><canvas class="face" id="mkface" style="width:104px;height:104px" aria-hidden="true"></canvas><div><h2>Who's going to live this one?</h2><p>18, broke, and moving in with a stranger.</p></div></div>
    <input type="text" id="mkname" maxlength="14" placeholder="First name" aria-label="First name" autocomplete="off" autocapitalize="words" value="${esc(mk.name)}">
    ${sw('skin', 'Skin', LOOKS.skin)}${sw('style', 'Hair', LOOKS.style, true)}${sw('hair', 'Hair color', LOOKS.hair)}${sw('shirt', 'Shirt', LOOKS.shirt)}
    <h3>Falls for</h3><div class="sw">${Object.entries(INTO).map(([k, [n, v]]) => `<button class="w" data-do="into" data-k="${k}" aria-pressed="${String(v) === String(mk.into)}">${n}</button>`).join('')}</div>
    <h3>Gender</h3><div class="sw">${Object.entries(BODY).map(([k, n]) => `<button class="w" data-do="mkbody" data-k="${k}" aria-pressed="${mk.body === k}">${n}</button>`).join('')}</div>
    <div><h3>Pick two traits</h3><p>There's a third. You'll find out.</p></div><div class="list two">${Object.entries(TRAITS).map(([k, t]) => { const on = mk.traits.includes(k), no = !on && (mk.traits.length >= 2 || mk.traits.some(x => TRAITS[x].opposite === k)); return `<button class="opt" data-do="trait" data-k="${k}" aria-pressed="${on}" ${no ? 'disabled' : ''}>${t.name}<small>${t.blurb}</small></button>`; }).join('')}</div>
    <button class="big" data-do="born" ${mk.traits.length === 2 ? '' : 'disabled'}>${mk.traits.length === 2 ? 'Move in' : 'Pick two traits first'}</button><button class="big alt" data-do="cancelnew">Back</button>`, { cls: 'full', close: false });
  sheet.scrollTop = y; R.portrait($('mkface'), { look: mk.look }, 1, '#f0b63f');
}

// ---------- title ----------
function showTitle() {
  title = true; hide(); hud.hidden = dock.hidden = true; $('title')?.remove(); toast.innerHTML = ''; R.resetView(); const life = Store.loadLife();
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches, ios = /iPhone|iPad/.test(navigator.userAgent);
  const d = document.createElement('div'); d.id = 'title';
  d.innerHTML = `<div><h1>Best Laid Plans</h1><p>You make the plan. Life has other ideas.</p></div><div class="list">${ios && !standalone && window.top === window ? '<p class="tip">Playing on iPhone? First tap Share, then Add to Home Screen, and start your life from that icon. Saves made here may not carry over.</p>' : ''}${life ? `<button class="big" data-do="continue">${life.dead ? `See who ${esc(G.me(life).name)} left behind` : `Continue as ${esc(G.me(life).name)}, ${G.age(life, G.me(life))}`}</button><button class="big alt" data-do="new">New life</button>` : '<button class="big" data-do="new">Start a life</button>'}<button class="big alt" data-do="titlemenu">Past lives and backup</button></div>`;
  $('app').append(d); layout();
}
function enter(s) { S = s; title = false; $('title')?.remove(); hud.hidden = dock.hidden = false; seenLog = S.log.length ? S.log[S.log.length - 1] : null; plan = {}; speed = 1; hide(); R.resetView(); hudKey = dockKey = ''; paint(); layout(); sync(); }

// ---------- HUD and dock ----------
const I = { pause: '<svg viewBox="0 0 20 20"><path d="M4 3h4v14H4zM12 3h4v14h-4z"/></svg>', one: '<svg viewBox="0 0 20 20"><path d="M5 3l12 7-12 7z"/></svg>', fast: '<svg viewBox="0 0 20 20"><path d="M1 3l9 7-9 7zM10 3l9 7-9 7z"/></svg>' };
let hudKey = '', dockKey = '';
function actText(p) { const a = p.act; if (!a) return 'Thinking'; const d = SOCIALS[a.id] || ACTIONS[a.id]; if (a.id === 'introduce') return 'Introducing yourself'; if (a.soc) return `${d.name} with ${G.P(S, a.who)?.name}`; if (a.id === 'listen') return `Talking with ${G.P(S, a.who)?.name}`; if (a.id === 'date') return `Out with ${G.P(S, a.arg)?.name}`; if (a.id === 'work' && p.job) return `At work until ${clock(a.end || G.hours(p.job).end)}`; return d.name; }
function paint() {
  if (!S) return; const p = G.me(S), n = p.needs;
  const h = `<div><div class="cash">$${p.money}${S.debt + S.shark ? `<button data-do="money" aria-label="You owe $${S.debt + S.shark}. Pay some off">owes $${S.debt + S.shark}</button>` : ''}</div><div class="sub">Day ${S.day}. ${G.rentIn(S) > 0 ? `Rent in ${G.rentIn(S)} day${G.rentIn(S) === 1 ? '' : 's'}` : 'Rent is due'}</div></div><div><div class="speed">${[[0, I.pause, 'Pause'], [1, I.one, 'Normal speed'], [3, I.fast, 'Fast']].map(([v, i, l]) => `<button data-do="speed" data-v="${v}" aria-label="${l}" aria-pressed="${speed === v}">${i}</button>`).join('')}</div><div class="time"><small>Age ${G.age(S, p)}</small> ${clock(S.minute)}</div></div>`;
  if (h !== hudKey) hud.innerHTML = hudKey = h;
  const col = (v, inv) => { const g = inv ? 100 - v : v; return g < 22 ? '#ff5a3c' : g < 45 ? '#ffb02e' : '#5fe08a'; }; const b = G.brewing(S), hot = b.some(x => x.hot), step5 = v => Math.round(v / 2) * 2;
  const bars = [...NEEDS.map(k => [LABEL[k], n[k]]), ['Health', p.health], ['Stress', p.stress, true]];
  const d = `<div class="now"><b>${esc(actText(p))}${p.queue.length ? `, then ${esc((SOCIALS[p.queue[0].id] || ACTIONS[p.queue[0].id]).name.toLowerCase())}` : ''}</b>${G.level(S) ? `<span class="tag l${G.level(S)}">${G.drunkWord(S)}</span>` : S.hung ? '<span class="tag">Hungover</span>' : ''}${p.act && !p.act.block && p.act.id !== 'listen' && S.phase === 'day' ? '<button data-do="cancel">Stop</button>' : ''}</div><div class="bars">${bars.map(([l, v, inv]) => `<div class="bar">${l}<i style="--v:${step5(v)}%;--c:${col(v, inv)}"></i></div>`).join('')}</div><div class="wants">${S.wants.map((w, i) => `<button class="${w.done ? 'done' : ''}" data-do="want" data-i="${i}">${w.done ? 'Done: ' : 'Wants to: '}${esc(w.text[0].toLowerCase() + w.text.slice(1))}</button>`).join('')}</div><div class="tabs"><button data-do="people">People</button><button data-do="life">Life</button><button data-do="trouble" class="${hot ? 'hot' : ''}">Trouble${b.length ? ` ${b.length}` : ''}</button><button data-do="menu">Menu</button></div>`;
  if (d !== dockKey) dock.innerHTML = dockKey = d;
  // new log lines become toasts
  const at = S.log.lastIndexOf(seenLog); for (const l of S.log.slice(at + 1)) if (S.phase === 'day' && l.k !== 'event') { say(l.t, l.k); if (l.k === 'good') sound('good'); else if (l.k === 'bad') sound('bad'); } seenLog = S.log[S.log.length - 1] ?? null;
}
function sync() { // which screen should be up?
  if (!S || title) return;
  if (S.dead) return open !== 'dead' && showDead();
  if (!G.me(S).body) return open !== 'body' && askBody();
  if (S.event) return open !== 'event' && (showEvent(), save());
  if (S.outcome) return open !== 'outcome' && showOutcome();
  if (S.phase === 'morning' && !S.goal) return open !== 'goal' && showGoal(true);
  if (S.phase === 'morning' && !['morning', 'pick', 'goal', 'homes', 'life', 'money', 'career'].includes(open)) return showMorning();
  if (S.phase === 'night' && open !== 'night') return showNight(), save();
}

// ---------- taps ----------
const DO = {
  close() { hide(); sync(); }, speed(d) { speed = +d.v; if (speed) wasSpeed = speed; paint(); },
  focus(d) { if (FOCUS[d.id].pick) { plan.pick = d.id; open = null; showPick(); } else begin(d.id); }, sick() { plan.sick = !plan.sick; showMorning(); }, pick(d) { const f = plan.pick; begin(f, d.arg); }, unpick() { plan.pick = null; open = null; showMorning(); },
  choose(d) { G.resolve(S, +d.i); save(); open = null; hide(); paint(); sync(); }, dismiss() { G.dismiss(S); hide(); save(); paint(); sync(); }, next() { hide(); G.nextDay(S); R.resetView(); save(); paint(); sync(); },
  askswitch(d) { const q = G.P(S, d.who), p = G.me(S); show('askswitch', `${top(`Live as ${q.name}?`, `You can't switch back to ${p.name}.`, true, face(q))}<p>${esc(p.name)} lives on, and you can call, visit and lose them. ${esc(q.name)} starts in a cheap apartment with their own money, job and education. Debts, savings and the house stay with ${esc(p.name)}.</p><button class="big" data-do="switchto" data-who="${d.who}">Live as ${esc(q.name)}</button><button class="big alt" data-do="close">Stay with ${esc(p.name)}</button>`); },
  switchto(d) {
    const p = G.me(S), h = G.P(S, d.who), past = { from: S.from ?? 18, gen: S.gen || 1, name: p.name, look: p.look, age: G.age(S, p), days: S.day, cause: `Still going. You left to follow ${h.name}`, line: G.epitaph(S), story: S.story, traits: p.traits.concat(p.hidden) };
    if (!G.switchTo(S, d.who)) return say('Not right now.'); Store.addPast(past); seenLog = null; plan = {}; hide(); R.resetView(); save(); paint(); sync();
  },
  heir(d) { const h = G.P(S, d.who), y = G.minor(S, h) ? 18 - G.age(S, h) : 0; if (!G.continueAs(S, d.who)) return; seenLog = null; plan = {}; hide(); R.resetView(); save(); paint(); sync(); if (y) say(`${y} year${y === 1 ? '' : 's'} later`); },
  setbody(d) { G.me(S).body = d.k; G.setGender(S, G.me(S), d.k === 'sire' ? 'he' : 'she'); hide(); save(); sync(); },
  again() { Store.saveLife(null); S = null; mk = roll(); title = true; hud.hidden = dock.hidden = true; hide(); showTitle(); showCreate(); },
  people: showPeople, life: showLife, trouble: showTrouble, menu: showMenu, person(d) { open = null; showPerson(d.who); }, cancel() { G.cancelAct(S); paint(); },
  bad() { open = null; showBad(); }, crime(d) { open = null; showCrime(d.id, d.who || null); }, worse(d) { open = null; showWorse(d.who); },
  deed(d) { DO.go(d.id, { who: d.who || null }); }, go(id, o = {}) { const r = G.enqueue(S, id, o); hide(); if (r === true && G.me(S).act?.block) say('Added. It\'ll have to wait until this is done.'); paint(); },
  docrime(d) { DO.go(d.id, { who: d.who || null, arg: { odds: +d.n } }); }, scout(d) { DO.go('scout', { arg: { id: d.id, who: d.who || null } }); },
  pill(d) { const w = G.pillRisk(S, d.id); if (!w) return DO.go(d.id); show('pill', `${top('Are you sure?')}<p class="lead">${esc(w)}</p><p>You could die of this.</p><button class="big danger" data-do="deed" data-id="${d.id}">Take it anyway</button><button class="big alt" data-do="close">Put it back</button>`); },
  act(d) { const r = G.enqueue(S, d.id); hide(); if (r === true && G.me(S).act?.block) say('Added. It\'ll have to wait until this is done.'); paint(); },
  money() { if (S.event || S.outcome || S.dead) return; open = null; showMoney(); }, pay(d) { if (G.payOff(S, d.k, +d.n)) { sound('good'); save(); paint(); showMoney(); } },
  goal() { open = null; showGoal(); }, career() { open = null; showCareer(); }, life2() { open = null; showLife(); }, setcareer(d) { if (G.changeCareer(S, d.k)) { sound('good'); hide(); save(); paint(); sync(); } }, setgoal(d) { G.setGoal(S, d.k); hide(); save(); paint(); sync(); }, homes() { open = null; showHomes(); }, movehome(d) { if (G.moveTo(S, d.k)) { sound('good'); hide(); R.resetView(); save(); paint(); sync(); } },
  setup(d) { G.enqueue(S, 'setup', { who: d.who, arg: d.arg }); hide(); paint(); },
  social(d) { if (d.id === 'setup') { open = null; return showSetup(d.who); } G.enqueue(S, d.id, { who: d.who }); hide(); paint(); }, invite(d) { say(G.invite(S, d.who)); hide(); },
  want(d) { const w = S.wants[+d.i]; if (!w || w.done || S.phase !== 'day') return; const at = G.me(S).where; if (at === 'out') return say('Not from here. You\'re out.'); if (w.who && G.P(S, w.who).where !== at) { return G.lives(S, G.P(S, w.who)) ? say(`${G.P(S, w.who).name} is out right now.`) : showPerson(w.who); } const why = G.reason(S, w.act, w.who); if (why) return say(why); G.enqueue(S, w.act, { who: w.who }); paint(); },
  sound() { set.sound = !set.sound; Store.saveSettings(set); showMenu(); }, backup: () => showBackup(), pasts: () => { open = null; showPast(); }, past1(d) { open = null; showPast(+d.i); }, howto() { show('howto', top('How this works') + HOWTO); }, home() { save(); S = null; showTitle(); },
  giveup() { show('giveup', `${top('Abandon this life?', 'It ends here and goes into your past lives. There\'s no undo.')}<button class="big danger" data-do="reallygiveup">Abandon it</button><button class="big alt" data-do="close">Keep going</button>`); }, reallygiveup() { S.event = S.outcome = null; G.die(S, 'Walked away', 'One morning you got on a bus. Nobody here ever heard how it turned out.'); hide(); sync(); },
  titlemenu() { show('tm', `${top('Best Laid Plans')}<div class="list"><button class="opt" data-do="pasts">Past lives</button><button class="opt" data-do="backup">Back up or restore</button><button class="opt" data-do="howto">How this works</button></div>`); },
  async copy() { const t = Store.exportText(S || Store.loadLife()); try { await navigator.clipboard.writeText(t); showBackup('Copied. Paste it into Notes or a message to yourself.'); } catch { showBackup('This browser blocked copying. Select and copy the text below instead.'); $('paste').value = t; $('paste').select(); } },
  async share() { const f = new File([Store.exportText(S || Store.loadLife())], 'best-laid-plans-backup.json', { type: 'application/json' }); try { if (!navigator.canShare({ files: [f] })) throw 0; await navigator.share({ files: [f] }); } catch (e) { if (e?.name !== 'AbortError') showBackup('Files can\'t be shared from here. Use Copy backup.'); } },
  restore() { const e = Store.importText($('paste').value.trim()); if (e) return showBackup(e); S = null; showTitle(); say('Backup restored.', 'good'); },
  continue() { const s = Store.loadLife(); s ? enter(s) : showTitle(); }, new() { if (Store.loadLife() && !DO.sure) { return show('sure', `${top('Replace the life you have?', 'Starting over erases your current life. It won\'t appear in past lives.')}<button class="big danger" data-do="surenew">Erase it and start over</button><button class="big alt" data-do="close">Cancel</button>`); } mk = roll(); showCreate(); }, surenew() { mk = roll(); open = null; showCreate(); }, cancelnew() { hide(); showTitle(); },
  mkbody(d) { mk.body = d.k; showCreate(); }, look(d) { mk.look[d.k] = d.v; showCreate(); }, into(d) { mk.into = INTO[d.k][1]; showCreate(); }, trait(d) { mk.traits = mk.traits.includes(d.k) ? mk.traits.filter(t => t !== d.k) : [...mk.traits, d.k]; showCreate(); },
  born() { const name = mk.name.trim() || ['Sam', 'Alex', 'Charlie', 'Frankie', 'Billie'][Math.floor(Math.random() * 5)]; const s = G.newGame({ ...mk, name, seed: Math.floor(Math.random() * 2 ** 31) }); Store.saveLife(s); enter(s); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) { sound('tap'); DO[b.dataset.do]?.(b.dataset); return; } if (e.target === scrim && scrim.dataset.close) DO.close(); });
document.addEventListener('input', e => { if (e.target.id === 'mkname') mk.name = e.target.value; });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && open && scrim.dataset.close) DO.close(); });
cv.addEventListener('click', e => { if (title || !S || S.phase !== 'day' || open) return; const r = cv.getBoundingClientRect(), h = R.hit(e.clientX - r.left, e.clientY - r.top, S); if (!h) return; sound('tap'); h.person ? showPerson(h.person) : showObj(h.obj); });

// ---------- the clock ----------
function layout() { const r = $('stage').getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1), w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } }
new ResizeObserver(layout).observe($('stage'));
const PER_SEC = 7; let last = 0, acc = 0, lastPaint = 0, lastSave = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; const W = title ? demo : S; if (!W) return;
  const running = title || (!open && S.phase === 'day' && !document.hidden); const out = !title && G.me(S).where === 'out'; const rate = title ? 1 : speed * (out ? 3.5 : 1);
  if (running && rate) { acc += dt * PER_SEC * rate; while (acc >= 1) { acc--; if (title) { if (demo.minute > 1150) { demo.minute = 480; demo.troubleAt = []; } demo.event = demo.outcome = null; demo.pending = []; const q = G.me(demo); q.stress = 20; for (const k of NEEDS) q.needs[k] = Math.max(q.needs[k], 45); G.step(demo); } else { G.step(S); if (S.event || S.phase !== 'day' || S.dead) { acc = 0; break; } } } }
  if (W.pops?.length) { R.addPops(W.pops); W.pops = []; }
  const cw = cv.clientWidth, ch = cv.clientHeight; if (cw && ch) R.draw(ctx, cw, ch, W, dt, now / 1000, Math.max(1, rate), p => G.age(W, p));
  if (!title && now - lastPaint > 160) { lastPaint = now; paint(); sync(); } if (!title && now - lastSave > 8000 && S.phase === 'day') { lastSave = now; save(); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); }); addEventListener('pagehide', save);
showTitle(); requestAnimationFrame(frame);
if ('serviceWorker' in navigator && window.top === window && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
window.__blp = { get S() { return S; }, G }; // handy for debugging in the console
