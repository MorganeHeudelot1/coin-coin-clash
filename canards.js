/* CANARDS : modèles 3D et animations. Chaque canard = corps, tête, ailes, pattes. Avant = +x, haut = +y */
const CANARDS = (() => {
'use strict';
const { Geo, M } = RENDU;
// Couleurs relevées sur les photos des canards imprimés
const PLA = '#2c86e0', SOIE = '#0a4fe0', ORANGE = '#fb5f12', NOIR = '#17171c', BLANC = '#f4f1f4';

// Plaque découpée dans un dessin en pixels, vue de face, arêtes adoucies comme une pièce imprimée
function plaque(g, plan, u, oy, ep, col, k = .022) {
  const H = plan.length, W = plan[0].length, on = (r, c) => r >= 0 && r < H && c >= 0 && c < W && plan[r][c] === 'B', q = RENDU.hex(col), e = ep / 2;
  // coin (i,j) de la grille ; f = face avant/arrière (rentrée), sinon tranche
  const P = (i, j, s, f) => { let y = oy + (H - i) * u, z = (W / 2 - j) * u; if (f) { let dy = 0, dz = 0; for (const a of [-1, 0]) for (const b of [-1, 0]) if (on(i + a, j + b)) { dy += a ? 1 : -1; dz += b ? 1 : -1; } y += k * Math.sign(dy); z += k * Math.sign(dz); } return [s * (f ? e : e - k), y, z]; };
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (on(r, c)) {
    g.quad(P(r+1,c,1,1), P(r+1,c+1,1,1), P(r,c+1,1,1), P(r,c,1,1), q).quad(P(r+1,c+1,-1,1), P(r+1,c,-1,1), P(r,c,-1,1), P(r,c+1,-1,1), q);
    const bord = (a, b) => { const [i,j] = a, [m,n] = b; g.quad(P(i,j,1,0), P(m,n,1,0), P(m,n,-1,0), P(i,j,-1,0), q).quad(P(i,j,1,1), P(m,n,1,1), P(m,n,1,0), P(i,j,1,0), q).quad(P(i,j,-1,0), P(m,n,-1,0), P(m,n,-1,1), P(i,j,-1,1), q); };
    if (!on(r-1,c)) bord([r,c],[r,c+1]); if (!on(r+1,c)) bord([r+1,c+1],[r+1,c]); if (!on(r,c-1)) bord([r+1,c],[r,c]); if (!on(r,c+1)) bord([r,c+1],[r+1,c+1]);
  }
}

function construire(R, stl) {
  const K = {}, me = f => { const g = new Geo(); f(g); return R.maille(g); };
  const bec = (e, x, y) => g => { g.lisse = 25; g.modele(stl.becEtage, e, -x / e, -y / e, 0, ORANGE); };
  const doux = f => me(g => { g.lisse = 62; f(g); }), pied = (l, w, h) => doux(g => g.bloc(.06, h / 2, 0, l, h, w, .035, ORANGE));
  // --- PIXEL : plaque de pixels, vue de face
  { const u = .125;
    K.pixel = { corpsY: .13, tete: [0, .62], aile: [0, .5, .62], pied: [.04, .13], pas: .3, rug: .38, couches: 1, lacet: -1.02, acc: .98,
      corps: doux(g => plaque(g, ['.BBBBBBBB.', 'BBBBBBBBBB', 'BBBBBBBBBB', 'BBBBBBBBBB', 'BBBBBBBBBB', '.BBBBBBBB.'], u, 0, .52, PLA)),
      tetem: doux(g => plaque(g, ['....BB..', '...BB...', '.BBBBBB.', 'BBBBBBBB', 'BBBBBBBB', 'BBBBBBBB', 'BBBBBBBB', 'BBBBBBBB', '.BBBBBB.'], u, -.06, .56, PLA)),
      detail: me(g => { for (const s of [-1, 1]) g.bloc(.275, .56, s * .25, .06, .29, .25, .015, BLANC).bloc(.3, .54, s * .23, .05, .17, .15, .015, NOIR); }),
      becm: me(bec(.0088, .36, .27)),
      ailem: doux(g => g.bloc(0, -.14, .02, .4, .42, .13, .025, PLA).bloc(-.02, -.38, .02, .26, .16, .12, .025, PLA)), piedm: pied(.4, .24, .13) }; }
  // --- KUBIK : cubes et relief en damier
  { let q = 3; const r = () => (q = (q * 16807) % 2147483647) / 2147483647, cw = .82, ch = .7, y0 = .35;
    K.kubik = { corpsY: .16, tete: [.06, .72], aile: [-.02, .56, .46], pied: [.08, .16], pas: .22, rug: .4, couches: 1, lacet: -.82, acc: .92,
      corps: doux(g => g.bloc(0, y0, 0, .74, ch, cw, .035, PLA).bloc(-.44, .5, 0, .28, .22, .4, .035, PLA)),
      corpsD: me(g => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const h = .012 + r() * .03; if (r() < .6) g.bloc(.365, y0 + (j-1.5)*(ch-.07)/4, (i-1.5)*(cw-.07)/4, h*2+.01, (ch-.07)/4, (cw-.07)/4, .008, PLA); } }),
      tetem: doux(g => g.bloc(0, .45, 0, .92, .9, .94, .045, PLA)),
      detail: me(g => { for (const s of [-1, 1]) g.bloc(.46, .57, s * .235, .05, .23, .23, .014, NOIR); }),
      becm: me(bec(.0094, .56, .25)),
      ailem: doux(g => g.bloc(-.02, -.17, 0, .46, .46, .12, .03, PLA)), piedm: pied(.46, .36, .16) }; }
  // --- TURBO NOËL : vos pièces d'impression, sans rien ajouter
  { const e = .0207, L = f => me(g => { g.lisse = 38; f(g); }), H = [17.5, 37.8];
    K.turbo = { corpsY: 0, tete: [H[0]*e, H[1]*e], rug: .3, metal: .38, couches: 1, lacet: -.68, acc: .86, flotte: 1,
      corps: L(g => g.modele(stl.corps, e, 0, 0, 0, SOIE)),
      tetem: L(g => g.modele(stl.casque, e, ...H, 0, SOIE)),
      becm: L(g => g.modele(stl.bec, e, ...H, 0, ORANGE).modele(stl.bord, e, ...H, 0, '#dcdad6').modele(stl.bonnet, e, ...H, 0, '#d3142c')) }; }
  // --- accessoires pour les silhouettes mystère
  const acc = {
    couronne: g => { g.tour(0, 0, 0, [[.36,0],[.4,.2]], '#ffffff'); for (let i = 0; i < 6; i++) { const a = i*Math.PI/3; g.tour(Math.cos(a)*.37, .15, Math.sin(a)*.37, [[.1,0],[0,.32]], '#ffffff', 6); } },
    haut: g => g.tour(0, 0, 0, [[0,0],[.6,0],[.6,.07],[.36,.07],[.4,.75],[0,.75]], '#ffffff'),
    cornes: g => { for (const s of [-1,1]) for (let i = 0; i < 5; i++) g.boule(-.05*i, .02+.13*i, s*(.34+.09*i-.012*i*i), .15-.022*i, '#ffffff', 1, 8); },
    sorcier: g => g.tour(0, 0, 0, [[0,0],[.68,0],[.68,.06],[.36,.08],[.2,.55],[.06,.95],[0,1.05]], '#ffffff'),
    antennes: g => { for (const s of [-1,1]) g.boite(0, .22, s*.22, .05, .5, .05, '#ffffff', M.rx(s*.25)).boule(0, .5, s*.36, .13, '#ffffff'); },
    cowboy: g => g.tour(0, 0, 0, [[0,0],[.75,.12],[.75,.17],[.38,.08],[.34,.4],[.2,.46],[0,.36]], '#ffffff', 20, 1, .8),
    crete: g => { for (let i = 0; i < 6; i++) g.boite(.3-.13*i, .1+.12*Math.sin(i*.55), 0, .13, .5, .09, '#ffffff', M.rz(.1*i-.1)); },
    casqueAudio: g => { for (let i = 0; i <= 10; i++) { const a = i/10*Math.PI; g.boite(0, Math.sin(a)*.5-.35, Math.cos(a)*.5, .13, .13, .17, '#ffffff'); } for (const s of [-1,1]) g.boule(0, -.42, s*.5, .24, '#ffffff', 1, 12, 1, .5); },
    oreilles: g => { for (const s of [-1,1]) g.boule(-.05, .4, s*.2, .16, '#ffffff', 3, 10, .7, 1); },
    helice: g => { g.boule(0, 0, 0, .38, '#ffffff', .7).boite(0, .35, 0, .05, .3, .05, '#ffffff').boite(0, .5, 0, .15, .04, 1.1, '#ffffff'); },
    chef: g => { g.tour(0, 0, 0, [[.32,0],[.34,.3],[0,.3]], '#ffffff'); for (let i = 0; i < 6; i++) g.boule(Math.cos(i*1.05)*.22, .45, Math.sin(i*1.05)*.22, .23, '#ffffff', 1, 10); },
  };
  K.acc = {}; for (const k in acc) K.acc[k] = me(acc[k]);
  return K;
}

// Pose : traduit l'état du combattant en angles
function pose(f, t, A) {
  const p = { rz: 0, ry: 0, y: 0, sx: 1, sy: 1, tete: 0, tx: 0, ail: .1, ailB: 0, p1: [0,0,0], p2: [0,0,0] };
  const resp = Math.sin(t * 4 + f.i), v = Math.abs(f.vx), S = f.sol;
  p.sy = 1 + resp * .012; p.tete = resp * .03;
  if (S && v > .02) { const c = f.x * 3.1 * (f.vx > 0 ? 1 : -1) * (Math.sign(f.vx) === f.dir ? 1 : -1), a = Math.min(1, v / .15); p.p1 = [Math.sin(c)*.24*a, Math.max(0, Math.cos(c))*.16*a, Math.sin(c)*.5*a]; p.p2 = [-Math.sin(c)*.24*a, Math.max(0, -Math.cos(c))*.16*a, -Math.sin(c)*.5*a]; p.y = Math.abs(Math.sin(c))*.07*a; p.rz = -.16*a; p.tete = .12*a + Math.sin(c*2)*.06; p.ry = Math.sin(c)*.12*a; p.ail = .25*a; }
  if (!S) { const u = Math.max(-1, Math.min(1, f.vy * 4)); p.rz = u * .14; p.ail = .5 + (f.vy > 0 ? Math.sin(t * 38) * .7 : .5); p.p1 = [-.1, .02, -.5]; p.p2 = [.05, .08, -.2]; p.sy = 1 + Math.abs(u) * .07; }
  const sin = Math.sin, PI = Math.PI;
  switch (f.etat) {
    case 'bouclier': p.sy = .84; p.sx = 1.08; p.ail = -.3; p.tete = -.2; break;
    case 'brise': p.rz = sin(t*9)*.18; p.tete = sin(t*7)*.4; p.ail = -.4; break;
    case 'touche': if (f.fort || f.etourdi > 22) p.rz = f.gel ? .5 : -f.t * .27; else p.rz = .45; p.ail = 1.1 + sin(t*30)*.3; p.tete = .4; p.p1 = [.12,.1,.6]; p.p2 = [-.1,0,-.6]; if (f.gel) p.tx = sin(t*140)*.07; break;
    case 'roulade': p.rz = -f.t / 24 * 2 * PI * f.rdir * f.dir; break;
    case 'esquive': p.ry = sin(f.t/22*PI)*1.1; p.sx = .85; break;
    case 'esquiveAir': p.ry = f.t/26*PI*2; break;
    case 'bord': p.rz = .5; p.y = -.1 + resp*.03; p.ail = 1.5; p.p1 = [-.05,-.05,-.7]; p.p2 = [-.05,-.08,-.3]; break;
    case 'lourd': { const k = sin(Math.min(1, f.t/(f.lag||10))*PI); p.sy = 1-.24*k; p.sx = 1+.15*k; break; }
    case 'salutFin': p.y = Math.abs(sin(t*6))*.45; p.ail = 1.1 + sin(t*24)*.5; p.tete = .25; p.ry = sin(t*3)*.35; break;
  }
  if (f.etat === 'coup' && f.coup) {
    const C = COMBAT.donnees(f), z = C.z && C.z[0], f0 = z ? z.f0 : (C.tir ? C.tir.f : 10), f1 = z ? C.z[C.z.length-1].f1 : f0 + 6;
    const a = f.t < f0 ? -Math.sin(f.t / f0 * PI * .5) : f.t <= f1 ? 1 : Math.max(0, 1 - (f.t - f1) / Math.max(4, C.t - f1)), pre = a < 0 ? -a : 0, ap = a > 0 ? a : 0, tr = f.charge ? sin(t*90)*.04 : 0;
    const q = Math.max(0, Math.min(1, (f.t - f0 + 3) / (f1 - f0 + 6))), fort = f.coup.startsWith('smash') ? 1.5 : 1; p.tx = tr;
    switch (C.pose) {
      case 'bec': p.tx += ap*.4 - pre*.14; p.rz = -ap*.22 + pre*.12; p.tete = pre*.45 - ap*.1; break;
      case 'pied': p.rz = ap*.4 - pre*.1; p.tx += ap*.3; p.p1 = [ap*.75 - pre*.2, ap*.38, ap*.9]; p.ail = ap*1.0; break;
      case 'tete': p.tete = ap*.95 - pre*.5; p.rz = ap*.3 - pre*.25; p.y = ap*.28*fort - pre*.08; p.sy = 1 + ap*.16 - pre*.14; p.ail = -ap*.5; break;
      case 'balai': p.sy = .74; p.ry = ap*1.4; p.p1 = [ap*.62, .05, .4*ap]; break;
      case 'vrille': p.ry = q*PI*4; p.ail = 1.2; p.p1 = [.32*ap,.12*ap,.5]; p.p2 = [-.32*ap,.12*ap,-.5]; break;
      case 'ruade': p.rz = -ap*.55; p.p1 = [-ap*.72,ap*.35,-1.1*ap]; p.p2 = [-ap*.66,ap*.28,-1.1*ap]; p.tx -= ap*.2; break;
      case 'pique': p.rz = -ap*.1; p.y = pre*.15; p.sy = 1+ap*.15; p.p1 = [.05,-ap*.42,0]; p.p2 = [-.1,-ap*.42,0]; p.ail = 1.4; break;
      case 'belier': p.tx += ap*.55 - pre*.38; p.rz = -ap*.6 + pre*.35; p.tete = -ap*.2; p.ail = -.6*ap + pre; p.sx = 1 + ap*.14; break;
      case 'fonce': p.rz = -ap*.5; p.sx = 1 + ap*.35; p.sy = 1 - ap*.2; p.ail = -.5; break;
      case 'lance': p.ail = pre*2.2 - ap*.6; p.rz = pre*.3 - ap*.25; break;
      case 'pose': p.sy = 1 - .2*(pre+ap*.6); p.rz = -.25*ap; p.ail = ap*.8; break;
      case 'salut': p.ail = 1.3 + sin(t*26)*.4; p.tete = .35; p.sy = 1 + ap*.06; break;
      case 'luge': p.y = .22; p.rz = .12; p.p1 = [.35,-.05,1.2]; p.p2 = [.3,-.05,1.2]; p.ail = .3; break;
    }
  }
  return p;
}

// Dessine un canard. o : options de matière (alpha, flash, sil, trait...)
function dessiner(R, K, type, f, t, o, base) {
  const A = K[type], p = pose(f, t, A), yaw = f.lacet !== undefined ? f.lacet : (f.dir > 0 ? A.lacet : Math.PI - A.lacet);
  if (A.flotte) { // canard de bain : pas de pattes, il se dandine et donne des coups de corps
    if (f.sol && Math.abs(f.vx) > .02 && f.etat === 'libre') { p.rz = -.1 + p.ry * .8; p.y *= 1.7; }
    const c = f.etat === 'coup' && f.coup && COMBAT.donnees(f).pose; if (c === 'pied') { p.tx += p.p1[0] * .5; p.rz = p.p1[0] * .45; } if (c === 'ruade') { p.tx += p.p1[0] * .6; } if (c === 'pique') p.y += p.p1[1] * .6; if (c === 'balai') p.tx += p.p1[0] * .7;
  }
  const m0 = M.suite(base || M.t(f.x, f.y, f.z || 0), M.ry(yaw + p.ry * (f.dir > 0 ? 1 : -1)), M.t(p.tx, p.y, 0));
  const piv = A.flotte && !f.sol ? .72 : A.flotte ? .3 : .72, mc = M.suite(m0, M.t(0, piv, 0), M.rz(p.rz), M.s(p.sx, p.sy, p.sx), M.t(0, -piv, 0));
  o = Object.assign({ rug: A.rug, metal: A.metal || 0, couches: A.couches }, o);
  if (o.double) o.teinte = type === 'turbo' ? [90, .8, .8] : [12, .7, .95]; // deux canards identiques : le second est violet
  const plat = o, net = Object.assign({}, o, { rug: .36, metal: 0 }), oeil = Object.assign({}, net, { rug: .22 }); if (o.teinte) { net.teinte = oeil.teinte = null; }
  const mb = M.suite(mc, M.t(0, A.corpsY, 0)), mt = M.suite(mb, M.t(A.tete[0], A.tete[1], 0), M.rz(p.tete));
  R.dessine(A.corps, mb, o); if (A.corpsD) R.dessine(A.corpsD, mb, plat);
  R.dessine(A.tetem, mt, o); R.dessine(A.becm, mt, net); if (A.detail) R.dessine(A.detail, mt, oeil);
  if (A.ailem) for (const s of [1, -1]) R.dessine(A.ailem, M.suite(mb, M.t(A.aile[0], A.aile[1], s * A.aile[2]), M.rx(-s * (p.ail + .1))), o);
  if (A.piedm) [p.p1, p.p2].forEach((q, i) => R.dessine(A.piedm, M.suite(mc, M.t(A.pied[0] + q[0], q[1], (i ? -1 : 1) * A.pas), M.rz(q[2])), net));
  if (f.acc) R.dessine(K.acc[f.acc], M.suite(mt, M.t(0, A.acc, 0)), o);
  return mt;
}
return { construire, dessiner };
})();
