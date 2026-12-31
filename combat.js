/* COMBAT : la simulation pure (aucun affichage, aucun hasard externe).
   Même état + mêmes touches = même résultat : c'est ce qui permettra le jeu en ligne.
   60 images par seconde. 1 unité = environ la moitié d'un canard. */
(function (root) {
'use strict';

// Touches, sous forme de bits
const T = { G: 1, D: 2, H: 4, B: 8, SAUT: 16, ATT: 32, SPE: 64, SMASH: 128, BOUCLIER: 256 };

/* ARÈNES. bouge : plateforme mobile (ax, ay amplitude, per durée en images, ph décalage) */
const ARENES = {
  table: { nom: 'La table du coding club', sol: { x0: -9, x1: 9, y: 0, bas: -2.2 }, mort: { x: 19, haut: 16, bas: -9 }, departs: [[-5, 0], [5, 0], [-2, 0], [2, 0]],
    plateformes: [{ x0: -7.2, x1: -3.2, y: 2.7 }, { x0: 3.2, x1: 7.2, y: 2.7 }, { x0: -2, x1: 2, y: 5.3 }] },
  serveurs: { nom: 'La salle des serveurs', sol: { x0: -6, x1: 6, y: 0, bas: -2.2 }, mort: { x: 18.5, haut: 16, bas: -9 }, departs: [[-4, 0], [4, 0], [-1.5, 0], [1.5, 0]],
    plateformes: [{ x0: -11.2, x1: -7.6, y: 2, bouge: { ax: 0, ay: 2.2, per: 420, ph: 0 } }, { x0: 7.6, x1: 11.2, y: 2, bouge: { ax: 0, ay: 2.2, per: 420, ph: Math.PI } }, { x0: -1.7, x1: 1.7, y: 4.4, bouge: { ax: 3.6, ay: 0, per: 600, ph: 0 } }] },
  toit: { nom: 'Le campus de Nancy', sol: { x0: -12, x1: 12, y: 0, bas: -2.2 }, mort: { x: 22, haut: 17, bas: -9 }, departs: [[-7, 0], [7, 0], [-3, 0], [3, 0]],
    plateformes: [{ x0: -10.5, x1: -7, y: 2.5 }, { x0: -5.4, x1: -1.6, y: 4.7 }, { x0: 1, x1: 4.6, y: 2.7 }, { x0: 6.6, x1: 10.4, y: 5.2 }] },
};
// L'arène à l'image n : les plateformes mobiles sont une simple fonction du temps, donc identiques partout
function arene(s, n = s.n) {
  const A = ARENES[s.arene]; if (!A.plateformes.some(p => p.bouge)) return A;
  const en = (p, t) => { const k = Math.sin(t / p.bouge.per * Math.PI * 2 + p.bouge.ph); return [p.bouge.ax * k, p.bouge.ay * k]; };
  return Object.assign({}, A, { plateformes: A.plateformes.map(p => { if (!p.bouge) return p; const [x, y] = en(p, n), [u, v] = en(p, n - 1); return { x0: p.x0 + x, x1: p.x1 + x, y: p.y + y, dx: x - u, avant: p.y + v }; }) });
}

/* Zone de frappe : f0-f1 images actives, x/y centre (x vers l'avant), r rayon,
   d dégâts, a angle, b recul de base, k croissance du recul */
const z = (f0, f1, x, y, r, d, a, b, k, plus) => Object.assign({ f0, f1, x, y, r, d, a, b, k }, plus);

// Coups communs à tous les canards. Une fiche peut remplacer n'importe lequel.
const COUPS = {
  jab:    { t: 17, pose: 'bec', z: [z(3, 5, 1.0, .95, .55, 4, 60, 20, 30)] },
  cote:   { t: 27, pose: 'pied', z: [z(6, 9, 1.2, .7, .65, 9, 38, 22, 82)] },
  haut:   { t: 26, pose: 'tete', z: [z(5, 10, .25, 1.9, .75, 7, 88, 32, 88)] },
  bas:    { t: 22, pose: 'balai', z: [z(5, 8, 1.1, .3, .6, 6, 72, 34, 58)] },
  airN:   { t: 34, pose: 'vrille', z: [z(4, 18, 0, .8, 1.0, 8, 45, 20, 76)] },
  airAv:  { t: 32, pose: 'pied', z: [z(7, 11, 1.1, .8, .7, 10, 42, 24, 88)] },
  airAr:  { t: 30, pose: 'ruade', z: [z(6, 9, -1.1, .8, .7, 12, 140, 26, 96)] },
  airH:   { t: 28, pose: 'tete', z: [z(5, 10, 0, 1.9, .8, 8, 85, 24, 90)] },
  airB:   { t: 36, pose: 'pique', z: [z(10, 15, 0, -.15, .7, 12, 275, 22, 82)] },
  smashC: { t: 46, arme: 9, pose: 'belier', z: [z(14, 18, 1.3, .85, .85, 15, 40, 34, 100)] },
  smashH: { t: 44, arme: 7, pose: 'tete', z: [z(11, 17, .1, 2.0, 1.0, 14, 88, 36, 98)] },
  smashB: { t: 42, arme: 6, pose: 'vrille', z: [z(9, 12, 1.1, .4, .8, 12, 32, 34, 88), z(13, 17, -1.1, .4, .8, 12, 148, 34, 88)] },
};

/* FICHES DES CANARDS. Ajouter une édition = ajouter une fiche ici + un modèle dans canards.js */
const FICHES = {
  pixel: {
    nom: 'Pixel', couleurs: [['Bleu', '#2c86e0'], ['Menthe', '#14b886'], ['Violet', '#8a4fe8']], sous: 'Le canard d\u2019arcade', poids: 90, marche: .205, air: .15, saut: .365, saut2: .34, grav: .0152, chute: .235, sauts: 2, h: 1.8, force: 1.1, vite: .85,
    stats: [5, 2, 4], style: 'Rapide et insaisissable, mais s\u2019envole facilement',
    spe: {
      N: { nom: 'Tir de pixels', t: 28, pose: 'bec', tir: { f: 9, type: 'pixel', x: 1.1, y: 1, vx: .34, vy: 0, vie: 42, r: .32, d: 5, a: 45, b: 12, k: 30 } },
      C: { nom: 'Charge pixel', t: 38, pose: 'fonce', z: [z(9, 20, .5, .8, .8, 9, 50, 32, 66)], pousse: [8, 20, .42, 0], fantome: [8, 20] },
      H: { nom: 'Téléportation', t: 34, pose: 'vrille', teleport: { f: 10, dist: 5.4 }, inv: [8, 18], chuteLibre: true, z: [z(19, 23, 0, .8, 1.1, 7, 80, 30, 60)] },
      B: { nom: 'Disparition', t: 24, pose: 'salut', invisible: { f: 10, duree: 200 } },
    },
  },
  kubik: {
    nom: 'Kubik', couleurs: [['Bleu', '#2c86e0'], ['Graphite', '#4a5162'], ['Rouge', '#d2364a']], sous: 'Le canard en cubes', poids: 108, marche: .145, air: .115, saut: .335, saut2: .31, grav: .0162, chute: .27, sauts: 2, h: 1.9, force: 1, vite: 1.16,
    stats: [2, 5, 3], style: 'Lent, mais chaque coup compte double',
    spe: {
      N: { nom: 'Lancer de bloc', t: 40, pose: 'lance', tir: { f: 15, type: 'bloc', x: .7, y: 1.7, vx: .21, vy: .2, g: .0125, vie: 110, r: .5, d: 10, a: 50, b: 26, k: 62 } },
      C: { nom: 'Coup de bélier', t: 50, pose: 'belier', z: [z(15, 29, .9, .85, .85, 13, 42, 36, 80)], pousse: [14, 28, .33, 0], armure: [8, 28] },
      H: { nom: 'Pilier', t: 46, pose: 'salut', z: [z(6, 12, 0, .1, 1.0, 9, 80, 38, 66)], elan: { f: 6, vy: .47 }, pilier: 6, chuteLibre: true },
      B: { nom: 'Bloc à retardement', t: 34, pose: 'pose', tir: { f: 12, type: 'bombe', x: .9, y: .5, vx: .03, vy: .06, g: .014, vie: 110, r: .45, explose: 1.9, d: 16, a: 65, b: 40, k: 78, max: 1 } },
    },
  },
  turbo: {
    nom: 'Turbo Noël', couleurs: [['Bleu', '#0a4fe0'], ['Or', '#d99a1c'], ['Vert', '#0c9a5b']], sous: 'Le canard du Christmas Camp', poids: 100, marche: .17, air: .135, saut: .35, saut2: .33, grav: .0148, chute: .24, sauts: 2, h: 1.9, force: 1, vite: 1,
    stats: [3, 3, 5], style: 'Équilibré, dangereux à distance',
    spe: {
      N: { nom: 'Laser de visière', t: 32, pose: 'bec', tir: { f: 11, type: 'laser', x: 1.2, y: 1.5, vx: .62, vy: 0, vie: 26, r: .22, d: 6, a: 30, b: 14, k: 26 } },
      C: { nom: 'Glissade en luge', t: 48, pose: 'luge', z: [z(8, 34, .6, .5, .8, 9, 60, 36, 60)], pousse: [7, 34, .3, null], luge: true },
      H: { nom: 'Jetpack', t: 52, pose: 'salut', jet: [6, 36, .235], z: [z(7, 35, 0, -.4, .65, 2, 80, 26, 12, { tous: 7 })], chuteLibre: true },
      B: { nom: 'Cadeau piégé', t: 32, pose: 'pose', tir: { f: 12, type: 'cadeau', x: .8, y: .5, vx: .02, vy: .05, g: .014, vie: 900, r: .5, piege: 30, explose: 1.5, d: 12, a: 80, b: 42, k: 66, max: 1 } },
    },
  },
};

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const approche = (v, c, p) => v < c ? Math.min(c, v + p) : Math.max(c, v - p);

function creer(opts) {
  const s = { n: 0, graine: (opts.graine || 1234) >>> 0, f: [], tirs: [], ev: [], fini: 0, compte: opts.compte === undefined ? 180 : opts.compte, vies: opts.vies || 3, idTir: 0, entrainement: !!opts.entrainement, gagnant: -1 };
  s.arene = Object.hasOwn(ARENES, opts.arene || '') ? opts.arene : 'table';
  opts.joueurs.forEach((j, i) => {
    const d = ARENES[s.arene].departs[opts.departs ? opts.departs[i] : i];
    s.f.push({
      i, type: j.type, eq: j.equipe === undefined ? i : j.equipe, x: d[0], y: d[1], vx: 0, vy: 0, rx: 0, ry: 0, dir: d[0] < 0 ? 1 : -1,
      sol: true, pl: -1, etat: 'libre', t: 0, coup: null, charge: 0, touche: {}, dmg: 0, vies: s.vies, sauts: 0, etourdi: 0, gel: 0,
      bouclier: 100, inv: 0, invisible: 0, chuteLibre: false, traverse: 0, avant: 0, bordCd: 0, rapide: false, ko: 0, infl: 0, esquiveAir: true, dernier: -1, vel: 0,
    });
  });
  return s;
}
function hasard(s) { s.graine = (Math.imul(s.graine, 1664525) + 1013904223) >>> 0; return s.graine / 4294967296; }

function lancer(s, f, nom) {
  const F = FICHES[f.type], spe = nom.length === 4 && nom.startsWith('spe') ? nom[3] : null;
  f.coup = nom; f.etat = 'coup'; f.t = 0; f.touche = {}; f.charge = 0; f.rapide = false;
  s.ev.push({ e: 'coup', i: f.i, nom });
  if (spe === 'H') { f.vy = Math.max(f.vy, 0) * .3; }
}
function donnees(f) { return f.coup.length === 4 && f.coup.startsWith('spe') ? FICHES[f.type].spe[f.coup[3]] : ((FICHES[f.type].coups || {})[f.coup] || COUPS[f.coup]); }

function lancerProjectile(s, f, d) {
  if (d.max && s.tirs.filter(p => p.de === f.i && p.type === d.type).length >= d.max) { s.ev.push({ e: 'vide', x: f.x + f.dir, y: f.y + 1 }); return; }
  s.tirs.push({ id: ++s.idTir, type: d.type, de: f.i, eq: f.eq, x: f.x + d.x * f.dir, y: f.y + d.y, vx: d.vx * f.dir, vy: d.vy, g: d.g || 0, vie: d.vie, age: 0, r: d.r, d: d.d, a: d.a, b: d.b, k: d.k, explose: d.explose || 0, piege: d.piege || 0, sol: false });
  s.ev.push({ e: 'tir', type: d.type, x: f.x + d.x * f.dir, y: f.y + d.y, dir: f.dir });
}

// Applique un coup reçu : dégâts, recul, étourdissement
function frapper(s, a, v, h, dirX, force, x, y) {
  const F = FICHES[v.type], d = h.d * force;
  if (v.etat === 'bouclier') {
    v.bouclier -= d * 2.1; v.gel = 4; if (a) a.gel = 4;
    v.rx = dirX * .07; s.ev.push({ e: 'pare', x, y, i: v.i });
    if (v.bouclier <= 0) { v.bouclier = 40; v.etat = 'brise'; v.t = 0; v.sol = false; v.pl = -1; v.vy = .22; s.ev.push({ e: 'brise', x: v.x, y: v.y + 1, i: v.i }); }
    return;
  }
  v.dmg = Math.min(999, v.dmg + d);
  const p = v.dmg;
  let kb = ((p / 10 + p * d / 20) * (200 / (F.poids + 100)) * 1.4 + 18) * h.k / 100 + h.b;
  if (v.etat === 'coup' && v.charge > 0) kb *= 1.1;
  const gel = Math.min(14, Math.floor(d / 2.6) + 3);
  v.gel = gel; if (a) a.gel = gel;
  if (a) v.dernier = a.i;
  const M = v.etat === 'coup' && v.coup ? donnees(v) : null;
  s.ev.push({ e: 'touche', x, y, d, kb, i: v.i, de: a ? a.i : -1 });
  if (M && M.armure && v.t >= M.armure[0] && v.t <= M.armure[1] && kb < 90) return;
  const ang = h.a * Math.PI / 180, vit = kb * .0046;
  // Influence du joueur : tenir une direction dévie un peu la trajectoire
  const cos = Math.cos(ang) * dirX, sin = Math.sin(ang);
  v.rx = cos * vit; v.ry = sin * vit; v.vx = 0; v.vy = 0;
  if (v.sol && v.ry < 0) v.ry = -v.ry * .8;
  if (v.ry > .02 || !v.sol) { v.sol = false; v.pl = -1; }
  v.etat = 'touche'; v.t = 0; v.etourdi = Math.floor(kb * .38) + 4; v.fort = kb > 85; v.coup = null; v.chuteLibre = false; v.rapide = false; v.infl = 1; v.esquiveAir = true;
  if (v.sauts > 1) v.sauts = 1;
}

function perdre(s, f) {
  s.ev.push({ e: 'ko', x: clamp(f.x, -17, 17), y: clamp(f.y, -7, 14), i: f.i, de: f.dernier });
  if (f.dernier >= 0 && f.dernier !== f.i) s.f[f.dernier].ko++;
  if (!s.entrainement) f.vies--;
  Object.assign(f, { vx: 0, vy: 0, rx: 0, ry: 0, dmg: 0, etat: f.vies > 0 ? 'retour' : 'elimine', t: 0, coup: null, x: 0, y: 40, sol: false, pl: -1, sauts: 0, chuteLibre: false, invisible: 0, bouclier: 100, dernier: -1, gel: 0 });
}

function poser(s, f, y, pl) {
  const dur = f.vy + f.ry < -.2;
  f.y = y; f.sol = true; f.pl = pl; f.vy = 0; f.ry = 0; f.sauts = 0; f.rapide = false; f.esquiveAir = true;
  s.ev.push({ e: 'pose', x: f.x, y, fort: dur, i: f.i });
  if (f.etat === 'coup' && f.coup.startsWith('air')) { f.etat = 'lourd'; f.t = 0; f.lag = 7; f.coup = null; }
  else if (f.chuteLibre) { f.etat = 'lourd'; f.t = 0; f.lag = 14; f.coup = null; }
  else if (f.etat === 'esquiveAir') { f.etat = 'lourd'; f.t = 0; f.lag = 8; }
  f.chuteLibre = false;
}

function tick(s, entrees) {
  s.ev.length = 0; s.n++;
  if (s.compte > 0) { s.compte--; if (s.compte % 60 === 0) s.ev.push({ e: 'compte', n: s.compte / 60 }); }
  const fige = s.compte > 0 || s.fini > 0;
  if (s.fini) s.fini++;
  for (const f of s.f) agir(s, f, fige ? 0 : entrees[f.i] | 0);
  deplacerTirs(s); collisions(s);
  if (!s.fini && !s.entrainement) {
    const eq = new Set(s.f.filter(f => f.vies > 0).map(f => f.eq));
    if (eq.size <= 1) { s.fini = 1; s.gagnant = eq.size ? [...eq][0] : -1; s.ev.push({ e: 'fin' }); }
  }
  return s;
}

function agir(s, f, k) {
  if (f.etat === 'elimine') return;
  const ARENE = arene(s), F = FICHES[f.type], neuf = k & ~f.avant, tenu = b => (k & b) !== 0, vient = b => (neuf & b) !== 0;
  const dx = (tenu(T.D) ? 1 : 0) - (tenu(T.G) ? 1 : 0), dy = (tenu(T.H) ? 1 : 0) - (tenu(T.B) ? 1 : 0);
  // mémoire courte : une touche pressée un peu trop tôt compte quand même
  if (neuf & (T.SAUT | T.ATT | T.SPE | T.SMASH)) { f.mem = neuf & (T.SAUT | T.ATT | T.SPE | T.SMASH); f.memT = 6; } else if (f.memT > 0) f.memT--; else f.mem = 0;
  f.avant = k;
  if (f.gel > 0) {
    f.gel--;
    if (f.gel === 0 && f.etat === 'touche' && f.infl) { // influence de trajectoire
      f.infl = 0; const v = Math.hypot(f.rx, f.ry), a = Math.atan2(f.ry, f.rx);
      const px = -Math.sin(a), py = Math.cos(a), i = clamp(dx * px + dy * py, -1, 1) * .28;
      f.rx = Math.cos(a + i) * v; f.ry = Math.sin(a + i) * v;
      if (f.ry > .02) { f.sol = false; f.pl = -1; }
    }
    return;
  }
  const veut = b => f.memT > 0 && (f.mem & b) !== 0, pris = () => { f.mem = 0; f.memT = 0; };
  f.t++; if (f.inv > 0) f.inv--; if (f.invisible > 0) f.invisible--; if (f.bordCd > 0) f.bordCd--; if (f.traverse > 0) f.traverse--;
  if (f.etat !== 'bouclier') f.bouclier = Math.min(100, f.bouclier + .16);
  let grav = F.grav, controle = true;

  if (f.etat === 'retour') {
    if (f.t < 60) return;
    if (f.t === 60) { f.x = f.i % 2 ? 2.5 : -2.5; f.y = 10; f.inv = 260; f.dir = f.x < 0 ? 1 : -1; s.ev.push({ e: 'retour', i: f.i, x: f.x, y: 8 }); }
    if (f.t < 95) { f.y = 10 - (f.t - 60) / 35 * 2; return; }
    if (k || f.t > 260) { f.etat = 'libre'; f.t = 0; f.inv = 100; f.sauts = 1; f.vy = 0; } else return;
  }
  if (f.etat === 'bord') {
    f.vx = f.vy = f.rx = f.ry = 0;
    if (f.t < 12) return;
    if (vient(T.SAUT) || vient(T.H)) { f.etat = 'libre'; f.vy = F.saut * 1.08; f.vx = f.dir * .06; f.sauts = 1; f.bordCd = 30; f.x -= f.dir * .15; s.ev.push({ e: 'saut', x: f.x, y: f.y, i: f.i }); pris(); }
    else if (vient(T.B) || (dx === -f.dir && neuf & (T.G | T.D))) { f.etat = 'libre'; f.sauts = 1; f.bordCd = 40; f.inv = 0; f.x -= f.dir * .3; }
    else if (dx === f.dir || vient(T.ATT) || vient(T.SPE) || vient(T.SMASH) || vient(T.BOUCLIER) || f.t > 240) { f.x = f.dir > 0 ? ARENE.sol.x0 + .7 : ARENE.sol.x1 - .7; f.y = 0; f.sol = true; f.pl = -1; f.sauts = 0; f.etat = 'lourd'; f.t = 0; f.lag = 14; f.inv = 24; if (vient(T.ATT)) { f.memT = 20; } }
    return;
  }
  if (f.etat === 'touche') {
    controle = false; const deb = f.etourdi;
    if (f.t >= deb) { if (f.sol) { f.etat = f.fort ? 'lourd' : 'libre'; f.lag = 12; if (f.fort) f.inv = Math.max(f.inv, 14); } else f.etat = 'libre'; f.t = 0; f.fort = false; }
  }
  if (f.etat === 'brise') { controle = false; if (f.t > 150) { f.etat = 'libre'; f.t = 0; } }
  if (f.etat === 'lourd') { controle = false; if (f.t >= f.lag) { f.etat = 'libre'; f.t = 0; } }
  if (f.etat === 'roulade') { controle = false; f.vx = f.t < 18 ? f.rdir * .3 : 0; if (f.t > 24) { f.etat = 'libre'; f.t = 0; } }
  if (f.etat === 'esquive') { controle = false; f.vx = 0; if (f.t > 22) { f.etat = 'libre'; f.t = 0; } }
  if (f.etat === 'esquiveAir') { controle = false; grav = f.t < 16 ? 0 : grav; if (f.t < 16) { f.vx *= .9; f.vy *= .9; } if (f.t > 26) { f.etat = 'libre'; f.t = 0; } }
  if (f.etat === 'bouclier') {
    controle = false; f.vx = approche(f.vx, 0, .02); f.bouclier -= .28;
    if (f.bouclier <= 0) { f.bouclier = 40; f.etat = 'brise'; f.t = 0; f.sol = false; f.pl = -1; f.vy = .22; s.ev.push({ e: 'brise', x: f.x, y: f.y + 1, i: f.i }); }
    else if (veut(T.SAUT)) { f.etat = 'libre'; controle = true; }
    else if (neuf & (T.G | T.D)) { f.etat = 'roulade'; f.t = 0; f.rdir = dx; f.dir = -dx || 1; f.inv = 17; s.ev.push({ e: 'esquive', x: f.x, y: f.y, i: f.i }); }
    else if (vient(T.B)) { f.etat = 'esquive'; f.t = 0; f.inv = 17; s.ev.push({ e: 'esquive', x: f.x, y: f.y, i: f.i }); }
    else if (!tenu(T.BOUCLIER) && f.t > 6) { f.etat = 'libre'; f.t = 0; }
    if (!f.sol && f.etat === 'bouclier') f.etat = 'libre';
  }
  if (f.etat === 'libre' && controle) {
    if (f.sol) {
      const run = F.marche * (f.invisible ? 1.2 : 1);
      if (dx) f.dir = dx;
      f.vx = approche(f.vx, dx * run, .022);
      if (veut(T.SMASH)) { pris(); if (dx) f.dir = dx; lancer(s, f, dy > 0 ? 'smashH' : dy < 0 ? 'smashB' : 'smashC'); }
      else if (veut(T.ATT)) { pris(); lancer(s, f, dy > 0 ? 'haut' : dy < 0 ? 'bas' : dx ? 'cote' : 'jab'); }
      else if (veut(T.SPE)) { pris(); lancer(s, f, 'spe' + (dy > 0 ? 'H' : dy < 0 ? 'B' : dx ? 'C' : 'N')); }
      else if (veut(T.SAUT)) { pris(); f.sol = false; f.pl = -1; f.vy = F.saut; f.sauts = 1; s.ev.push({ e: 'saut', x: f.x, y: f.y, i: f.i, sol: true }); }
      else if (tenu(T.BOUCLIER) && f.bouclier > 8) { f.etat = 'bouclier'; f.t = 0; }
      else if (vient(T.B) && f.pl >= 0) { f.sol = false; f.pl = -1; f.traverse = 12; f.vy = -.08; f.sauts = Math.max(f.sauts, 1); }
    } else {
      f.vx = approche(f.vx, dx * F.air, dx ? .012 : .003);
      if (!f.chuteLibre) {
        if (veut(T.SPE)) { pris(); if (dx) f.dir = dx; lancer(s, f, 'spe' + (dy > 0 ? 'H' : dy < 0 ? 'B' : dx ? 'C' : 'N')); }
        else if (veut(T.ATT | T.SMASH)) { pris(); lancer(s, f, dy > 0 ? 'airH' : dy < 0 ? 'airB' : dx ? (dx === f.dir ? 'airAv' : 'airAr') : 'airN'); }
        else if (veut(T.SAUT) && f.sauts < F.sauts) { pris(); f.sauts = Math.max(1, f.sauts) + 1; f.vy = F.saut2; f.ry = 0; f.rapide = false; if (dx) f.vx = dx * F.air; s.ev.push({ e: 'saut', x: f.x, y: f.y, i: f.i }); }
        else if (vient(T.BOUCLIER) && f.esquiveAir) { f.etat = 'esquiveAir'; f.t = 0; f.inv = 20; f.esquiveAir = false; f.vx = dx * .2; f.vy = dy * .2; s.ev.push({ e: 'esquive', x: f.x, y: f.y, i: f.i }); }
      }
      if (vient(T.B) && f.vy < .05 && !f.rapide) { f.rapide = true; f.vy = -F.chute * 1.5; }
      // relâcher tôt = petit saut
      if (f.vy > .2 && !tenu(T.SAUT) && f.sauts === 1 && !f.chuteLibre) f.vy -= .022;
    }
  }
  if (f.etat === 'coup') grav = jouerCoup(s, f, F, k, dx, dy, grav);

  // Physique
  if (!f.sol) { if (f.vy > -F.chute) f.vy = Math.max(-F.chute, f.vy - grav); }
  const rv = Math.hypot(f.rx, f.ry);
  if (rv > 0) { const dec = f.sol ? .016 : .0068, q = Math.max(0, rv - dec) / rv; f.rx *= q; f.ry *= q; }
  if (f.sol && f.pl >= 0) f.x += ARENE.plateformes[f.pl].dx || 0;
  const y0 = f.y; f.x += f.vx + f.rx; f.y += f.vy + f.ry;
  const S = ARENE.sol;
  if (f.sol) {
    const p = f.pl < 0 ? S : ARENE.plateformes[f.pl];
    if (f.x < p.x0 || f.x > p.x1) {
      if (['coup', 'bouclier', 'roulade', 'esquive', 'lourd'].includes(f.etat) && !(f.etat === 'coup' && donnees(f).pousse)) { f.x = clamp(f.x, p.x0, p.x1); f.vx = 0; }
      else { f.sol = false; f.pl = -1; f.sauts = Math.max(1, f.sauts); }
    } else f.y = p.y;
  } else {
    const vy = f.y - y0;
    // murs du plateau principal
    if (f.y < S.y - .15 && f.y + 1.2 > S.bas) { if (f.x > S.x0 - .5 && f.x < 0 && y0 < S.y - .1) { f.x = S.x0 - .5; if (f.etat === 'touche') f.rx *= -.6; } else if (f.x < S.x1 + .5 && f.x >= 0 && y0 < S.y - .1) { f.x = S.x1 + .5; if (f.etat === 'touche') f.rx *= -.6; } }
    if (vy <= 0) {
      if (y0 >= S.y - .01 && f.y <= S.y && f.x >= S.x0 && f.x <= S.x1) {
        if (f.etat === 'touche' && f.ry < -.16) { f.ry *= -.75; f.vy = 0; f.y = .01; s.ev.push({ e: 'rebond', x: f.x, y: 0 }); } else poser(s, f, S.y, -1);
      }
      else if (!f.traverse && f.etat !== 'esquiveAir') for (let i = 0; i < ARENE.plateformes.length; i++) {
        const p = ARENE.plateformes[i];
        if (y0 >= (p.avant === undefined ? p.y : p.avant) - .01 && f.y <= p.y && f.x >= p.x0 && f.x <= p.x1 && !(tenu(T.B) && f.etat === 'libre' && f.rapide)) { poser(s, f, p.y, i); break; }
      }
      // s'accrocher au bord
      if (!f.sol && !f.bordCd && (f.etat === 'libre' || (f.etat === 'coup' && f.coup.startsWith('spe') && f.t > 14)) && !tenu(T.B)) for (const c of [-1, 1]) {
        const bx = c < 0 ? S.x0 : S.x1;
        if (Math.abs(f.x - bx - c * .55) < .75 && f.y > S.y - 2.3 && f.y < S.y - .5 && !s.f.some(o => o !== f && o.etat === 'bord' && Math.sign(o.x) === c)) {
          Object.assign(f, { etat: 'bord', t: 0, x: bx + c * .5, y: S.y - 1.35, dir: -c, vx: 0, vy: 0, rx: 0, ry: 0, inv: 40, coup: null, chuteLibre: false, sauts: 1, rapide: false, esquiveAir: true });
          s.ev.push({ e: 'bord', x: bx, y: S.y, i: f.i }); break;
        }
      }
    }
  }
  const M = ARENE.mort;
  if (Math.abs(f.x) > M.x || f.y < M.bas || (f.y > M.haut && f.etat === 'touche')) perdre(s, f);
}

function jouerCoup(s, f, F, k, dx, dy, grav) {
  const C = donnees(f), smash = f.coup.startsWith('smash');
  if (smash && f.t === C.arme && (k & T.SMASH) && f.charge < 60) { f.charge++; f.t--; f.vx = approche(f.vx, 0, .02); return grav; }
  const t = f.t;
  if (f.sol && !C.pousse) f.vx = approche(f.vx, 0, .02);
  if (!f.sol && !C.pousse) f.vx = approche(f.vx, dx * F.air, dx ? .009 : .002);
  if (smash && t >= C.z[0].f0 - 4 && t < C.z[0].f0 && f.coup === 'smashC') f.vx = f.dir * .1;
  if (C.tir && t === C.tir.f) lancerProjectile(s, f, C.tir);
  if (C.pousse && t >= C.pousse[0] && t <= C.pousse[1]) { f.vx = f.dir * C.pousse[2]; if (C.pousse[3] === 0) { f.vy = 0; grav = 0; } if (C.luge && t === C.pousse[0] && !f.sol) f.vy = .13; }
  else if (C.pousse) f.vx *= .86;
  if (C.elan && t === C.elan.f) { f.sol = false; f.pl = -1; f.vy = C.elan.vy; s.ev.push({ e: 'pilier', x: f.x, y: f.y, i: f.i }); }
  if (C.jet && t >= C.jet[0] && t <= C.jet[1]) { f.sol = false; f.pl = -1; f.vy = C.jet[2]; f.vx = approche(f.vx, dx * .16, .014); grav = 0; if (t % 3 === 0) s.ev.push({ e: 'jet', x: f.x - f.dir * .3, y: f.y }); }
  if (C.inv && t === C.inv[0]) f.inv = Math.max(f.inv, C.inv[1] - C.inv[0]);
  if (C.teleport) {
    if (t < 20) { f.vx = 0; f.vy = 0; grav = 0; }
    if (t === C.teleport.f) {
      let ax = dx, ay = dy; if (!ax && !ay) ay = 1; const n = Math.hypot(ax, ay), x0 = f.x, y0 = f.y;
      s.ev.push({ e: 'teleport', x: f.x, y: f.y + .8, i: f.i });
      f.sol = false; f.pl = -1; f.x += ax / n * C.teleport.dist; f.y += ay / n * C.teleport.dist;
      const S = ARENES[s.arene].sol; if (f.x > S.x0 - .5 && f.x < S.x1 + .5 && f.y < S.y && f.y > S.bas - 1.4) { if (y0 >= -.2) f.y = .02; else f.x = x0 < 0 ? S.x0 - .5 : S.x1 + .5; }
      s.ev.push({ e: 'teleport', x: f.x, y: f.y + .8, i: f.i });
    }
  }
  if (C.invisible && t === C.invisible.f) { f.invisible = C.invisible.duree; s.ev.push({ e: 'teleport', x: f.x, y: f.y + .8, i: f.i }); }
  if (t >= Math.round(C.t * (smash ? F.vite : 1))) { f.etat = 'libre'; f.t = 0; f.coup = null; f.charge = 0; if (C.chuteLibre && !f.sol) f.chuteLibre = true; }
  return grav;
}

const distSeg = (px, py, x, y, h) => { const cy = clamp(py, y + .5, y + h - .45); return Math.hypot(px - x, py - cy); };

function collisions(s) {
  for (const a of s.f) {
    if (a.etat !== 'coup' || a.gel > 0) continue;
    const C = donnees(a), F = FICHES[a.type]; if (!C.z) continue;
    if (a.coup.startsWith('smash') && a.t <= C.arme && a.charge < 60 && a.t < C.z[0].f0) continue;
    for (const h of C.z) {
      if (a.t < h.f0 || a.t > h.f1) continue;
      const hx = a.x + h.x * a.dir, hy = a.y + h.y;
      for (const v of s.f) {
        if (v === a || v.eq === a.eq || v.inv > 0 || v.etat === 'retour' || v.etat === 'elimine') continue;
        const cle = v.i + (h.tous ? ':' + Math.floor((a.t - h.f0) / h.tous) : '');
        if (a.touche[cle]) continue;
        if (distSeg(hx, hy, v.x, v.y, FICHES[v.type].h) > h.r + .55) continue;
        a.touche[cle] = 1;
        const lat = h.x === 0 ? (Math.sign(v.x - a.x) || a.dir) : a.dir;
        frapper(s, a, v, h, lat, F.force * (1 + a.charge / 60 * .45), (hx + v.x) / 2, Math.max(hy, v.y + .3));
      }
    }
  }
}

function deplacerTirs(s) {
  const ARENE = arene(s), L = [ARENE.sol, ...ARENE.plateformes];
  for (const p of s.tirs) {
    p.age++; p.vie--;
    if (p.sol && p.pl > 0) { p.x += L[p.pl].dx || 0; p.y = L[p.pl].y + p.r; }
    if (!p.sol) {
      p.vy -= p.g; const y0 = p.y; p.x += p.vx; p.y += p.vy;
      if (p.g && p.vy < 0) for (const q of L) if (y0 - p.r >= q.y - .02 && p.y - p.r <= q.y && p.x >= q.x0 && p.x <= q.x1) {
        if (p.type === 'bloc') { p.vie = 0; s.ev.push({ e: 'casse', x: p.x, y: q.y + .3 }); } else { p.sol = true; p.pl = L.indexOf(q); p.y = q.y + p.r; p.vx = p.vy = 0; }
        break;
      }
      if (!p.g && p.y < 0 && p.y > ARENE.sol.bas && Math.abs(p.x) < ARENE.sol.x1) p.vie = 0;
    }
    if (Math.abs(p.x) > ARENE.mort.x + 2 || p.y < -9) p.vie = -9;
    const vise = v => v.eq !== p.eq && v.inv <= 0 && v.etat !== 'retour' && v.etat !== 'elimine';
    if (p.piege) { if (p.vie > 0 && p.age > p.piege && s.f.some(v => vise(v) && distSeg(p.x, p.y, v.x, v.y, 1.8) < p.r + .6)) p.vie = 0; }
    else if (!p.explose && p.vie > 0) for (const v of s.f) if (vise(v) && distSeg(p.x, p.y, v.x, v.y, FICHES[v.type].h) < p.r + .5) { frapper(s, null, v, p, Math.sign(p.vx) || 1, 1, p.x, p.y); v.dernier = p.de; p.vie = 0; if (p.type === 'bloc') s.ev.push({ e: 'casse', x: p.x, y: p.y }); break; }
    if (p.explose && p.vie <= 0 && p.vie > -9) {
      s.ev.push({ e: 'boum', x: p.x, y: p.y, r: p.explose, type: p.type });
      for (const v of s.f) if (vise(v) && distSeg(p.x, p.y, v.x, v.y, 1.8) < p.explose + .5) { frapper(s, null, v, p, Math.sign(v.x - p.x) || 1, 1, v.x, v.y + 1); v.dernier = p.de; }
      p.vie = -9;
    }
  }
  s.tirs = s.tirs.filter(p => p.vie > 0);
}

/* ORDINATEUR : lit l'état comme un joueur lit l'écran et renvoie des touches. niveau 0 à 3 (0 = immobile) */
function creerIA(niveau, graine) {
  let g = (graine || 7) >>> 0, plan = 0, duree = 0, relache = 0;
  const h = () => { g = (Math.imul(g, 1664525) + 1013904223) >>> 0; return g / 4294967296; };
  const R = [0, 26, 13, 5][niveau], agress = [0, .4, .7, .92][niveau], defense = [0, .06, .28, .55][niveau];
  return (s, i) => {
    const f = s.f[i], B = ARENES[s.arene].sol.x1;
    if (!niveau || f.etat === 'elimine') return 0;
    if (relache > 0) { relache--; return plan & (T.G | T.D); }
    if (duree > 0) { duree--; return plan; }
    const pour = (k, d, r) => { plan = k; duree = d; relache = r === undefined ? 1 : r; return k; };
    const vers = x => x > f.x + .15 ? T.D : x < f.x - .15 ? T.G : 0;
    if (f.etat === 'bord') return pour(h() < .5 ? T.SAUT | vers(0) : vers(0), 3, 6);
    if (f.etat === 'retour') return f.t > 100 ? T.B : 0;
    // retour vers l'arène
    const dehors = Math.abs(f.x) > B + .2;
    if (dehors && !f.sol) {
      if (f.chuteLibre || f.etat !== 'libre') return vers(0);
      if (f.vy < .02 && f.y < 1.5) {
        if (f.sauts < 2) return pour(vers(0) | T.SAUT, 6, 3);
        if (f.y < -.8 || Math.abs(f.x) > B + 4.5) return pour(vers(0) | T.H | T.SPE, 14, 2);
      }
      return vers(0);
    }
    let c = null, dm = 1e9;
    for (const o of s.f) if (o.eq !== f.eq && o.vies > 0 && o.etat !== 'elimine' && o.etat !== 'retour') { const d = Math.hypot(o.x - f.x, (o.y - f.y) * 1.2) + (o.invisible && niveau < 3 ? 4 : 0); if (d < dm) { dm = d; c = o; } }
    if (!c) return pour(vers(h() * 6 - 3), 14);
    if (f.etat !== 'libre') return 0;
    const dx = c.x - f.x, dy = c.y - f.y, ad = Math.abs(dx), v = vers(c.x), vise = dx > 0 ? T.D : T.G;
    // défense
    const menace = (c.etat === 'coup' && ad < 2.6 && Math.abs(dy) < 2.2) || s.tirs.some(p => p.eq !== f.eq && Math.abs(p.x - f.x) < 3 && (p.vx * (f.x - p.x) > 0) && Math.abs(p.y - f.y - 1) < 1.3);
    if (f.sol && menace && h() < defense) return pour(T.BOUCLIER, 10 + (h() * 14 | 0), 1);
    const piege = s.tirs.find(p => p.eq !== f.eq && p.explose && Math.abs(p.x - f.x) < 2 && Math.abs(p.y - f.y) < 1.5);
    if (piege && h() < defense + .2) return pour(piege.x > f.x ? T.G | T.SAUT : T.D | T.SAUT, 10, 2);
    if (h() > agress) return pour(h() < .5 ? v : h() < .3 ? T.SAUT | v : 0, R + 4);
    // l'adversaire est hors de l'arène : attendre au bord ou tirer
    if (Math.abs(c.x) > B + .6 && f.sol) { if (h() < .35) return pour(T.SPE | (Math.sign(dx) === f.dir ? 0 : 0), 2, R); return pour(vers(clamp(c.x, 1.6 - B, B - 1.6)), 6); }
    if (f.sol) {
      if (ad < 1.75 && Math.abs(dy) < 1.3) {
        const q = h(), ko = c.dmg > 85;
        if (ko && q < .55) return pour(T.SMASH | (h() < .75 ? vise : h() < .5 ? T.H : T.B), 2 + (h() * (niveau > 1 ? 14 : 30) | 0), R);
        if (q < .3) return pour(T.ATT | vise, 2, R); if (q < .5) return pour(T.ATT | T.B, 2, R); if (q < .65) return pour(T.ATT | T.H, 2, R);
        if (q < .8) return pour(T.SPE | vise, 2, R); return pour(T.ATT, 2, R);
      }
      if (ad < 1.5 && dy >= 1.3 && dy < 3.4) return pour(h() < .5 ? T.ATT | T.H : T.SMASH | T.H, 2, R);
      if (dy > 2 && ad < 5) return pour(T.SAUT | v, 12, 2);
      if (dy < -1.5 && f.pl >= 0) return pour(T.B, 2, 3);
      if (ad > 5 && h() < .3) return pour(T.SPE, 2, R + 6);
      if (ad > 3 && ad < 5 && h() < .2) return pour(T.SPE | vise, 2, R);
      if (h() < .08) return pour(T.SPE | T.B, 2, R);
      if (h() < .14) return pour(T.SAUT | v, 8, 1);
      return pour(v, 3 + (R >> 2), 0);
    }
    // en l'air
    if (ad < 1.8 && Math.abs(dy) < 1.6) return pour(T.ATT | (dy > .8 ? T.H : dy < -.9 && Math.abs(f.x) < B ? T.B : h() < .3 ? 0 : vise), 2, R >> 1);
    if (dy > 2 && f.sauts < 2 && f.vy < 0 && h() < .4) return pour(T.SAUT | v, 5, 1);
    return pour(v, 4, 0);
  };
}

/* PHOTO DE L'ÉTAT : ce que le serveur envoie aux joueurs, sous forme compacte */
const CHAMPS = ['x', 'y', 'vx', 'vy', 'rx', 'ry', 'dir', 'sol', 'pl', 'etat', 't', 'coup', 'charge', 'touche', 'dmg', 'vies', 'sauts', 'etourdi', 'gel', 'bouclier', 'inv', 'invisible', 'chuteLibre', 'traverse', 'avant', 'bordCd', 'rapide', 'ko', 'infl', 'esquiveAir', 'dernier', 'mem', 'memT', 'fort', 'lag', 'rdir'];
const CHAMPS_TIR = ['id', 'type', 'de', 'eq', 'x', 'y', 'vx', 'vy', 'g', 'vie', 'age', 'r', 'd', 'a', 'b', 'k', 'explose', 'piege', 'sol', 'pl'];
const court = v => typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1e5) / 1e5 : v === true ? 1 : v === false ? 0 : v === undefined ? null : v;
const photo = s => [s.n, s.graine, s.fini, s.compte, s.idTir, s.gagnant, s.f.map(f => CHAMPS.map(c => court(f[c]))), s.tirs.map(p => CHAMPS_TIR.map(c => court(p[c])))];
function charger(s, e) {
  [s.n, s.graine, s.fini, s.compte, s.idTir, s.gagnant] = e;
  e[6].forEach((v, i) => CHAMPS.forEach((c, k) => { s.f[i][c] = c === 'touche' ? Object.assign({}, v[k]) : v[k]; }));
  s.tirs = e[7].map(v => { const p = {}; CHAMPS_TIR.forEach((c, k) => { p[c] = v[k]; }); return p; });
  return s;
}

// À augmenter quand les règles changent : une page restée ouverte avec d'anciennes règles est invitée à se recharger
const VERSION = 5;
const API = { VERSION, T, ARENES, arene, FICHES, COUPS, creer, tick, donnees, creerIA, clamp, hasard, photo, charger };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.COMBAT = API;
})(typeof window !== 'undefined' ? window : globalThis);
