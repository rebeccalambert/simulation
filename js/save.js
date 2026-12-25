// Everything lives in this phone's localStorage. Keys are prefixed because every project on a github.io account shares one storage area.
import { SAVE_VERSION, upgrade } from './sim.js';
const K = { life: 'blp:life', past: 'blp:past', set: 'blp:settings' };
let ok = true; const mem = {};
const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return mem[k] ?? null; } };
const put = (k, v) => { mem[k] = v; try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); ok = true; } catch { ok = false; } return ok; };
const valid = s => s && s.v === SAVE_VERSION && s.people && s.people[s.playerId] && typeof s.day === 'number' && Array.isArray(s.log);
export const working = () => ok;
export const loadLife = () => { const s = get(K.life); return valid(s) ? upgrade(s) : null; };
export const saveLife = S => put(K.life, S && { ...S, pops: [] });
export const past = () => { const p = get(K.past); return Array.isArray(p) ? p : []; };
export const addPast = e => put(K.past, [e, ...past()].slice(0, 40));
export const settings = () => ({ sound: true, ...(get(K.set) || {}) });
export const saveSettings = s => put(K.set, s);
export const exportText = S => JSON.stringify({ game: 'best-laid-plans', v: SAVE_VERSION, life: S && { ...S, pops: [] }, past: past() });
export function importText(t) { let d; try { d = JSON.parse(t); } catch { return 'That isn\'t a backup. It may have been cut off when it was copied.'; } if (d?.game !== 'best-laid-plans') return 'That file isn\'t from this game.'; if (d.life && !valid(d.life)) return 'That backup is damaged or from a different version.'; if (!put(K.life, d.life || null) || !put(K.past, Array.isArray(d.past) ? d.past : [])) return 'This phone wouldn\'t save it.'; return null; }
