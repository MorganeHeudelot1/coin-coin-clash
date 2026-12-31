/* JEU : menus, clavier, sons, décor, effets et boucle principale */
(async () => {
'use strict';
const $ = i => document.getElementById(i), { T, FICHES, ARENES } = COMBAT, { M, Geo } = RENDU;
const cv = $('scene'), R = RENDU.creer(cv), calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
const COUL = ['#00ff97', '#ff5f3a', '#ff1ef7', '#7f9bff'], rgb = h => RENDU.hex(h);
function bulle(t) { if (!t) { $('bulle').classList.remove('on'); return; } $('bulle').textContent = t; $('bulle').classList.add('on'); clearTimeout(bulle.t); bulle.t = setTimeout(() => $('bulle').classList.remove('on'), 2600); }
if (!R) { bulle('Ce navigateur ne gère pas la 3D (WebGL2). Essaie avec Chrome, Edge ou Firefox à jour.'); $('bulle').style.opacity = 1; return; }
let K;
try { K = CANARDS.construire(R, window.MODELES); } catch (e) { bulle('Les modèles 3D n’ont pas pu se charger. Recharge la page.'); console.error(e); return; }

// ---------- Décor : une table de coding club, à l'échelle des canards
const me = (f, l) => { const g = new Geo(); if (l) g.lisse = l; f(g); return R.maille(g); };
const BLEU = '#013afb', VERT = '#00ff97', ORAN = '#ff5f3a', ROSE = '#ff1ef7', DRIFT = '#d9dde6', SOMBRE = '#181818', TRIO = [VERT, ORAN, ROSE];
const D = {
  mur: me(g => g.quad([-150,-60,-46],[150,-60,-46],[150,90,-46],[-150,90,-46],[1,1,1])),
  tapis: me(g => g.quad([-130,0,60],[130,0,60],[130,0,-46],[-130,0,-46],[1,1,1])),
  sol: me(g => g.bloc(0, -.3, 0, 18, .6, 5.4, .07, DRIFT), 62),
  socle: me(g => { g.bloc(0, -.95, 0, 17.2, .7, 4.7, .06, '#23252d').bloc(0, -1.6, 0, 9, .7, 3.4, .1, '#2c2f39').bloc(0, -4.6, 0, 2.6, 5.6, 1.8, .16, '#8e949f').bloc(0, -7.35, 0, 8, .5, 5, .12, '#23252d'); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.tour(s * (1.6 + i * .8), -1.62, 1.7, [[.13,0],[.13,.02],[0,.02]], '#9aa0ab', 12); }, 62),
  led: me(g => g.boite(0, -.63, 0, 17.6, .07, 5.1, '#ffffff')),
  pixels: me(g => { [[-7.6,.3],[-7.25,.3],[-6.9,.62],[6.6,.3],[6.95,.62],[7.3,.3],[7.65,.62]].forEach(([x, a]) => g.boite(x, -.95 + (a > .5 ? .15 : -.15), 2.36, .28, .28, .02, '#ffffff')); }),
  plateau: me(g => g.bloc(0, -.11, 0, 4, .22, 2.6, .05, DRIFT), 62), lame: me(g => g.boite(0, -.27, 0, 3.8, .08, 2.42, '#ffffff')),
  bras: me(g => g.bloc(0, 0, 0, .16, 1, .16, .03, '#8e949f'), 62),
  imprimante: me(g => { const N = '#2a2d36', A = '#a3a9b4'; g.bloc(0, .8, 0, 15, 1.6, 12, .2, N).bloc(-6.6, 9, -2, 1.1, 16, 1.1, .1, A).bloc(6.6, 9, -2, 1.1, 16, 1.1, .1, A).bloc(0, 17, -2, 14.6, 1.2, 1.3, .12, N).bloc(0, 10.6, -2, 13, .8, .8, .1, A).bloc(1, 10.2, -.9, 2.6, 3, 2, .2, N).tour(1, 7.6, -.9, [[.12,0],[.5,.7],[.5,1.2],[0,1.2]], '#d9a441', 16).bloc(0, 2.2, 0, 10, .35, 9, .1, '#1c1e25').bloc(4.6, 1, 6.02, 3.4, 1, .1, .03, '#0c1a4a'); }, 62),
  bobine: me(g => { g.tour(0, 0, 0, [[0,0],[3.2,0],[3.2,.25],[1.2,.25]], '#2a2d36', 40).tour(0, 1.75, 0, [[1.2,0],[3.2,0],[3.2,.25],[0,.25]], '#2a2d36', 40); }, 40), fil: me(g => { for (let i = 0; i < 9; i++) g.tour(0, .25 + i * .167, 0, [[2.72,0],[2.82,.084],[2.72,.167]], '#ffffff', 40); }, 50),
  ecran: me(g => g.bloc(0, 0, 0, 20, 12, .8, .2, '#1b1d24').bloc(0, -7.4, -.6, 2, 4, .6, .1, '#8e949f').bloc(0, -9.3, 0, 7, .4, 4, .1, '#8e949f'), 62), dalle: me(g => g.boite(0, 0, .42, 19, 11, .02, '#ffffff')),
  cube: me(g => g.boite(0, 0, 0, 1, 1, 1, '#ffffff')), boule: me(g => g.boule(0, 0, 0, 1, '#ffffff', 1, 22), 80), disque: me(g => g.tour(0, 0, 0, [[1,0],[0,.001]], '#ffffff', 32)),
  anneau: me(g => g.anneau(.93, 1, 0, Math.PI * 2, 56, '#ffffff')), croc: me(g => g.anneau(.55, 1, -1.2, 1.2, 28, '#ffffff')),
  cadeau: me(g => { g.bloc(0, 0, 0, .84, .84, .84, .04, '#d3142c').bloc(0, 0, 0, .18, .87, .87, .02, DRIFT).bloc(0, 0, 0, .87, .87, .18, .02, DRIFT); for (const s of [-1, 1]) g.boule(.17 * s, .5, 0, .15, DRIFT, .6, 14, 1.2, .7); }, 62),
  bloc: me(g => { g.bloc(0, 0, 0, .9, .9, .9, .05, DRIFT); for (const [y, z] of [[-.2, -.2], [.2, .2], [.2, -.2]]) for (const s of [-1, 1]) g.bloc(s * .45, y, z, .03, .3, .3, .01, BLEU).bloc(z, y, s * .45, .3, .3, .03, .01, BLEU); }, 62),
  bombe: me(g => g.bloc(0, 0, 0, .84, .84, .84, .06, SOMBRE).tour(0, .4, 0, [[.16,0],[.16,.1],[.07,.12],[.07,.24],[0,.24]], '#8e949f', 16), 62), bande: me(g => g.boite(0, 0, 0, .86, .13, .86, '#ffffff')),
  luge: me(g => { g.bloc(0, .24, 0, 1.7, .08, .9, .03, '#d3142c'); for (const s of [-1, 1]) g.bloc(.05, .05, s*.36, 1.9, .06, .08, .02, '#b9bfca').bloc(1.0, .2, s*.36, .08, .34, .08, .02, '#b9bfca').bloc(-.5, .14, s*.36, .07, .18, .07, .02, '#b9bfca').bloc(.5, .14, s*.36, .07, .18, .07, .02, '#b9bfca'); }, 62),
};
// lignes de code affichées sur les deux moniteurs
const CODE = me(g => { let q = 9; const r = () => (q = q * 16807 % 2147483647) / 2147483647, C = [DRIFT, VERT, DRIFT, ORAN, DRIFT, ROSE, '#7f9bff']; for (let i = 0; i < 12; i++) { let x = -8.6 + [0, 1, 2, 2, 1, 1, 2, 3, 2, 1, 0, 0][i] * .9; const n = i === 10 ? 0 : 1 + (r() * 3.4 | 0); for (let k = 0; k < n; k++) { const l = .8 + r() * 2.6; g.boite(x + l / 2, 4.5 - i * .8, .45, l, .26, .01, C[r() * 7 | 0]); x += l + .4; } } });
const PIX = Array.from({ length: 13 }, (_, i) => ({ x: (i * 41 % 62) - 31, y: (i * 23 % 21) - 2, z: -14 - (i * 7 % 12), s: .8 + (i * 5 % 4) * .55, p: i * 1.9 }));
// salle des serveurs
Object.assign(D, {
  s_sol: me(g => g.bloc(0, -.25, 0, 12, .5, 5, .06, '#59616e'), 62), s_socle: me(g => { g.bloc(0, -.9, 0, 11.2, .8, 4.2, .08, '#1a1e26').bloc(0, -4.5, 0, 4.4, 6.4, 2.6, .12, '#14171e').bloc(0, -7.35, 0, 7, .5, 4.4, .1, '#1a1e26'); for (let i = 0; i < 7; i++) g.bloc(0, -2.1 - i * .74, 1.32, 3.9, .5, .1, .03, '#262b36'); }, 62),
  s_led: me(g => g.boite(0, -.53, 0, 11.7, .07, 4.7, '#ffffff')), s_plat: me(g => g.bloc(0, -.1, 0, 3.6, .2, 2.4, .05, '#6b7482'), 62), s_lame: me(g => g.boite(0, -.25, 0, 3.4, .07, 2.2, '#ffffff')),
  baie: me(g => { g.bloc(0, 7, 0, 5, 14, 4, .12, '#1b2029'); for (let i = 0; i < 13; i++) g.bloc(0, 1.1 + i, 2.02, 4.4, .82, .12, .04, i % 4 === 2 ? '#0d1016' : '#2b313d'); }, 62),
  voyants: me(g => { let q = 21; const r = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 13; i++) for (let k = 0; k < 9; k++) if (r() < .55) g.boite(-1.9 + k * .32, 1.1 + i, 2.1, .13, .1, .02, r() < .12 ? ORAN : r() < .45 ? VERT : '#23c8ff'); }),
  rail: me(g => g.bloc(0, 0, 0, .22, 17, .22, .04, '#828b99'), 62), cable: me(g => { for (let i = 0; i <= 26; i++) { const x = -13 + i, y = .05 * (i - 13) * (i - 13) * .28; g.boule(x, y, 0, .24, '#15181f', 1, 8, 2.6, 1); } }, 70),
  // toit du campus
  t_sol: me(g => g.bloc(0, -.18, 0, 24.4, .36, 6, .06, '#9d948b'), 62), t_mur: me(g => g.boite(0, -4.3, 0, 23.4, 7.9, 5.4, '#7c3a26')), t_led: me(g => g.boite(0, -.42, 0, 23.8, .08, 5.7, '#ffffff')),
  t_bois: me(g => { for (let i = 0; i < 6; i++) g.bloc(0, -.09, -1.05 + i * .42, 3.7, .18, .38, .03, i % 2 ? '#a8703f' : '#b87d48'); for (const x of [-1.5, 1.5]) g.bloc(x, -.24, 0, .16, .14, 2.4, .03, '#3a3f4a'); }, 62), t_pied: me(g => g.bloc(0, .5, 0, .14, 1, .14, .03, '#3a3f4a'), 62),
  citerne: me(g => { g.tour(0, 3.4, 0, [[0,0],[2.5,0],[2.6,.2],[2.6,4.6],[2.75,4.7],[0,6.3]], '#8a5a3c', 26); for (let i = 0; i < 4; i++) g.tour(0, 4 + i * 1.2, 0, [[2.62,0],[2.68,.06],[2.62,.12]], '#3a3f4a', 26); for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) g.bloc(x, 1.7, z, .26, 3.5, .26, .04, '#3a3f4a'); }, 40),
  clim: me(g => { g.bloc(0, 1.2, 0, 4.4, 2.4, 3, .12, '#b9bcc2'); for (let i = 0; i < 7; i++) g.bloc(-.9, .5 + i * .24, 1.5, 2.2, .1, .1, .02, '#7d828c'); g.tour(1.2, 2.4, 0, [[.9,0],[.9,.25],[.7,.25],[.7,.1],[0,.1]], '#6a6f79', 22); }, 50),
  antenne: me(g => { for (let i = 0; i < 9; i++) { const l = 1.1 - i * .09; for (const a of [-1, 1]) g.bloc(a * l / 2, .75 + i * 1.5, 0, .12, 1.6, .12, .03, '#5a606c').bloc(0, .75 + i * 1.5, 0, .08, Math.hypot(1.5, l), .08, .02, '#5a606c', 0); g.bloc(0, i * 1.5, 0, l, .1, .1, .02, '#5a606c'); } }, 62),
  ampoules: me(g => { for (let i = 0; i <= 24; i++) { const x = -12 + i; g.boule(x, .018 * (x % 6) * (x % 6) * 0 + Math.pow(Math.abs(((i % 8) - 4) / 4), 2) * 1.5, 0, .13, '#ffffff', 1.2, 8); } }, 80),
});
const CLES = Object.keys(ARENES);
function decor(t, monde, ar) {
  const o = { sansOmbre: 1, rug: .45 };
  if (monde) { R.dessine(D.mur, M.id(), { mode: 2 }); R.dessine(D.tapis, M.t(0, -7.6, 0), { mode: 1 }); }
  if (monde === 1) {
    for (const [x, z, a] of [[-22, -17, .35], [-16, -21, .15], [20, -16, -.4], [14, -21, -.15], [26, -19, -.5]]) { const m = M.suite(M.t(x, -7.6, z), M.ry(a)); R.dessine(D.baie, m, { sansOmbre: 1, rug: .3, metal: .4 }); R.dessine(D.voyants, m, { lum: 1.3 + .7 * Math.sin(t * 5 + x) * Math.sin(t * 2.3 + z), sansOmbre: 1 }); }
    R.dessine(D.cable, M.t(-1, 11.5, -15), o); R.dessine(D.cable, M.suite(M.t(3, 12.6, -17), M.s(1.2, .8, 1)), o);
    R.dessine(D.s_sol, M.id(), { mode: 5, rug: .3, metal: .75 }); R.dessine(D.s_socle, M.id(), { rug: .35, metal: .5 }); R.dessine(D.s_led, M.id(), { teinte: rgb('#19d9ff'), lum: 2.4, sansOmbre: 1 });
    for (const x of [-1, 0, 1]) for (let i = 0; i < 7; i++) R.dessine(D.cube, M.suite(M.t(x * 1.2 + .5, -2.1 - i * .74, 1.4), M.s(.12, .12, .03)), { teinte: rgb((i + x + 9) % 4 ? VERT : ORAN), lum: (Math.sin(t * (3 + i) + x * 4) > -.2) ? 2 : .2, sansOmbre: 1 });
    ar.plateformes.forEach((p, i) => { const x = (p.x0 + p.x1) / 2; R.dessine(D.s_plat, M.suite(M.t(x, p.y, 0), M.s((p.x1 - p.x0) / 3.6, 1, 1)), { mode: 5, rug: .3, metal: .75 }); R.dessine(D.s_lame, M.suite(M.t(x, p.y, 0), M.s((p.x1 - p.x0) / 3.6, 1, 1)), { teinte: rgb(TRIO[i]), lum: 2.2, sansOmbre: 1 }); if (i < 2) for (const k of [-1.2, 1.2]) R.dessine(D.rail, M.t(x + k, .9, -1.5), { rug: .3, metal: .8 }); });
    R.dessine(D.rail, M.suite(M.t(0, 4.1, -1.5), M.rz(Math.PI / 2), M.s(1, .7, 1)), { rug: .3, metal: .8 }); return;
  }
  if (monde === 2) {
    R.dessine(D.citerne, M.suite(M.t(-20, -7.6, -14), M.s(1.45)), { sansOmbre: 1, rug: .6 }); R.dessine(D.antenne, M.t(19.5, -7.6, -13), { sansOmbre: 1, rug: .4, metal: .6 }); if (t % 1.8 < .9) R.dessine(D.boule, M.suite(M.t(19.5, 6.1, -13), M.s(.28)), { teinte: rgb('#ff2a2a'), lum: 5, sansOmbre: 1 });
    R.dessine(D.clim, M.suite(M.t(11, -7.6, -11), M.s(1.5)), { sansOmbre: 1, rug: .5, metal: .3 }); R.dessine(D.clim, M.suite(M.t(-9, -7.6, -13), M.ry(.4), M.s(1.3)), { sansOmbre: 1, rug: .5, metal: .3 });
    R.dessine(D.t_sol, M.id(), { rug: .7 }); R.dessine(D.t_mur, M.id(), { mode: 6, rug: .8 }); R.dessine(D.t_led, M.id(), { teinte: rgb('#ffb35c'), lum: 1.7, sansOmbre: 1 });
    R.dessine(D.ampoules, M.t(0, 7.6, -3.2), { teinte: rgb('#ffd08a'), lum: 4, sansOmbre: 1 });
    for (const p of ar.plateformes) { const x = (p.x0 + p.x1) / 2, l = (p.x1 - p.x0) / 3.7; R.dessine(D.t_bois, M.suite(M.t(x, p.y, 0), M.s(l, 1, 1)), { rug: .6 }); for (const k of [-1.5, 1.5]) R.dessine(D.t_pied, M.suite(M.t(x + k * l, 0, -1), M.s(1, p.y - .2, 1)), { rug: .4, metal: .5 }); }
    return;
  }
  R.dessine(D.mur, M.id(), { mode: 2 }); R.dessine(D.tapis, M.t(0, -7.6, 0), { mode: 1 });
  const im = M.suite(M.t(-22, -7.6, -19), M.ry(.35)); R.dessine(D.imprimante, im, { rug: .4, metal: .25, sansOmbre: 1 });
  R.dessine(K.turbo.corps, M.suite(im, M.t(0, 2.35, 0), M.s(2.3)), { teinte: [1, .11, .02], rug: .35, sansOmbre: 1, couches: 1 }); R.dessine(D.cube, M.suite(im, M.t(4.6, 1, 6.1), M.s(2.9, .6, .02)), { teinte: rgb(VERT), lum: .8 });
  const ec = M.suite(M.t(23, 2.6, -21), M.ry(-.4)); R.dessine(D.ecran, ec, { rug: .35, sansOmbre: 1 }); R.dessine(D.dalle, ec, { teinte: rgb('#0428a8'), lum: .3, sansOmbre: 1 }); R.dessine(CODE, ec, { lum: .75, sansOmbre: 1 }); if (t % 1.1 < .6) R.dessine(D.cube, M.suite(ec, M.t(-8.2, -3.5, .46), M.s(.7, .16, .01)), { teinte: rgb(VERT), lum: 1.6 });
  [[13.5, 0, VERT], [13.8, 2, ROSE], [13.4, 4, ORAN]].forEach(([x, y, c]) => { const m = M.suite(M.t(x, -7.6 + y, -13), M.s(1.0)); R.dessine(D.bobine, m, o); R.dessine(D.fil, m, { teinte: rgb(c).map(v => v * .75 + .01), rug: .3, sansOmbre: 1 }); });
  R.dessine(D.sol, M.id(), { mode: 4, rug: .3 }); R.dessine(D.socle, M.id(), { rug: .42, metal: .5 }); R.dessine(D.led, M.id(), { teinte: rgb('#2a5bff'), lum: 2.6, sansOmbre: 1 }); R.dessine(D.pixels, M.id(), { teinte: rgb('#5f86ff'), lum: .9, sansOmbre: 1 });
  if (ar) ar.plateformes.forEach((p, i) => { const x = (p.x0 + p.x1) / 2; R.dessine(D.plateau, M.t(x, p.y, 0), { mode: 4, rug: .3 }); R.dessine(D.lame, M.t(x, p.y, 0), { teinte: rgb(TRIO[i]), lum: 2, sansOmbre: 1 }); R.dessine(D.bras, M.suite(M.t(x, p.y / 2 - .15, -2.2), M.s(1, p.y, 1)), { metal: .7, rug: .35 }); R.dessine(D.bras, M.suite(M.t(x, p.y - .3, -1.7), M.rx(Math.PI / 2), M.s(1, 1.1, 1)), { metal: .7, rug: .35 }); });
  for (const q of PIX) R.dessine(D.cube, M.suite(M.t(q.x, q.y + Math.sin(t * .35 + q.p) * .7, q.z), M.s(q.s * 2, q.s * 2, .02)), { teinte: rgb('#3d68ff'), lum: .7, alpha: .22 + .1 * Math.sin(t * .5 + q.p) });
}

// ---------- Sons (synthèse, aucun fichier)
let ac, sortie, son = true; try { son = localStorage.getItem('ccc-son') !== 'non'; } catch (e) {}
function audio() { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); sortie = ac.createGain(); sortie.gain.value = son ? .5 : 0; const c = ac.createDynamicsCompressor(); sortie.connect(c); c.connect(ac.destination); } catch (e) {} } if (ac && ac.state === 'suspended') ac.resume().catch(() => {}); }
function note(ty, f0, f1, d, v, del = 0, filtre) { if (!ac || !son) return; const t = ac.currentTime + del, o = ac.createOscillator(), g = ac.createGain(); o.type = ty; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); if (filtre) { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = filtre; b.Q.value = 3; o.connect(b); b.connect(g); } else o.connect(g); g.connect(sortie); o.start(t); o.stop(t + d + .02); }
let tb; function bruit(d, v, f, del = 0) { if (!ac || !son) return; if (!tb) { tb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const x = tb.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; } const t = ac.currentTime + del, s = ac.createBufferSource(), g = ac.createGain(), b = ac.createBiquadFilter(); s.buffer = tb; b.type = 'lowpass'; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(90, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(b); b.connect(g); g.connect(sortie); s.start(t); s.stop(t + d); }
const coin = (h = 1, d = 0) => { note('sawtooth', 430 * h, 260 * h, .15, .8, d, 1100 * h); note('square', 440 * h, 250 * h, .13, .3, d, 1900 * h); };
const HAUT = { pixel: 1.45, kubik: .72, turbo: 1.05 };
const AIR = [0,0,7,0,5,0,7,10, 0,0,7,0,5,3,2,0, -4,-4,3,-4,0,-4,3,5, -2,-2,5,-2,2,5,7,5];
let pasM = 0, prochain = 0;
function musique() { if (!ac || !son || document.hidden) { prochain = 0; return; } if (!prochain) prochain = ac.currentTime + .1; while (prochain < ac.currentTime + .15) { const d = prochain - ac.currentTime, n = AIR[pasM % 32], b = [0, 0, -4, -2][(pasM >> 3) % 4], hz = k => 220 * Math.pow(2, k / 12); if (pasM % 4 === 0) note('triangle', hz(b - 12), hz(b - 12), .2, .3, d); if (pasM % 8 === 4) bruit(.08, .1, 3000, d); if (ecran === 'jeu' || pasM % 2 === 0) note('square', hz(n + 3), hz(n + 3), .1, .05, d); pasM++; prochain += .145; } }

// ---------- Effets
let fx = [], tremble = 0, ralenti = 0;
const part = (n, x, y, f) => { if (calme) n = Math.ceil(n / 3); for (let i = 0; i < n && fx.length < 320; i++) fx.push(Object.assign({ me: D.cube, x, y, z: .4, vx: 0, vy: 0, vz: 0, g: 0, t: 0, d: 24, s: .2, s1: 0, c: [1,1,1], r: Math.random() * 6, vr: .1 }, f(i))); };
const alea = v => (Math.random() * 2 - 1) * v, une = o => part(1, o.x, o.y, () => o);
function effets(ev) {
  for (const e of ev) {
    const f = e.i !== undefined && sim ? sim.f[e.i] : null;
    if (e.e === 'touche') {
      const p = Math.min(2.4, .7 + e.kb / 75); une({ me: D.boule, x: e.x, y: e.y, z: 1.3, s: p * .42, s1: 0, d: 8, c: [1, 1, 1], lum: 5 }); une({ me: D.anneau, x: e.x, y: e.y, z: 1.5, s: .3, s1: p * 1.5, d: 13, c: [1, 1, 1], lum: 1.6, plat: 1, fond: 1 });
      part(8 + p * 9, e.x, e.y, () => ({ fil: 1, vx: alea(.26 * p), vy: alea(.26 * p) + .05, vz: alea(.1), g: .01, s: .06 + Math.random() * .05, c: rgb(e.de >= 0 ? COUL[coulDe(e.de)] : DRIFT).map(v => v * .6 + .4), d: 20, lum: 3 }));
      tremble = Math.max(tremble, Math.min(.55, e.kb / 260)); bruit(.12 + p * .06, .5 + p * .2, 900 + p * 900); note('sine', 190, 45, .16 + p * .05, .8); if (e.kb > 80 && f) coin(HAUT[f.type] * 1.25, .05);
      const h = document.querySelectorAll('.pv')[e.i]; if (h) { h.classList.remove('coup'); void h.offsetWidth; h.classList.add('coup'); }
    } else if (e.e === 'ko') {
      const a = Math.atan2(4 - e.y, -e.x); part(46, e.x, e.y, i => { const b = a + alea(.5), v = .25 + Math.random() * .8; return { vx: Math.cos(b) * v, vy: Math.sin(b) * v, vz: alea(.1), s: .35 + Math.random() * .5, c: rgb([COUL[coulDe(e.i)], '#ffffff', BLEU][i % 3]), d: 34, lum: 1.8, vr: 0, r: 0 }; });
      if (e.y < -5) part(26, e.x, -7.4, i => ({ vx: alea(.18), vy: .2 + Math.random() * .4, g: .016, s: .2 + Math.random() * .35, c: rgb(TRIO[i % 3]), d: 46, lum: 1.6, r: 0, vr: 0 }));
      tremble = .9; bruit(.7, 1.2, 2600); note('sine', 130, 28, .7, 1); if (f) coin(HAUT[f.type] * .8, .1); if (!sim.entrainement) annonce(e.y > 12 ? 'Envolé' : e.y < -5 ? 'Déconnecté' : 'Éjecté');
    } else if (e.e === 'saut') { une({ me: D.anneau, x: e.x, y: e.y + .05, z: 0, s: .2, s1: .95, d: 12, c: [1,1,1], couche: 1, fond: 1, lum: 1 }); note('sine', 260, 560, .1, .22); }
    else if (e.e === 'pose') { if (e.fort) part(7, e.x, e.y + .1, () => ({ me: D.boule, vx: alea(.12), vy: Math.random() * .04, s: .2, c: rgb(DRIFT), d: 16 })); note('sine', 120, 70, .06, .25); }
    else if (e.e === 'pare') { une({ me: D.anneau, x: e.x, y: e.y, z: 1.4, s: .4, s1: 1, d: 9, c: rgb('#7f9bff'), lum: 1.3, plat: 1, fond: 1 }); note('triangle', 700, 500, .1, .4); }
    else if (e.e === 'brise') { part(24, e.x, e.y, () => ({ vx: alea(.3), vy: alea(.3), g: .01, s: .2, c: rgb('#7f9bff'), d: 30, lum: 1.2 })); bruit(.4, .8, 5000); note('square', 900, 120, .4, .3); }
    else if (e.e === 'boum') { part(26, e.x, e.y, i => ({ me: D.boule, vx: alea(.22), vy: alea(.22) + .04, s: .5 + Math.random() * .6, s1: 0, c: rgb([DRIFT, ORAN, '#7f9bff'][i % 3]), d: 24, lum: 1.1 })); une({ me: D.anneau, x: e.x, y: e.y, z: 1.4, s: .4, s1: e.r * 1.7, d: 16, c: [1,1,1], lum: 1.2, plat: 1, fond: 1 }); tremble = Math.max(tremble, .4); bruit(.5, 1, 1500); note('sine', 110, 30, .4, .9); }
    else if (e.e === 'teleport') { part(26, e.x, e.y, i => ({ vx: alea(.13), vy: alea(.13), s: .24, c: rgb([BLEU, '#7f9bff', VERT][i % 3]), d: 26, vr: 0, r: 0, lum: 1.1 })); note('square', 300, 1400, .13, .16); }
    else if (e.e === 'pilier') { for (let i = 0; i < 3; i++) fx.push({ me: D.bloc, x: e.x, y: e.y + .45 + i * .95 - .6, z: 0, vx: 0, vy: 0, vz: 0, g: 0, t: -i * 2, d: 34, s: 1.15, s1: .9, r: 0, vr: 0, c: [1,1,1], tombe: 24 }); note('square', 160, 420, .16, .25); }
    else if (e.e === 'jet') part(3, e.x, e.y + .1, i => ({ me: D.boule, vx: alea(.05), vy: -.12 - Math.random() * .1, s: .28, c: rgb(i ? '#7f9bff' : DRIFT), d: 16, lum: 2.2 })), bruit(.08, .12, 1500);
    else if (e.e === 'casse') { part(12, e.x, e.y, () => ({ vx: alea(.14), vy: .06 + Math.random() * .12, g: .012, s: .26, c: rgb(Math.random() < .5 ? DRIFT : BLEU), d: 30 })); bruit(.15, .4, 1400); }
    else if (e.e === 'tir') { if (e.type === 'laser') note('sawtooth', 1500, 220, .16, .2); else note('square', 620, 300, .1, .16); }
    else if (e.e === 'coup') { bruit(.07, e.nom.startsWith('smash') ? .22 : .12, 2500); if (e.nom.startsWith('smash')) coin(HAUT[f.type] * .95); }
    else if (e.e === 'esquive') bruit(.1, .15, 3500); else if (e.e === 'bord') note('triangle', 330, 440, .08, .3); else if (e.e === 'vide') note('square', 200, 150, .08, .12);
    else if (e.e === 'compte') { annonce(e.n || 'Coin'); note('square', e.n ? 440 : 880, e.n ? 440 : 880, e.n ? .12 : .35, .2); if (!e.n) coin(1); }
    else if (e.e === 'fin') { ralenti = 50; annonce('Terminé'); }
  }
}
function dessineFx(pas) {
  for (const p of fx) { p.t += pas; if (p.t < 0) continue; const k = p.t / p.d; p.vy -= p.g * pas; p.x += p.vx * pas; p.y += p.vy * pas; p.z += p.vz * pas; p.r += p.vr * pas; const e = 1 - (1 - k) * (1 - k), s = p.tombe ? p.s * (p.t > p.tombe ? Math.max(.01, 1 - (p.t - p.tombe) / (p.d - p.tombe)) : Math.min(1, p.t / 4)) : p.s + (p.s1 - p.s) * e; if (k >= 1 || s <= 0) continue;
    R.dessine(p.me, M.suite(M.t(p.x, p.y, p.z), p.couche ? M.rx(Math.PI / 2) : p.fil ? M.rz(Math.atan2(p.vy, p.vx)) : p.plat ? M.rz(p.r) : M.suite(M.rz(p.r), M.rx(p.r * .7)), p.fil ? M.s(s + Math.hypot(p.vx, p.vy) * 2.6 * (1 - k), s * .55, s * .55) : M.s(s)), { teinte: p.c, lum: p.lum || 0, alpha: p.fond ? 1 - k : 1, sansOmbre: 1 }); }
  fx = fx.filter(p => p.t < p.d);
}
let tAnn; function annonce(t) { const a = $('annonce'); a.innerHTML = '<span></span>'; a.firstChild.textContent = t; a.style.fontSize = String(t).length > 5 ? 'clamp(48px,11vw,150px)' : ''; a.classList.remove('on'); void a.offsetWidth; a.classList.add('on'); }

// ---------- Clavier (codes physiques : identiques en AZERTY et QWERTY)
const bas = new Set(), lu = new Set();
const fl = (g, d, h, b, s, a, p, m, c) => [[g, T.G], [d, T.D], [h, T.H], [b, T.B], [s, T.SAUT], [a, T.ATT], [p, T.SPE], [m, T.SMASH], [c, T.BOUCLIER]].flatMap(([l, v]) => l.split(' ').map(k => [k, v]));
const SEUL = fl('KeyA ArrowLeft', 'KeyD ArrowRight', 'KeyW ArrowUp', 'KeyS ArrowDown', 'Space', 'KeyJ KeyZ', 'KeyK KeyX', 'KeyL KeyC', 'ShiftLeft ShiftRight KeyI KeyV');
const DUO = [fl('KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space', 'KeyF', 'KeyG', 'KeyH', 'KeyR'), fl('ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyI', 'KeyK', 'KeyL', 'Semicolon', 'KeyO')];
const lire = p => p.reduce((k, [c, v]) => bas.has(c) || lu.has(c) ? k | v : k, 0);
addEventListener('keydown', e => {
  audio();
  if (ecran === 'jeu' && !enPause) { if (e.code === 'Escape' && !e.repeat) { pause(true); return; } if (SEUL.concat(DUO[1]).some(p => p[0] === e.code)) e.preventDefault(); if (!e.repeat) { bas.add(e.code); lu.add(e.code); } return; }
  if (e.code === 'Escape') { if ($('touches').classList.contains('on')) $('touches').classList.remove('on'); else if (enPause) pause(false); else if (ecran === 'choix' || ecran === 'classement') va('titre'); }
  if (ecran === 'choix' && e.code.startsWith('Arrow') && document.activeElement.classList.contains('case')) { const l = [...$('grille').children], c = getComputedStyle($('grille')).gridTemplateColumns.split(' ').length, i = l.indexOf(document.activeElement) + ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -c, ArrowDown: c })[e.code]; if (l[i]) { l[i].focus(); e.preventDefault(); } }
});
addEventListener('keyup', e => bas.delete(e.code)); addEventListener('blur', () => { bas.clear(); if (ecran === 'jeu' && !enPause && sim && !sim.fini && !net) pause(true); }); addEventListener('pointerdown', audio);

// ---------- Portraits et grille
function portrait(type, couleur, w = 200, h = 170) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const pw = cv.width, ph = cv.height; cv.width = w * 2; cv.height = h * 2; R.vide();
  CANARDS.dessiner(R, K, type, { i: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, dir: 1, sol: true, etat: 'libre', t: 0, couleur, lacet: K[type].lacet - .1 }, .3, {});
  R.rendre({ oeil: [.1, 1.7, 9], cible: [.1, .98, 0], fov: .25, ombre: 4, simple: 1 }, 0, w * 2, h * 2); c.getContext('2d').drawImage(cv, 0, 0, w, h); cv.width = pw; cv.height = ph; return c;
}
const TYPES = Object.keys(FICHES), PORT = {}; for (const t of TYPES) PORT[t] = [0, 1, 2].map(k => portrait(t, k));
const copie = (t, k = 0) => { const c = document.createElement('canvas'), s = PORT[t][k]; c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); return c; };
const NB = 24;
for (let i = 0; i < NB; i++) {
  const b = document.createElement('button'), t = TYPES[i]; b.className = 'case ' + (t ? 'ok' : 'non');
  if (t) { b.append(copie(t)); const n = document.createElement('b'); n.textContent = FICHES[t].nom; b.append(n); b.dataset.t = t; b.onclick = () => choisir(t); b.onmouseenter = b.onfocus = () => { vu = t; fiche(); }; }
  else { // la même ombre floue partout : aucun indice sur les prochains canards
    b.innerHTML = '<s></s><i>?</i>'; b.style.setProperty('--d', -(i * 37 % 60) / 10 + 's'); b.setAttribute('aria-label', 'Personnage mystère');
    b.onclick = () => { b.classList.remove('secoue'); void b.offsetWidth; b.classList.add('secoue'); note('square', 190, 120, .12, .2); bulle('< Personnage mystère : rendez-vous à une prochaine édition />'); };
  }
  $('grille').append(b);
}

// ---------- Menus
let ecran = 'titre', mode = 'solo', places = [], actif = 0, vu = 'pixel', reg = { niveau: 1, vies: 3, format: '1v1', arene: 'hasard' }, coulPref = {}; try { coulPref = JSON.parse(localStorage.getItem('ccc-couleurs')) || {}; } catch (e) {}
const nv = p => p.niveau ? ' · Nv ' + p.niveau : '';
let net = null, sim = null, ias = [], enPause = false;
const coulDe = i => places[i] ? places[i].c : i;
const MODES = {
  solo: () => [{ nom: 'Toi', type: 'pixel', c: 0, h: 0 }, { nom: 'Ordinateur', type: 'kubik', c: 1 }],
  equipe: () => [{ nom: 'Toi', type: 'pixel', c: 0, h: 0, eq: 0 }, { nom: 'Coéquipier', type: 'turbo', c: 3, eq: 0 }, { nom: 'Adversaire 1', type: 'kubik', c: 1, eq: 1 }, { nom: 'Adversaire 2', type: 'turbo', c: 2, eq: 1 }],
  duo: () => [{ nom: 'Joueur 1', type: 'pixel', c: 0, h: 0 }, { nom: 'Joueur 2', type: 'turbo', c: 1, h: 1 }],
  ligne: () => [{ nom: 'Toi', type: 'pixel', c: 0, h: 0 }],
  libre: () => [{ nom: 'Toi', type: 'pixel', c: 0, h: 0 }, { nom: 'Cible', type: 'kubik', c: 1 }],
};
function va(e) {
  ecran = e; for (const s of ['titre', 'choix', 'resultat', 'pause', 'touches', 'compte', 'code', 'profil', 'attente', 'prive', 'salon', 'classement']) $(s).classList.toggle('on', s === e); $('hud').classList.toggle('on', e === 'jeu'); $('noms').hidden = e !== 'jeu' || !net; $('aide').classList.toggle('on', e === 'jeu' && mode !== 'duo' && (mode === 'libre' || !connu)); if ($('puce').textContent) $('puce').hidden = e !== 'titre' && e !== 'choix'; $('pauseB').hidden = e !== 'jeu'; enPause = false; bas.clear(); $('outils').style.visibility = '';
  if (e === 'choix') { dessinePlaces(); vu = places[actif].type; fiche(); $('grille').children[TYPES.indexOf(vu)].focus({ preventScroll: true }); }
}
function fiche() {
  const f = FICHES[vu], n = ['Vitesse', 'Puissance', 'Distance'];
  $('ficheIn').innerHTML = `<h3>${f.nom}<i>_</i></h3><p>${f.style}.</p>` + n.map((x, i) => `<div class="jauge">${x}<span style="--v:${f.stats[i]}"></span></div>`).join('') + '<div id="coups">' + [['N', 'Spécial'], ['C', '+ côté'], ['H', '+ haut'], ['B', '+ bas']].map(([k, l]) => `<div><kbd>${l}</kbd>${f.spe[k].nom}</div>`).join('') + '</div>';
  const p = places[actif], d = document.createElement('div'); d.id = 'teintes'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Couleur');
  f.couleurs.forEach(([n, h], k) => { const b = document.createElement('button'); b.style.setProperty('--t', h); b.textContent = n; b.setAttribute('aria-pressed', k === (vu === p.type ? p.couleur : coulPref[vu] || 0)); b.onclick = () => { p.type = vu; p.couleur = k; if (p.h === 0) { coulPref[vu] = k; try { localStorage.setItem('ccc-couleurs', JSON.stringify(coulPref)); } catch (e) {} } coin(HAUT[vu]); dessinePlaces(); fiche(); $('teintes').children[k].focus({ preventScroll: true }); }; d.append(b); });
  $('ficheIn').insertBefore(d, $('ficheIn').children[2]);
}
function dessinePlaces() {
  const z = $('places'); z.textContent = ''; places.forEach((p, i) => { if (p.couleur === undefined) p.couleur = p.h === 0 ? coulPref[p.type] || 0 : 0; const pris = places.slice(0, i).filter(q => q.type === p.type).map(q => q.couleur); for (let k = 0; k < 3 && pris.includes(p.couleur) && i !== actif; k++) p.couleur = (p.couleur + 1) % 3; });
  places.forEach((p, i) => { const b = document.createElement('button'); b.className = 'place' + (i === actif ? ' on' : ''); b.style.setProperty('--c', COUL[p.c]); b.append(copie(p.type, p.couleur)); const d = document.createElement('span'); d.innerHTML = '<small></small><b></b>'; d.firstChild.textContent = p.nom + nv(p); d.lastChild.textContent = FICHES[p.type].nom; b.append(d); b.onclick = () => { actif = i; vu = p.type; dessinePlaces(); fiche(); }; z.append(b); });
  const s = (id, l, v, o) => { const d = document.createElement('label'); d.className = 'regl'; d.append(l); const e = document.createElement('select'); e.id = id; for (const [k, t] of o) e.add(new Option(t, k, false, k == v)); e.onchange = () => { reg[id] = /^\d+$/.test(e.value) ? +e.value : e.value; if (id === 'arene') cam = null; }; d.append(e); z.append(d); };
  if (mode === 'solo' || mode === 'equipe') s('niveau', 'Niveau', reg.niveau, [[1, 'Facile'], [2, 'Moyen'], [3, 'Costaud']]);
  if (mode === 'ligne' && !ENLIGNE.salon() && !ENLIGNE.invite()) s('format', 'Format', reg.format, [['1v1', '1 contre 1'], ['2v2', '2 contre 2']]);
  if (mode !== 'ligne') s('arene', 'Arène', reg.arene, [['hasard', 'Au hasard'], ['table', 'Table du coding club'], ['serveurs', 'Salle des serveurs'], ['toit', 'Toit du campus']]);
  if (mode !== 'libre' && mode !== 'ligne') s('vies', 'Vies', reg.vies, [[1, '1'], [3, '3'], [5, '5']]);
  const g = document.createElement('button'); g.className = 'b fort'; g.id = 'go'; g.textContent = 'Au combat'; g.onclick = demarrer; z.append(g);
  if (mode === 'ligne') {
    const S = ENLIGNE.salon(), I = ENLIGNE.invite(); g.textContent = S ? 'Valider ce canard' : I ? 'Rejoindre ' + I : 'Adversaire au hasard';
    g.onclick = () => S ? ENLIGNE.valider(canardChoisi()) : I ? ENLIGNE.rejoindre(I) : ENLIGNE.chercher(reg.format, places[0].type, places[0].couleur);
    if (!S && !I) { const p = document.createElement('button'); p.className = 'b'; p.id = 'goPrive'; p.textContent = 'Partie privée'; p.onclick = ENLIGNE.ouvrirPrive; z.append(p); }
  }
  document.querySelectorAll('.case.ok').forEach(c => { const p = places[actif].type === c.dataset.t; c.classList.toggle('pris', p); c.style.setProperty('--c', COUL[places[actif].c]); });
}
const canardChoisi = () => ({ canard: places[0].type, couleur: places[0].couleur });
function choisir(t) { if (places[actif].type !== t) { places[actif].type = t; places[actif].couleur = undefined; } vu = t; coin(HAUT[t]); if (actif < places.length - 1) actif++; dessinePlaces(); fiche(); if (actif === places.length - 1) $('go').focus({ preventScroll: true }); }
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { mode = b.dataset.mode; places = MODES[mode](); actif = 0; coin(1); va('choix'); });
// Combat en ligne : mêmes règles, mais c'est le serveur qui arbitre
function demarrerEnLigne(o, c) {
  // ton équipe en vert et bleu, l'autre en orange et rose
  const mien = o.joueurs[o.moi].equipe, reste = { true: [3], false: [1, 2] }, cou = o.joueurs.map((j, i) => i === o.moi ? 0 : reste[j.equipe === mien].shift());
  net = c; sim = c.sim; places = o.joueurs.map((j, i) => ({ nom: j.pseudo, niveau: j.niveau, couleur: j.couleur, type: j.type, eq: j.equipe, c: cou[i], h: i === o.moi ? 0 : undefined })); ias = [];
  preparer(); coin(1.2); bulle(ARENES[sim.arene].nom);
}
function demarrer() {
  net = null; const arene = reg.arene === 'hasard' ? CLES[Math.random() * CLES.length | 0] : reg.arene;
  const deps = mode === 'equipe' ? [0, 2, 1, 3] : [0, 1];
  sim = COMBAT.creer({ joueurs: places.map((p, i) => ({ type: p.type, equipe: p.eq === undefined ? i : p.eq })), departs: deps, arene, vies: reg.vies, graine: Date.now() & 0xffffff, entrainement: mode === 'libre', compte: mode === 'libre' ? 1 : 181 });
  ias = places.map((p, i) => p.h !== undefined ? null : COMBAT.creerIA(mode === 'libre' ? 0 : reg.niveau, Date.now() + i * 991));
  preparer();
}
function preparer() {
  fx = []; ralenti = 0; cam = null; lu.clear();
  $('hud').innerHTML = ''; places.forEach((p, i) => { const d = document.createElement('div'); d.className = 'pv'; d.style.setProperty('--c', COUL[p.c]); d.style.order = p.c === 0 ? 0 : p.c === 3 ? 1 : 2; if (places.length > 2 && p.c === 1) d.style.marginLeft = '26px'; d.append(copie(p.type, p.couleur)); const s = document.createElement('div'); s.innerHTML = '<em></em><span class="gros"></span><div class="vies"></div>'; s.firstChild.textContent = p.nom + nv(p); d.append(s); $('hud').append(d); });
  $('noms').textContent = ''; if (net) places.forEach(p => { const b = document.createElement('b'), i = document.createElement('i'); i.textContent = p.niveau; b.style.setProperty('--c', COUL[p.c]); b.append(i, p.nom); $('noms').append(b); });
  $('aide').innerHTML = [['Z Q S D', 'ou flèches : bouger'], ['Espace', 'sauter (2 fois)'], ['J', 'attaque'], ['K', 'spécial'], ['L', 'coup chargé'], ['Maj', 'bouclier'], ['Z + K', 'revenir dans l’arène']].map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join('');
  va('jeu'); document.activeElement.blur();
}
function pause(o) { if (ecran !== 'jeu') return; enPause = o; $('pause').classList.toggle('on', o); $('pauseT').textContent = net ? 'Le combat continue' : 'Pause'; $('changerP').hidden = !!net; $('menuP').textContent = net ? 'Abandonner' : 'Menu'; bas.clear(); lu.clear(); if (o) $('reprendre').focus(); else document.activeElement.blur(); }
// l'aide aux touches reste affichée jusqu'à la fin du premier combat
let connu = false; try { connu = localStorage.getItem('ccc-connu') === 'oui'; } catch (e) {}
function resultat(parti, gain) {
  connu = true; try { localStorage.setItem('ccc-connu', 'oui'); } catch (e) {}
  const g = sim.gagnant, eq = sim.f.filter(f => f.eq === g), moi = places.findIndex(p => p.h === 0);
  $('resT').textContent = g < 0 ? 'Égalité' : mode === 'duo' ? places[eq[0].i].nom + ' gagne' : sim.f[moi].eq === g ? 'Victoire' : 'Défaite';
  $('scores').textContent = ''; for (const f of sim.f) { const d = document.createElement('div'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = places[f.i].nom + nv(places[f.i]) + ' · ' + FICHES[f.type].nom; b.textContent = parti && parti[f.i] ? 'parti' : f.ko + ' éjection' + (f.ko > 1 ? 's' : ''); d.append(a, b); $('scores').append(d); }
  $('rejouer').textContent = net && !ENLIGNE.salon() ? 'Autre combat' : 'Revanche'; $('resC').hidden = $('resR').hidden = !net; if (net) { const c = ENLIGNE.compte(); $('resC').textContent = `${c.victoires} victoire${c.victoires > 1 ? 's' : ''} sur ${c.combats} combat${c.combats > 1 ? 's' : ''}, sauvegardé${c.combats > 1 ? 's' : ''} sur ton compte.`; ENLIGNE.jauge($('resN'), gain); } $('resN').hidden = !net;
  va('resultat'); $('rejouer').focus(); fx = []; for (let i = 0; i < 4; i++) coin(1 + i * .18, i * .16);
}
$('retourTitre').onclick = $('menuR').onclick = $('menuP').onclick = () => { if (net && ecran === 'jeu') ENLIGNE.quitter(); ENLIGNE.quitterSalon(); net = null; sim = null; va('titre'); };
$('rejouer').onclick = () => { if (net) { const p = places.find(p => p.h === 0), t = p.type; net = null; sim = null; places = MODES.ligne(); Object.assign(places[0], { type: t, couleur: coulPref[t] || 0, niveau: ENLIGNE.compte().niveau }); if (ENLIGNE.salon()) ENLIGNE.revanche(); else ENLIGNE.chercher(reg.format, t, places[0].couleur); } else demarrer(); };
$('changer').onclick = $('changerP').onclick = () => { if (net) { if (ecran === 'jeu') ENLIGNE.quitter(); const t = places.find(p => p.h === 0).type; places = MODES.ligne(); Object.assign(places[0], { type: t, niveau: ENLIGNE.compte().niveau }); net = null; } sim = null; actif = 0; va('choix'); };
$('pauseB').onclick = () => pause(true); $('reprendre').onclick = () => pause(false);
$('ouvreTouches').onclick = $('touchesP').onclick = () => { $('touches').classList.add('on'); $('fermeTouches').focus(); }; $('fermeTouches').onclick = () => $('touches').classList.remove('on');
const majSon = () => { $('son').textContent = 'Son : ' + (son ? 'oui' : 'non'); $('son').setAttribute('aria-pressed', son); if (sortie) sortie.gain.value = son ? .5 : 0; }; majSon();
$('son').onclick = () => { son = !son; majSon(); audio(); try { localStorage.setItem('ccc-son', son ? 'oui' : 'non'); } catch (e) {} $('son').blur(); };

// ---------- Boucle
let cam = null, av = performance.now(), reste = 0;
function majHud() { sim.f.forEach((f, i) => { const d = $('hud').children[i], g = d.querySelector('.gros'), v = Math.floor(f.dmg); if (g._v !== v) { g._v = v; g.innerHTML = v + '<small>%</small>'; g.style.color = v < 40 ? '#181818' : v < 90 ? '#c93a17' : '#d6004a'; } const w = d.querySelector('.vies'); if (w._v !== f.vies) { w._v = f.vies; w.innerHTML = sim.entrainement ? '' : '<i></i>'.repeat(Math.max(0, f.vies)); } d.classList.toggle('mort', f.etat === 'elimine'); }); }
function dessineCombat(t) {
  for (const f of sim.f) {
    if (f.etat === 'elimine' || (f.etat === 'retour' && f.t < 60)) continue;
    const c = rgb(COUL[coulDe(f.i)]), cl = f.inv > 0 && f.etat !== 'roulade' && f.etat !== 'esquive' && (f.t >> 2) % 2 ? .35 : 0, o = { flash: f.gel && f.etat === 'touche' ? .75 : f.charge ? .25 + .25 * Math.sin(t * 40) : cl };
    f.couleur = places[f.i].couleur;
    const C = f.etat === 'coup' ? COMBAT.donnees(f) : null, moi = places[f.i].h !== undefined;
    if (f.invisible > 0) o.alpha = moi ? .35 : .08; if (C && C.fantome && f.t >= C.fantome[0] && f.t <= C.fantome[1]) o.alpha = .55; if (C && C.teleport && f.t > C.teleport.f - 3 && f.t < C.teleport.f + 4) continue;
    CANARDS.dessiner(R, K, f.type, f, t, o);
    if (f.sol && !f.invisible) R.dessine(D.anneau, M.suite(M.t(f.x, f.y + .03, 0), M.rx(-Math.PI / 2), M.s(.85)), { teinte: c, lum: 1.5, alpha: .9 });
    if (f.etat === 'bouclier') R.dessine(D.boule, M.suite(M.t(f.x, f.y + .85, 0), M.s(.75 + f.bouclier / 160)), { teinte: c.map(x => x * .7 + .15), lum: .9, alpha: .34 });
    if (f.etat === 'retour') { R.dessine(D.plateau, M.suite(M.t(f.x, f.y, 0), M.s(.5)), { rug: .3 }); R.dessine(D.lame, M.suite(M.t(f.x, f.y, 0), M.s(.5)), { teinte: c, lum: 2 }); }
    if (C && C.luge) R.dessine(D.luge, M.suite(M.t(f.x, f.y, 0), M.ry(f.dir > 0 ? K[f.type].lacet : Math.PI - K[f.type].lacet)), { rug: .3, metal: .2 });
    if (C && C.z) for (const z of C.z) if (f.t >= z.f0 && f.t <= z.f1 + 2 && !f.coup.startsWith('spe')) { const k = (f.t - z.f0) / (z.f1 - z.f0 + 2), a = z.x === 0 ? Math.PI / 2 * (z.y < .3 ? -1 : 1) : Math.atan2(z.y - .8, z.x); if (C.pose === 'vrille' && z.r >= 1) R.dessine(D.anneau, M.suite(M.t(f.x, f.y + .8, 0), M.rx(-1.2), M.rz(t * 20), M.s(1.4)), { lum: 1.1, alpha: .5 * (1 - k) }); else R.dessine(D.croc, M.suite(M.t(f.x + (z.x * .45) * f.dir, f.y + .8 + (z.y - .8) * .5, .9), M.s(f.dir, 1, 1), M.rz(a), M.s(z.r * 1.75, z.r * 1.45, 1)), { teinte: c.map(x => x * .5 + .5), lum: f.charge > 20 ? 2.4 : 1.2, alpha: .5 * (1 - k) }); }
    if (f.etat === 'touche' && Math.hypot(f.rx, f.ry) > .3 && !f.gel && Math.random() < .8) part(1, f.x, f.y + .8, () => ({ me: D.boule, s: .5, s1: .05, d: 22, c: rgb(DRIFT), z: -.2 }));
    if (f.etat === 'brise') for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; R.dessine(D.cube, M.suite(M.t(f.x + Math.cos(a) * .7, f.y + 2.2, Math.sin(a) * .7), M.s(.17)), { teinte: rgb(TRIO[i]), lum: 1.6, sansOmbre: 1 }); }
    // repère au-dessus du joueur
    if (moi && !net) R.dessine(D.cube, M.suite(M.t(f.x, f.y + 2.65 + Math.sin(t * 5) * .06, 0), M.rz(Math.PI / 4), M.s(.24, .24, .06)), { teinte: c, lum: 1.2, sansOmbre: 1 });
  }
  for (const p of sim.tirs) {
    if (p.type === 'laser') { R.dessine(D.cube, M.suite(M.t(p.x, p.y, .2), M.s(1.7, .16, .16)), { teinte: rgb(ROSE), lum: 2.6, sansOmbre: 1 }); R.dessine(D.cube, M.suite(M.t(p.x, p.y, .3), M.s(1.5, .07, .1)), { teinte: [1, 1, 1], lum: 3.5, sansOmbre: 1 }); }
    else if (p.type === 'pixel') for (let i = 0; i < 3; i++) R.dessine(D.cube, M.suite(M.t(p.x - Math.sign(p.vx) * i * .36, p.y + (i ? Math.sin(p.age * .8 + i * 2) * .1 : 0), .2), M.s(.36 - i * .1)), { teinte: rgb([DRIFT, VERT, '#7f9bff'][i]), lum: 2, sansOmbre: 1 });
    else { const urg = p.type === 'bombe' && p.vie < 45 && (p.vie >> 2) % 2, mt = M.suite(M.t(p.x, p.y, 0), M.rz(p.sol ? 0 : -p.age * .12 * (Math.sign(p.vx) || 1)), M.ry(.5), M.s(p.type === 'bombe' ? 1 + (1 - p.vie / 110) * .25 : 1.1)); R.dessine(D[p.type], mt, { rug: .34, flash: urg ? .5 : 0 }); if (p.type === 'bombe') R.dessine(D.bande, mt, { teinte: rgb(ORAN), lum: urg ? 4 : 1.4 }); }
  }
}
function camera(dt, asp) {
  let c;
  if (ecran === 'titre' || !['choix', 'resultat', 'jeu'].includes(ecran)) { const a = asp < 1; c = { oeil: [a ? 1.5 : -.9 * asp, 1.75, a ? 21 : 11.6], cible: [a ? .8 : -.68 * asp, a ? .5 : 1.2, 0], fov: .55 }; }
  else if (ecran === 'choix') c = asp < 1.1 ? { oeil: [0, 2, 30], cible: [0, 9, 0], fov: .5 } : { oeil: [-1.2 * asp / 1.7, 1.2, 9.5], cible: [-1.2 * asp / 1.7, -.05, 0], fov: .5 };
  else if (ecran === 'resultat') c = { oeil: [-1.5, 1.6, 10], cible: [-1.5, 1.25, 0], fov: .5 };
  else {
    let x0 = 99, x1 = -99, y0 = 99, y1 = -99; for (const f of sim.f) { if (f.etat === 'elimine') continue; const x = f.etat === 'retour' && f.t < 60 ? 0 : COMBAT.clamp(f.x, -ARENES[sim.arene].mort.x + 3, ARENES[sim.arene].mort.x - 3), y = f.etat === 'retour' ? 8 : COMBAT.clamp(f.y, -6, 13); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 2); }
    const w = x1 - x0 + 8, h = y1 - y0 + 5.2, d = Math.max(15.5, h / (2 * Math.tan(.275)), w / asp / (2 * Math.tan(.275))), cx = (x0 + x1) / 2 * .9, cy = (y0 + y1) / 2 * .85 + .25; const v = d * .055; c = { oeil: [cx, cy + d * .13 - v, d], cible: [cx, cy - v, 0], fov: .55 };
  }
  c.ombre = ecran === 'jeu' ? 17 : 8;
  if (!cam || cam.e !== ecran) { cam = c; cam.e = ecran; } else { const k = 1 - Math.exp(-dt * 6); for (const q of ['oeil', 'cible']) cam[q] = cam[q].map((v, i) => v + (c[q][i] - v) * k); cam.fov = c.fov; cam.ombre = c.ombre; }
  const r = Object.assign({}, cam); if (tremble > .01 && !calme) { const a = alea(tremble), b = alea(tremble); r.oeil = [cam.oeil[0] + a, cam.oeil[1] + b, cam.oeil[2]]; r.cible = [cam.cible[0] + a, cam.cible[1] + b, 0]; } tremble *= Math.exp(-dt * 7); return r;
}
let qual = 1, lents = 0;
function image(n) {
  requestAnimationFrame(image);
  let dt = Math.min(.1, (n - av) / 1000); av = n; const t = n / 1000; musique();
  if (dt > .03 && dt < .1) { if (++lents > 90 && qual > .6) { qual -= .15; lents = 0; } } else if (lents > 0) lents--;
  const dpr = Math.min(devicePixelRatio || 1, 2) * qual, w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  if (ecran === 'jeu' && sim && (!enPause || net)) {
    let v = 1; if (ralenti > 0) { ralenti--; v = .3; }
    reste += dt * 60 * (net ? net.vitesse : v); let k = 0;
    while (reste >= 1 && k++ < (net ? 12 : 6)) { reste--; if (net) { effets(net.tour(enPause ? 0 : lire(SEUL))); lu.clear(); continue; } const e = places.map((p, i) => p.h === undefined ? ias[i](sim, i) : lire(mode === 'duo' ? DUO[p.h] : SEUL)); lu.clear(); COMBAT.tick(sim, e); effets(sim.ev); }
    if (k > (net ? 12 : 6)) reste = 0; majHud();
    if (sim.fini > 95 && !net) { resultat(); }
  }
  const monde = ecran === 'jeu' && sim ? CLES.indexOf(sim.arene) : ecran === 'choix' && ARENES[reg.arene] && mode !== 'ligne' ? CLES.indexOf(reg.arene) : 0;
  decor(t, monde, ecran === 'jeu' && sim ? COMBAT.arene(sim) : monde ? { plateformes: [] } : null); dessineFx(enPause ? 0 : dt * 60);
  const vitrine = (ty, x, etat, dir, i, lacet, z, couleur) => CANARDS.dessiner(R, K, ty, { i, couleur, x, y: 0, z: z || 0, vx: 0, vy: 0, dir, sol: true, etat, t: 0, lacet }, t, {});
  if (!['choix', 'resultat', 'jeu'].includes(ecran)) { vitrine('pixel', -.7, 'libre', 1, 0, -1.2, .7); vitrine('kubik', 1.05, 'libre', 1, 1, -1.3, -.5); vitrine('turbo', 2.75, 'libre', -1, 2, Math.PI + .85, .9); }
  else if (ecran === 'choix') vitrine(vu, cam ? (innerWidth / innerHeight) * 1.05 - .2 : 1.6, 'libre', 1, 0, -1.05 + Math.sin(t * .8) * .45, 0, places[actif].type === vu ? places[actif].couleur : coulPref[vu] || 0);
  else if (ecran === 'resultat' && sim) { const g = sim.f.filter(f => f.eq === sim.gagnant); g.forEach((f, i) => vitrine(f.type, (g.length > 1 ? -.7 : .6) + i * 2.2, 'salutFin', 1, i, -.95, 0, places[f.i].couleur)); }
  else if (sim && net) { const l = sim.f.map(f => [f.x, f.y]); sim.f.forEach((f, i) => { f.x += net.ecarts[i][0]; f.y += net.ecarts[i][1]; }); dessineCombat(t); sim.f.forEach((f, i) => { [f.x, f.y] = l[i]; }); }
  else if (sim) dessineCombat(t);
  const vueC = camera(dt, w / h); vueC.monde = monde; R.rendre(vueC, t, w, h);
  if (net && ecran === 'jeu') sim.f.forEach((f, i) => { const b = $('noms').children[i]; if (!b) return; const cache = f.etat === 'elimine' || (f.etat === 'retour' && f.t < 60) || (f.invisible > 0 && i !== net.moi), [x, y] = R.ecran(f.x + net.ecarts[i][0], f.y + net.ecarts[i][1] + 2.75, 0); b.style.opacity = cache ? 0 : 1; b.style.transform = `translate(${x * innerWidth}px,${y * innerHeight}px) translate(-50%,-100%)`; });
}
$('enLigne').onclick = () => { coin(1); ENLIGNE.ouvrir(); };
ENLIGNE.brancher({
  va, bulle, canard: canardChoisi, format: () => reg.format, portrait: copie, ecran: () => ecran, mode: () => mode, lancer: demarrerEnLigne,
  choisirEnLigne: c => { mode = 'ligne'; net = null; sim = null; places = MODES.ligne(); places[0].type = FICHES[c.favori] ? c.favori : 'pixel'; places[0].niveau = c.niveau; coulPref[places[0].type] = c.couleur; actif = 0; va('choix'); },
  oublier: () => { net = null; sim = null; },
  finir: o => { if (ecran === 'jeu') { if (enPause) pause(false); resultat(o.lache, o.gain); } },
});
window.CCC = { net: () => net, sim: () => sim, etat: () => ecran };
requestAnimationFrame(image);
})();
