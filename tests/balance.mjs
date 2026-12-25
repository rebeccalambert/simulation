import { play } from './bot.mjs'; import { EVENTS } from '../js/events.js'; import * as G from '../js/sim.js';
// usage: node tests/balance.mjs [lives] [sensible|random] [first seed]
const N = +process.argv[2] || 60, FROM = +process.argv[4] || 1;
for (const style of process.argv[3] ? [process.argv[3]] : ['sensible', 'random']) {
  const causes = {}, ev = {}, days = [], net20 = [], net60 = []; let ends = { motel: 0 }, per = 0, d = 0, skills = 0, stress = 0, partners = 0; const all = { st: [], he: [], en: [], hu: [] };
  for (let i = FROM; i < FROM + N; i++) { const { S, stats } = play(i, style); causes[S.dead?.cause || 'survived'] = (causes[S.dead?.cause || 'survived'] || 0) + 1; days.push(S.day); for (const [k, v] of Object.entries(stats.events)) ev[k] = (ev[k] || 0) + v; for (const k in all) all[k].push(...(stats[k] || [])); per += stats.n; d += S.day; if (S.story.some(s => /Evicted/.test(s.t))) ends.motel++; if (S.story.some(s => /Got together/.test(s.t))) partners++; stats.money[20] != null && net20.push(stats.money[20]); stats.money[60] != null && net60.push(stats.money[60]); skills += Math.max(...Object.values(G.me(S).skills)); }
  const med = a => a.sort((x, y) => x - y)[Math.floor(a.length / 2)]; const q = (a, f) => a.sort((x, y) => x - y)[Math.floor(a.length * f)];
  console.log(`\n== ${style}: median life ${med(days)} days (p10 ${q(days, .1)}, p25 ${q(days, .25)}, p75 ${q(days, .75)}) | events/day ${(per / d).toFixed(2)} | evicted ${ends.motel}/${N} | had partner ${partners}/${N}`);
  console.log('net worth day 20 p10/50/90', q(net20, .1), med(net20), q(net20, .9), '| day 60', q(net60, .1), med(net60), q(net60, .9), '| best skill', (skills / N).toFixed(0)); console.log(causes); console.log('nightly mean', Object.entries(all).map(([k, a]) => k + ' ' + (a.reduce((x, y) => x + y, 0) / a.length).toFixed(0)).join(', '));
  console.log(Object.entries(ev).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${v}`).join(' ')); console.log('never:', Object.keys(EVENTS).filter(k => !ev[k]).join(' ') || 'none');
}
