// Static game content. No state, no DOM.

export const NEEDS = ['hunger', 'energy', 'fun', 'social'];
export const SKILLS = ['smarts', 'charm', 'fitness', 'handiness'];
export const LABEL = {
  hunger: 'Food', energy: 'Energy', fun: 'Fun', social: 'Social', health: 'Health', stress: 'Stress',
  smarts: 'Smarts', charm: 'Charm', fitness: 'Fitness', handiness: 'Handiness',
};

// hates / loves refer to morning focus ids.
export const TRAITS = {
  hothead:   { name: 'Hothead',   blurb: 'Says it out loud. Then says it louder.', loves: [], hates: [], opposite: null },
  jealous:   { name: 'Jealous',   blurb: 'Reads your face, then reads your texts.', loves: ['person'], hates: [], opposite: null },
  ambitious: { name: 'Ambitious', blurb: 'Rest feels like losing.', loves: ['work', 'class', 'practice'], hates: ['rest'], opposite: 'lazy' },
  lazy:      { name: 'Lazy',      blurb: 'Will do it tomorrow. Will not do it tomorrow.', loves: ['rest'], hates: ['work', 'class', 'hustle', 'practice'], opposite: 'ambitious' },
  romantic:  { name: 'Romantic',  blurb: 'Falls hard, often, and at bad times.', loves: ['person'], hates: ['hustle'], opposite: null },
  reckless:  { name: 'Reckless',  blurb: 'Hears "bad idea" as "idea".', loves: ['out'], hates: ['class'], opposite: 'anxious' },
  loyal:     { name: 'Loyal',     blurb: 'Would help you move. Would hide a body.', loves: ['person'], hates: [], opposite: null },
  anxious:   { name: 'Anxious',   blurb: 'Has already imagined how this goes wrong.', loves: ['rest'], hates: ['out', 'hunt'], opposite: 'reckless' },
};

// Minutes since midnight. pay is per shift.
export const JOBS = {
  dish:      { name: 'Dishwasher',        at: 'The Greasy Spoon',  start: 900,  end: 1320, pay: 74,  req: {}, uses: 'handiness' },
  barista:   { name: 'Barista',           at: 'Grounds for Divorce', start: 480, end: 840, pay: 78,  req: { charm: 8 }, uses: 'charm' },
  warehouse: { name: 'Warehouse picker',  at: 'ShipFast',          start: 480,  end: 960,  pay: 92,  req: { fitness: 14 }, uses: 'fitness' },
  call:      { name: 'Call center agent', at: 'YourCallMatters',   start: 540,  end: 1020, pay: 90,  req: { charm: 16 }, uses: 'charm' },
  bartender: { name: 'Bartender',         at: 'The Wet Sock',      start: 1020, end: 1410, pay: 112, req: { charm: 30 }, uses: 'charm' },
  sparky:    { name: 'Apprentice electrician', at: 'Shock & Sons', start: 480,  end: 960,  pay: 124, req: { handiness: 32 }, uses: 'handiness' },
  office:    { name: 'Office assistant',  at: 'Brandt & Brandt',   start: 540,  end: 1020, pay: 128, req: { smarts: 28 }, edu: 1, uses: 'smarts' },
  trainer:   { name: 'Personal trainer',  at: 'Pain Station',      start: 600,  end: 1020, pay: 138, req: { fitness: 48, charm: 20 }, uses: 'fitness' },
  sales:     { name: 'Car salesperson',   at: 'Honest Ed\'s',      start: 600,  end: 1080, pay: 146, req: { charm: 48 }, uses: 'charm' },
  nurse:     { name: 'Nurse',             at: 'St. Jude\'s',       start: 480,  end: 1080, pay: 188, req: { smarts: 48 }, edu: 2, uses: 'smarts' },
  dev:       { name: 'Junior developer',  at: 'Synergex',          start: 540,  end: 1020, pay: 200, req: { smarts: 60 }, edu: 2, uses: 'smarts' },
  contractor:{ name: 'Contractor',        at: 'Your own van',      start: 480,  end: 1020, pay: 205, req: { handiness: 62 }, uses: 'handiness' },
  own:       { name: 'Owner',             at: 'your own place',    start: 540,  end: 1020, pay: 150, req: {}, uses: 'charm', own: true }, // not hired for: see career.js
};
export const EDU = ['High school', 'Certificate', 'Degree'];
export const EDU_CREDITS = [5, 13]; // total classes needed for each level above high school

// Effects are totals across the whole action. cost is paid at the start.
// tag "effort" = things a lazy or burnt-out person may refuse.
export const ACTIONS = {
  snack:   { name: 'Grab a snack', obj: 'fridge', mins: 15, cost: 5, fx: { hunger: 30 }, icon: '🥨' },
  cook:    { name: 'Cook a real meal', obj: 'stove', mins: 45, cost: 9, fx: { hunger: 66, fun: 4, health: 1 }, xp: { handiness: 0.5 }, icon: '🍳' },
  takeout: { name: 'Order something greasy', obj: 'sofa', mins: 20, cost: 13, fx: { hunger: 60, fun: 13, stress: -8 }, icon: '🍔', pose: 'sit' },
  smoke:   { name: 'Smoke a cigarette', obj: 'door', mins: 10, cost: 2, away: true, fx: {}, icon: '🚬' },
  smokeBar:{ name: 'Smoke outside with the others', obj: 'booth', mins: 10, cost: 2, fx: { social: 8 }, icon: '🚬', out: true },
  patches: { name: 'Get nicotine patches ($25)', obj: 'door', mins: 20, cost: 25, away: true, until: 1320, fx: {}, icon: '🩹' },
  coffee:  { name: 'Coffee', obj: 'counter', mins: 10, cost: 2, fx: { energy: 13, stress: 3 }, icon: '☕' },
  drink:   { name: 'Pour a drink', obj: 'counter', mins: 35, cost: 7, fx: { fun: 20, stress: -16, energy: -6, habit: 6 }, icon: '🍺', vice: true },
  shower:  { name: 'Long shower', obj: 'shower', mins: 25, fx: { stress: -8, energy: 3 }, icon: '🚿' },
  mirror:  { name: 'Practice being charming', obj: 'mirror', mins: 60, fx: { energy: -5, fun: -3 }, xp: { charm: 2 }, icon: '🪞', tag: 'effort' },
  nap:     { name: 'Nap', obj: 'bed', mins: 90, fx: { energy: 27, stress: -3 }, icon: '💤', pose: 'lie' },
  sleep:   { name: 'Go to bed', obj: 'bed', mins: 5, fx: {}, icon: '🌙', pose: 'lie' },
  scroll:  { name: 'Scroll your phone', obj: 'bed', mins: 45, fx: { fun: 11, social: 7, stress: 2 }, icon: '📱', pose: 'lie' },
  tv:      { name: 'Watch TV', obj: 'sofa', mins: 60, fx: { fun: 28, stress: -7 }, icon: '📺', pose: 'sit' },
  gamble:  { name: 'Bet $20 on your phone', obj: 'sofa', mins: 15, cost: 20, fx: { fun: 14 }, icon: '🎲', pose: 'sit', vice: true },
  study:   { name: 'Study online', obj: 'desk', mins: 75, fx: { energy: -8, fun: -7 }, xp: { smarts: 2.2 }, icon: '📚', pose: 'sit', tag: 'effort' },
  gig:     { name: 'Online gig work', obj: 'desk', mins: 120, fx: { energy: -10, fun: -9, stress: 6 }, icon: '💻', pose: 'sit', tag: 'effort' },
  apply:   { name: 'Apply for a job', obj: 'desk', mins: 60, fx: { energy: -4, stress: 4 }, icon: '📄', pose: 'sit' },
  workout: { name: 'Lift weights', obj: 'weights', mins: 55, fx: { energy: -13, stress: -9, hunger: -7, health: 2 }, xp: { fitness: 2.2 }, icon: '🏋️', pose: 'lift', tag: 'effort' },
  tinker:  { name: 'Take something apart', obj: 'toolbox', mins: 65, fx: { energy: -7, fun: 2 }, xp: { handiness: 2.2 }, icon: '🔧', tag: 'effort' },
  fix:     { name: 'Fix what\'s broken', obj: 'toolbox', mins: 80, fx: { energy: -10, stress: 4 }, xp: { handiness: 2.5 }, icon: '🔧', tag: 'effort' },
  walk:    { name: 'Go for a walk', obj: 'door', mins: 60, away: true, fx: { stress: -10, fun: 6, energy: -4, health: 1 }, xp: { fitness: 0.5 }, icon: '🚶' },
  goGym:   { name: 'Go to Pain Station (gym)', obj: 'door', mins: 20, away: true, cost: 8, from: 340, until: 1260, fx: {}, icon: '🏋️', venue: 'gym' },
  goSchool:{ name: 'Go to the night school', obj: 'door', mins: 20, away: true, from: 460, until: 1200, fx: {}, icon: '🎓', venue: 'school' },
  bar:     { name: 'Go to The Wet Sock (bar)', obj: 'door', mins: 20, away: true, cost: 5, from: 1000, until: 1430, fx: {}, icon: '🍻', venue: 'bar' },
  leave:   { name: 'Head home', obj: 'door', mins: 15, away: true, fx: {}, icon: '🏠', out: true },
  run:     { name: 'Run on the treadmill', obj: 'treadmill', mins: 45, fx: { energy: -13, stress: -10, hunger: -7, health: 2 }, xp: { fitness: 2.6 }, icon: '🏃', pose: 'walk', tag: 'effort', out: true },
  lift:    { name: 'Lift something enormous', obj: 'rack', mins: 50, fx: { energy: -14, stress: -8, hunger: -7, health: 2 }, xp: { fitness: 3.2 }, icon: '🏋️', pose: 'lift', tag: 'effort', out: true },
  punch:   { name: 'Hit the heavy bag', obj: 'bag', mins: 35, fx: { energy: -11, stress: -18, fun: 6 }, xp: { fitness: 1.8 }, icon: '🥊', out: true },
  juice:   { name: 'Green juice', obj: 'juice', mins: 15, cost: 6, fx: { hunger: 20, health: 1, energy: 3 }, icon: '🥤', out: true },
  lecture: { name: 'Take a class ($40)', obj: 'board', mins: 120, cost: 40, until: 1160, fx: { energy: -11, fun: -4, stress: 4, social: 8 }, xp: { smarts: 4 }, icon: '🎓', tag: 'effort', out: true },
  workshop:{ name: 'Use the workshop', obj: 'bench', mins: 70, fx: { energy: -8, fun: 3 }, xp: { handiness: 3.1 }, icon: '🔨', tag: 'effort', out: true },
  library: { name: 'Study in the library', obj: 'books', mins: 70, fx: { energy: -6, fun: -5, stress: -2 }, xp: { smarts: 3 }, icon: '📚', tag: 'effort', out: true },
  cafe:    { name: 'Vending machine dinner', obj: 'vending', mins: 15, cost: 4, fx: { hunger: 18, energy: 5 }, icon: '🥪', out: true },
  debate:  { name: 'Join the debate club', obj: 'podium', mins: 60, fx: { energy: -6, social: 14, fun: 4 }, xp: { charm: 3 }, icon: '🎤', out: true },
  round:   { name: 'Order a drink', obj: 'taps', mins: 30, cost: 7, fx: { fun: 16, stress: -13, habit: 5, energy: -4 }, icon: '🍺', vice: true, out: true },
  fries:   { name: 'Basket of fries', obj: 'taps', mins: 20, cost: 8, fx: { hunger: 38, fun: 4 }, icon: '🍟', out: true },
  pool:    { name: 'Play pool', obj: 'pool', mins: 40, cost: 3, fx: { fun: 26, stress: -5 }, xp: { handiness: 0.6 }, icon: '🎱', out: true },
  dance:   { name: 'Dance', obj: 'floor', mins: 30, fx: { fun: 24, stress: -10, energy: -9 }, xp: { fitness: 0.5, charm: 0.6 }, icon: '🪩', pose: 'dance', out: true },
  booth:   { name: 'Sit in a booth', obj: 'booth', mins: 40, fx: { stress: -7, energy: 4, fun: 4 }, icon: '😌', pose: 'sit', out: true },
  clinic:  { name: 'Visit the clinic ($90)', obj: 'door', mins: 90, away: true, cost: 90, until: 1080, fx: { health: 24, stress: 2 }, icon: '🏥' },
  group:   { name: 'Go to a support group', obj: 'door', mins: 90, away: true, fx: { habit: -13, stress: -6, social: 10 }, icon: '🪑' },
  // scheduled blocks
  work:    { name: 'At work', obj: 'door', away: true, mins: 420, fx: {}, icon: '💼', block: true },
  class:   { name: 'Night class', obj: 'door', away: true, mins: 150, cost: 40, fx: { energy: -14, fun: -8, stress: 5, social: 6 }, xp: { smarts: 4 }, icon: '🎓', block: true },
  date:    { name: 'Out together', obj: 'door', away: true, mins: 150, fx: { fun: 26, social: 40, stress: -10, energy: -8 }, icon: '💞', block: true },
  rest:    { name: 'Doing absolutely nothing', obj: 'sofa', mins: 150, fx: { stress: -22, energy: 10, fun: 16 }, icon: '😌', pose: 'sit', block: true },
  hustle:  { name: 'Hustling', obj: 'desk', mins: 180, fx: { energy: -16, fun: -14, stress: 9 }, icon: '💻', pose: 'sit', block: true },
  school:  { name: 'At school', obj: 'door', away: true, mins: 390, fx: {}, icon: '🎒', block: true },
  toys:    { name: 'Playing', obj: 'sofa', mins: 45, fx: { fun: 30 }, icon: '🧸' },
  adopt:   { name: 'Visit the adoption agency ($300)', obj: 'door', mins: 120, away: true, cost: 300, until: 960, fx: { stress: 5, energy: -6 }, icon: '📋' },
  listen:  { name: 'Talking', mins: 20, fx: {}, icon: '💬' },
};

export const SOCIALS = {
  introduce: { name: 'Introduce yourself', mins: 15, icon: '👋' },
  chat:    { name: 'Chat', mins: 25, icon: '💬', kid: [3, 17], any: true },
  joke:    { name: 'Joke around', mins: 20, icon: '😂', kid: [3, 17], any: true },
  deep:    { name: 'Talk about real things', mins: 45, icon: '🫂', min: 20, kid: [10, 17], any: true },
  gossip:  { name: 'Gossip', mins: 20, icon: '🤫' },
  flirt:   { name: 'Flirt', mins: 20, icon: '😏', romance: true },
  askout:  { name: 'Ask to make it official', mins: 20, icon: '💘', romance: true },
  apology: { name: 'Apologize', mins: 20, icon: '🙏', kid: [5, 17], any: true },
  borrow:  { name: 'Ask to borrow $60', mins: 15, icon: '💸' },
  argue:   { name: 'Have it out', mins: 20, icon: '🤬' },
  insult:  { name: 'Say something cruel', mins: 10, icon: '🖕' },
  setup:   { name: 'Introduce them to someone', mins: 15, icon: '🤝' },
  propose: { name: 'Propose ($120 ring)', mins: 25, icon: '💍', romance: true },
  trybaby: { name: 'Try for a baby', mins: 30, icon: '💞', romance: true },
  hold:    { name: 'Hold the baby', mins: 30, icon: '🍼', kid: [0, 2] },
  play:    { name: 'Play together', mins: 40, icon: '🧸', kid: [3, 17] },
  teach:   { name: 'Help with homework', mins: 45, icon: '✏️', kid: [5, 17] },
  scold:   { name: 'Tell them off', mins: 10, icon: '☝️', kid: [4, 17] },
  breakup: { name: 'Break up', mins: 30, icon: '💔' },
};

export const FOCUS = {
  work:     { name: 'Impress at work', sub: 'Better standing, more stress', icon: '💼' },
  hustle:   { name: 'Hustle for cash', sub: 'Three grim hours online', icon: '💻' },
  practice: { name: 'Build a skill', sub: 'Pick what to get better at', icon: '📈', pick: 'skill' },
  class:    { name: 'Night class', sub: '$40, a full class. Studying counts a little too', icon: '🎓' },
  person:   { name: 'Spend time with someone', sub: 'About $30. Relationships fade without it', icon: '💞', pick: 'person' },
  hunt:     { name: 'Look for a job', sub: 'Pick one and try your luck', icon: '📄', pick: 'job' },
  out:      { name: 'Go out', sub: 'Gym, school or bar. How you meet people', icon: '🍻', pick: 'place' },
  rest:     { name: 'Rest', sub: 'Big stress relief, nothing gained', icon: '😌' },
};

export const NAMES = {
  she: ['Maya', 'Priya', 'Lena', 'Rosa', 'Ingrid', 'Noor', 'Tess', 'Dolores', 'Mina', 'Greta', 'Yuki', 'Bianca'],
  he:  ['Theo', 'Marcus', 'Dev', 'Oskar', 'Luis', 'Kenji', 'Wade', 'Tomas', 'Felix', 'Amir', 'Gus', 'Leon'],
  they:['Jude', 'Ash', 'Remy', 'Sasha', 'Quinn', 'Wren', 'Indigo', 'Robin'],
};
export const LAST = ['Vance', 'Okafor', 'Lindqvist', 'Moreno', 'Pike', 'Tran', 'Kowalski', 'Bell', 'Haddad', 'Fitch', 'Sato', 'Crane', 'Dunmore', 'Ruiz'];
export const PRONOUNS = {
  she:  { s: 'she', o: 'her', p: 'her' },
  he:   { s: 'he', o: 'him', p: 'his' },
  they: { s: 'they', o: 'them', p: 'their' },
};

export const LOOKS = {
  skin: ['#f6d3b8', '#e8b48c', '#c98a5e', '#9a6240', '#6b412b'],
  hair: ['#2a1d1a', '#6b3a22', '#c9782f', '#e8c766', '#b8b4bd', '#d8437a', '#3d6fd1'],
  style: ['short', 'bob', 'long', 'curly', 'bun', 'buzz'],
  shirt: ['#e5482f', '#2f6fd6', '#2b9b72', '#8a4fc7', '#f0f0f5', '#26283d', '#ee9a1f'],
};

// World coordinates. Three floors, 390 wide.
export const HOMES = {
  apartment: {
    name: 'The Skinny Apartment', rent: 230, deposit: 300, blurb: 'Three floors, badly converted. Comes with a roommate.', stairs: 360, roommate: true, crib: [262, 200], toys: { f: 0, x: 302 }, tv: { f: 1, x: 40 },
    objs: {
      bed: { f: 0, x: 62, w: 92, h: 56, name: 'Your bed' }, bed2: { f: 0, x: 270, w: 92, h: 56, name: 'Roommate\'s bed' },
      sofa: { f: 1, x: 118, w: 84, h: 56, name: 'Sofa' }, weights: { f: 1, x: 202, w: 50, h: 60, name: 'Weights' }, desk: { f: 1, x: 278, w: 74, h: 78, name: 'Desk' },
      fridge: { f: 2, x: 30, w: 42, h: 98, name: 'Fridge' }, stove: { f: 2, x: 76, w: 44, h: 70, name: 'Stove' }, counter: { f: 2, x: 124, w: 46, h: 84, name: 'Counter' },
      toolbox: { f: 2, x: 168, w: 34, h: 50, name: 'Toolbox' }, mirror: { f: 2, x: 210, w: 30, h: 90, name: 'Mirror' }, shower: { f: 2, x: 252, w: 44, h: 110, name: 'Shower' },
      door: { f: 2, x: 306, w: 42, h: 110, name: 'Front door' },
    },
  },
  motel: {
    name: 'Room 9, Sleep Eazy Motel', rent: 150, deposit: 0, stairs: null, roommate: false,
    objs: {
      bed: { f: 1, x: 56, w: 88, h: 56, name: 'Lumpy bed' }, sofa: { f: 1, x: 124, w: 40, h: 56, name: 'Chair' }, weights: { f: 1, x: 160, w: 34, h: 50, name: 'Weights' },
      desk: { f: 1, x: 200, w: 46, h: 74, name: 'Tiny desk' }, fridge: { f: 1, x: 237, w: 26, h: 56, name: 'Mini fridge' }, stove: { f: 1, x: 264, w: 26, h: 60, name: 'Hot plate' },
      counter: { f: 1, x: 264, w: 26, h: 90, name: 'Shelf', yo: -62 }, toolbox: { f: 1, x: 200, w: 30, h: 30, name: 'Toolbox', hide: true }, mirror: { f: 1, x: 291, w: 24, h: 90, name: 'Mirror' },
      shower: { f: 1, x: 322, w: 36, h: 110, name: 'Shower' }, door: { f: 1, x: 364, w: 36, h: 110, name: 'Door' },
    },
  },
};
Object.assign(HOMES, {
  house: {
    name: 'The Small House', rent: 380, deposit: 900, blurb: 'An attic for the kids, a real bathroom, and a door that locks. No roommate to split it with.', stairs: 360, crib: [150, 150], toys: { f: 0, x: 176 }, tv: { f: 2, x: 34 },
    objs: {
      bed2: { f: 0, x: 72, w: 92, h: 56, name: 'Kids\' bed' }, desk: { f: 0, x: 290, w: 74, h: 78, name: 'Desk' }, weights: { f: 0, x: 226, w: 44, h: 60, name: 'Weights' },
      bed: { f: 1, x: 72, w: 92, h: 56, name: 'Your bed' }, mirror: { f: 1, x: 214, w: 30, h: 90, name: 'Mirror' }, shower: { f: 1, x: 256, w: 44, h: 110, name: 'Shower' }, toolbox: { f: 1, x: 308, w: 34, h: 50, name: 'Toolbox' },
      sofa: { f: 2, x: 106, w: 84, h: 56, name: 'Sofa' }, fridge: { f: 2, x: 178, w: 42, h: 98, name: 'Fridge' }, stove: { f: 2, x: 220, w: 40, h: 70, name: 'Stove' }, counter: { f: 2, x: 264, w: 44, h: 84, name: 'Counter' }, door: { f: 2, x: 310, w: 40, h: 110, name: 'Front door' },
    },
  },
  loft: {
    name: 'The Nice Place', rent: 640, deposit: 2400, blurb: 'Glass, light, and a doorman who knows your name. It melts stress and eats money.', stairs: 360, crib: [290, 205], toys: { f: 0, x: 304 }, tv: { f: 1, x: 44 },
    objs: {
      bed: { f: 0, x: 66, w: 92, h: 56, name: 'Enormous bed' }, bed2: { f: 0, x: 276, w: 92, h: 56, name: 'Kids\' bed' }, weights: { f: 0, x: 150, w: 44, h: 60, name: 'Weights' },
      sofa: { f: 1, x: 142, w: 84, h: 56, name: 'Italian sofa' }, desk: { f: 1, x: 284, w: 74, h: 78, name: 'Desk with a view' },
      fridge: { f: 2, x: 32, w: 42, h: 98, name: 'Fridge' }, stove: { f: 2, x: 78, w: 44, h: 70, name: 'Stove' }, counter: { f: 2, x: 126, w: 46, h: 84, name: 'Bar cart' }, toolbox: { f: 2, x: 168, w: 34, h: 50, name: 'Toolbox' }, mirror: { f: 2, x: 212, w: 30, h: 90, name: 'Mirror' }, shower: { f: 2, x: 254, w: 44, h: 110, name: 'Rain shower' }, door: { f: 2, x: 308, w: 40, h: 110, name: 'Front door' },
    },
  },
});
// Places to go. Two floors each, same coordinates as a home.
export const VENUES = {
  gym: { name: 'Pain Station', the: 'the gym', go: 'goGym', open: 360, close: 1320, role: 'From the gym', skill: 'fitness', blurb: '$8. Fitness, rage and mirrors', stairs: 360, acts: ['run', 'lift', 'punch', 'juice'],
    objs: { treadmill: { f: 1, x: 62, w: 70, h: 80, name: 'Treadmill' }, rack: { f: 1, x: 172, w: 80, h: 90, name: 'Weights' }, bag: { f: 1, x: 282, w: 50, h: 110, name: 'Heavy bag' }, juice: { f: 2, x: 84, w: 90, h: 90, name: 'Juice bar' }, door: { f: 2, x: 306, w: 42, h: 110, name: 'Door' } } },
  school: { name: 'The night school', the: 'night school', go: 'goSchool', open: 480, close: 1260, role: 'From night school', skill: 'smarts', blurb: 'Free. Classes, books and a workshop', stairs: 360, acts: ['lecture', 'library', 'workshop', 'debate', 'cafe'],
    objs: { board: { f: 1, x: 88, w: 120, h: 100, name: 'Classroom' }, bench: { f: 1, x: 260, w: 90, h: 80, name: 'Workshop' }, books: { f: 2, x: 56, w: 80, h: 110, name: 'Library' }, podium: { f: 2, x: 156, w: 50, h: 80, name: 'Debate club' }, vending: { f: 2, x: 232, w: 44, h: 100, name: 'Vending machine' }, door: { f: 2, x: 306, w: 42, h: 110, name: 'Door' } } },
  bar: { name: 'The Wet Sock', the: 'The Wet Sock', go: 'bar', open: 1020, close: 1490, role: 'From The Wet Sock', skill: 'charm', blurb: '$5. New people, old habits', stairs: 360, acts: ['round', 'fries', 'pool', 'dance', 'booth', 'smokeBar'],
    objs: { pool: { f: 1, x: 88, w: 110, h: 60, name: 'Pool table' }, floor: { f: 1, x: 252, w: 110, h: 80, name: 'Dance floor' }, taps: { f: 2, x: 92, w: 130, h: 90, name: 'The bar' }, booth: { f: 2, x: 224, w: 70, h: 70, name: 'Booth' }, door: { f: 2, x: 306, w: 42, h: 110, name: 'Door' } } },
};
export const VENUE_ACTS = { treadmill: ['run'], rack: ['lift'], bag: ['punch'], juice: ['juice'], board: ['lecture'], bench: ['workshop'], books: ['library'], podium: ['debate'], vending: ['cafe'], pool: ['pool'], floor: ['dance'], taps: ['round', 'fries'], booth: ['booth', 'smokeBar'], door: ['leave'] };
export const GOALS = {
  rich:   { name: 'Get rich', want: 'get rich', sub: '$3,000 to your name, after debts', fits: 'reckless' },
  top:    { name: 'Reach the top', want: 'reach the top', sub: 'Get promoted twice', fits: 'ambitious' },
  master: { name: 'Be brilliant', want: 'be brilliant at something', sub: 'Get two skills to 90', fits: 'anxious' },
  loved:  { name: 'Be loved', want: 'be loved', sub: 'Six people who really like you, at once', fits: 'loyal' },
  love:   { name: 'One great love', want: 'have one great love', sub: '20 good years married to one person', fits: 'romantic' },
  family: { name: 'Raise someone well', want: 'raise someone well', sub: 'A child who grows up and still likes you', fits: 'loyal' },
};
export const OBJ_ACTS = {
  bed: ['sleep', 'nap', 'scroll'], sofa: ['tv', 'scroll', 'takeout', 'gamble'], desk: ['study', 'gig', 'apply'], weights: ['workout'],
  fridge: ['snack', 'takeout'], stove: ['cook'], counter: ['coffee', 'drink'], toolbox: ['fix', 'tinker'], mirror: ['mirror'], shower: ['shower'],
  door: ['goGym', 'goSchool', 'bar', 'walk', 'smoke', 'patches', 'clinic', 'group', 'adopt'],
};
