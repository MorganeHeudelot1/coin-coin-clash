/* Test de charge : N joueurs réels (WebSocket) sur un serveur local. node tests/charge.mjs [joueurs] [secondes] [url] */
import COMBAT from '../combat.js';
const N = +process.argv[2] || 20, S = +process.argv[3] || 40, U = process.argv[4] || 'http://localhost:8099', J = [];
for (let i = 0; i < N; i++) { const o = { i, n: 0, t: [], sim: null, erreurs: [], fin: 0, coupe: 0 }; J.push(o);
  await new Promise(ok => { const w = o.w = new WebSocket(U.replace('http', 'ws') + '/ws', { headers: { Origin: U } }); w.onopen = () => w.send(JSON.stringify({ t: 'creer', pseudo: 'Charge' + i, mdp: 'essai-' + Math.random() })); w.onclose = () => { o.coupe++; ok(); };
    w.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'refus') { o.erreurs.push(m.msg); ok(); } if (m.t === 'compte') ok(); if (m.t === 'match') { o.moi = m.moi; o.sim = COMBAT.creer({ joueurs: m.joueurs, arene: m.arene, compte: 241 }); o.ia = COMBAT.creerIA(3, i + 5); } if (m.t === 'fin') o.fin++; if (m.t === 's' && o.sim) { COMBAT.charger(o.sim, m.e); o.n++; o.t.push(performance.now()); if (o.n % 1 === 0) w.send(JSON.stringify({ t: 'e', n: o.sim.n + 2, k: [o.ia(o.sim, o.moi), o.sim.f[o.moi].avant | 0].slice(0, 1) })); } }; }); }
const c0 = performance.now(); J.forEach((o, i) => o.w.readyState === 1 && o.w.send(JSON.stringify({ t: 'chercher', format: i < N - 8 ? '1v1' : '2v2', canard: ['pixel', 'kubik', 'turbo'][i % 3], couleur: i % 3 })));
await new Promise(r => setTimeout(r, S * 1000));
const e = J.flatMap(o => o.t.slice(1).map((x, k) => x - o.t[k])).sort((a, b) => a - b), q = p => e[Math.floor(e.length * p)]?.toFixed(0);
console.log(JSON.stringify({ joueurs: N, enCombat: J.filter(o => o.sim).length, toursParSeconde: +(J.filter(o => o.sim && !o.fin).reduce((a, o) => a + o.sim.n, 0) / Math.max(1, J.filter(o => o.sim && !o.fin).length) / S).toFixed(1), photosParSeconde: +(J.reduce((a, o) => a + (o.fin ? 0 : o.n), 0) / Math.max(1, J.filter(o => !o.fin).length) / S).toFixed(1), ecartMs: { median: q(.5), p99: q(.99), max: q(.9999) }, erreurs: [...new Set(J.flatMap(o => o.erreurs))], coupures: J.reduce((a, o) => a + o.coupe, 0), finis: J.filter(o => o.fin).length }));
process.exit(0);
