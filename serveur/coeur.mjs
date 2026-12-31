/* CŒUR DU SERVEUR : comptes, file d'attente publique et combats arbitrés.
   Ne dépend d'aucun hébergeur : local.mjs et cloudflare.mjs ne font que le brancher.
   Données gardées par compte : pseudo, empreintes du mot de passe et du code de secours, scores, canards.
   Ni e-mail, ni adresse IP, ni date. L'adresse IP sert seulement, en mémoire et quelques minutes, à freiner les abus. */
import COMBAT from '../combat.js';
import PROGRESSION from '../progression.js';

const enc = new TextEncoder();
const hexa = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const alea = n => hexa(crypto.getRandomValues(new Uint8Array(n)));
const sha = async t => hexa(await crypto.subtle.digest('SHA-256', enc.encode(t)));
// PBKDF2-SHA256, 6 passes de 100 000 tours enchaînées (certains hébergeurs plafonnent une passe à 100 000)
async function empreinte(secret, sel) {
  let m = enc.encode(secret.normalize('NFKC'));
  for (let i = 0; i < 6; i++) { const k = await crypto.subtle.importKey('raw', m, 'PBKDF2', false, ['deriveBits']); m = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(sel + ':' + i), iterations: 100000 }, k, 256)); }
  return hexa(m);
}
const pareil = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

// --- Pseudos
const PSEUDO = /^[A-Za-zÀ-ÖØ-öø-ÿ0-9_-]{3,14}$/;
export const clePseudo = p => p.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// À compléter selon vos besoins. Le chiffre 1 vaut i, 3 vaut e, etc.
const INTERDITS = ['merde', 'putain', 'connard', 'connass', 'salope', 'salaud', 'encul', 'bitch', 'fuck', 'shit', 'nazi', 'hitler', 'porn', 'penis', 'vagin', 'niquer', 'niquet', 'batard', 'tapette', 'pedophil', 'negre', 'nigger', 'nigga', 'suicid', 'violeur', 'admin', 'moderateur', 'epitech'];
export function pseudoPropre(p) {
  const l = clePseudo(p).replace(/[0134578@$]/g, c => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b' })[c] || c).replace(/[^a-z]/g, ''), c = l.replace(/(.)\1+/g, '$1');
  return !INTERDITS.some(m => l.includes(m) || c.includes(m.replace(/(.)\1+/g, '$1')));
}

class Refus extends Error {}
const FORMATS = { '1v1': 2, '2v2': 4 }, IMPORTANTS = new Set(['ko', 'fin', 'compte', 'retour']), DUREE_MAX = 60 * 60 * 5;
const LIBRES = Object.keys(COMBAT.FICHES).filter(c => !COMBAT.FICHES[c].aDebloquer);

export class Serveur {
  // sql(requete, ...valeurs) renvoie un tableau de lignes
  constructor({ sql, maintenant = () => Date.now() }) {
    this.sql = sql; this.maintenant = maintenant; this.clients = new Set(); this.file = { '1v1': [], '2v2': [] }; this.matchs = new Set(); this.compteurs = new Map(); this.calculs = 0; this.attente = []; this.boucle = null; this.menage = null;
    sql(`CREATE TABLE IF NOT EXISTS comptes (cle TEXT PRIMARY KEY, pseudo TEXT NOT NULL, sel TEXT NOT NULL, mdp TEXT NOT NULL, secours TEXT NOT NULL, victoires INTEGER NOT NULL DEFAULT 0, combats INTEGER NOT NULL DEFAULT 0, ejections INTEGER NOT NULL DEFAULT 0, favori TEXT NOT NULL DEFAULT 'pixel', canards TEXT NOT NULL DEFAULT '[]', xp INTEGER NOT NULL DEFAULT 0, couleur INTEGER NOT NULL DEFAULT 0)`);
    for (const c of ['xp', 'couleur']) if (!sql('PRAGMA table_info(comptes)').some(x => x.name === c)) sql(`ALTER TABLE comptes ADD COLUMN ${c} INTEGER NOT NULL DEFAULT 0`);
    sql(`CREATE TABLE IF NOT EXISTS sessions (jeton TEXT PRIMARY KEY, cle TEXT NOT NULL, fin INTEGER NOT NULL)`);
  }
  compte(cle) { return this.sql('SELECT * FROM comptes WHERE cle = ?', cle)[0]; }
  connecter(prise, adresse = '') {
    const ip = adresse.includes(':') ? adresse.split(':').slice(0, 4).join(':') : adresse, c = new Client(this, prise, ip); let n = 0; for (const x of this.clients) if (x.ip === ip) n++;
    if (n >= 60 || this.clients.size >= 300) { c.ouvert = false; prise.fermer(); return c; }
    this.clients.add(c);
    // ménage : visiteurs jamais connectés, joueurs inactifs, vieux compteurs
    if (!this.menage) this.menage = setInterval(() => { const m = this.maintenant(); for (const [k, v] of this.compteurs) if (v.fin < m) this.compteurs.delete(k); for (const x of this.clients) if (!x.match && m - x.actif > (x.cle ? 45 : 10) * 60e3) { x.prise.fermer(); x.parti(); } if (!this.clients.size) { clearInterval(this.menage); this.menage = null; } }, 30000);
    return c;
  }
  // au plus max fois par période ; ajouter = 0 pour seulement vérifier
  quota(cle, max, minutes, ajouter = 1) { const m = this.maintenant(); let q = this.compteurs.get(cle); if (!q || q.fin < m) this.compteurs.set(cle, q = { n: 0, fin: m + minutes * 60e3 }); if (q.n >= max) throw new Refus(`Trop d’essais. Réessaie dans ${Math.ceil((q.fin - m) / 60e3)} min.`); q.n += ajouter; }
  // les calculs de mot de passe sont lents exprès : on limite qui peut en demander
  async calculer(c, f) { if (++c.essais > 25) { c.prise.fermer(); c.parti(); throw new Refus('Trop d’essais.'); } this.quota('ip ' + c.ip, 150, 10); if (this.attente.length >= 80) throw new Refus('Beaucoup de monde se connecte. Réessaie dans quelques secondes.');
    // toute une classe peut arriver en même temps : chacun son tour, deux calculs à la fois
    if (this.calculs >= 2) await new Promise(ok => this.attente.push(ok)); else this.calculs++;
    try { if (!c.ouvert) throw new Refus('Déconnecté.'); return await f(); } finally { const s = this.attente.shift(); if (s) s(); else this.calculs--; } }
  enLigne() { let n = 0; for (const c of this.clients) if (c.cle) n++; return n; }

  // 5 erreurs par pseudo et par adresse, 60 par pseudo toutes adresses confondues : un inconnu ne peut pas bloquer facilement le compte d'un autre
  freiner(c, cle) { this.quota('mdp ' + cle + ' ' + c.ip, 5, 5, 0); this.quota('mdp ' + cle, 60, 30, 0); }
  rate(c, cle) { for (const [k, d] of [['mdp ' + cle + ' ' + c.ip, 5], ['mdp ' + cle, 30]]) try { this.quota(k, 1e9, d); } catch (e) { /* jamais */ } }
  oublier(c, cle) { this.compteurs.delete('mdp ' + cle + ' ' + c.ip); }

  chercher(format) {
    const f = this.file[format], n = FORMATS[format];
    while (f.length >= n) this.matchs.add(new Match(this, format, f.splice(0, n)));
    f.forEach(c => c.envoyer({ t: 'file', attente: f.length, besoin: n, enLigne: this.enLigne() }));
    this.tourner();
  }
  tourner() {
    if (this.boucle || !this.matchs.size) return;
    let av = this.maintenant(), reste = 0;
    this.boucle = setInterval(() => {
      const m = this.maintenant(); reste = Math.min(reste + (m - av) * .06, 15); av = m;
      while (reste >= 1) { reste--; for (const x of this.matchs) { try { x.tour(); } catch (e) { console.error(e); x.annuler(); } } }
      if (!this.matchs.size) { clearInterval(this.boucle); this.boucle = null; }
    }, 8);
  }
}

class Client {
  constructor(s, prise, ip) { Object.assign(this, { s, prise, ip, essais: 0, actif: s.maintenant(), cle: null, match: null, format: null, occupe: false, debit: 0, fenetre: 0, ouvert: true }); }
  envoyer(o) { if (this.ouvert) this.prise.envoyer(typeof o === 'string' ? o : JSON.stringify(o)); }
  async message(txt) {
    const m = this.s.maintenant(); if (m - this.fenetre > 1000) { this.fenetre = m; this.debit = 0; }
    if (++this.debit > 150 || typeof txt !== 'string' || txt.length > 2000) { this.prise.fermer(); return this.parti(); }
    let o; try { o = JSON.parse(txt); } catch (e) { return; }
    if (!o || typeof o !== 'object') return;
    if (o.t === 'e') { if (this.match) this.match.recevoir(this, o); return; }
    const f = Object.hasOwn(ACTIONS, o.t) && ACTIONS[o.t]; if (!f) return;
    if (this.occupe) return; if (o.t !== 'ping') this.actif = m;
    this.occupe = true;
    try { await f(this, o); } catch (e) { if (e instanceof Refus) this.envoyer({ t: 'refus', sur: o.t, msg: e.message }); else { console.error(e); this.envoyer({ t: 'refus', sur: o.t, msg: 'Le serveur a eu un problème. Réessaie.' }); } }
    this.occupe = false;
  }
  quitterFile() { if (this.format) { const f = this.s.file[this.format], i = f.indexOf(this); if (i >= 0) f.splice(i, 1); const g = this.format; this.format = null; this.s.chercher(g); } }
  parti() { if (!this.ouvert) return; this.ouvert = false; this.quitterFile(); if (this.match) this.match.abandon(this); this.s.clients.delete(this); }
  async ouvrir(cle, plus) {
    for (const c of this.s.clients) if (c !== this && c.cle === cle) { c.envoyer({ t: 'remplace' }); c.prise.fermer(); c.parti(); }
    if (!this.ouvert) return;
    this.cle = cle; const jeton = alea(24), m = this.s.maintenant();
    this.s.sql('DELETE FROM sessions WHERE fin < ? OR cle = ?', m, cle); this.s.sql('INSERT INTO sessions (jeton, cle, fin) VALUES (?, ?, ?)', await sha(jeton), cle, m + 12 * 3600e3);
    this.envoyer(Object.assign({ t: 'compte', version: COMBAT.VERSION, jeton }, this.fiche(), plus));
  }
  fiche() { const c = this.s.compte(this.cle); return { pseudo: c.pseudo, victoires: c.victoires, combats: c.combats, ejections: c.ejections, favori: c.favori, couleur: c.couleur, xp: c.xp, ...PROGRESSION.niveau(c.xp), canards: [...new Set([...LIBRES, ...JSON.parse(c.canards)])] }; }
}

const texte = v => typeof v === 'string' ? v : '';
const FAIBLES = new Set(['password', 'password1', 'motdepasse', 'azertyui', 'azertyuiop', 'qwertyui', 'qwertyuiop', 'iloveyou', 'jetaime1', '123456789', '12345678', '1234567890', '87654321', 'azerty123', 'qwerty123', 'coincoin', 'coin-coin', 'canard123']);
function verifMdp(m) { if (FAIBLES.has(m.toLowerCase()) || /^(.)\1*$/.test(m)) throw new Refus('Ce mot de passe est trop facile à deviner.'); if (m.length < 8) throw new Refus('Le mot de passe doit avoir au moins 8 caractères.'); if (m.length > 100) throw new Refus('Ce mot de passe est trop long (100 caractères maximum).'); }
const nouveauCode = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(12)); return [...r].map((x, i) => (i && i % 4 === 0 ? '-' : '') + A[x % 32]).join(''); };
const codeNu = c => c.toUpperCase().replace(/[^A-Z0-9]/g, '');
const ACTIONS = {
  async creer(c, o) {
    if (c.cle) throw new Refus('Tu es déjà connecté.');
    const p = texte(o.pseudo).trim(), mdp = texte(o.mdp), s = c.s;
    if (!PSEUDO.test(p)) throw new Refus('Le pseudo doit avoir 3 à 14 caractères : lettres, chiffres, - ou _.');
    if (!pseudoPropre(p)) throw new Refus('Ce pseudo n’est pas autorisé. Choisis-en un autre.');
    verifMdp(mdp); const cle = clePseudo(p); if (clePseudo(mdp) === cle) throw new Refus('Le mot de passe doit être différent du pseudo.');
    if (s.compte(cle)) throw new Refus('Ce pseudo est déjà pris. Si c’est le tien, connecte-toi.');
    s.quota('creer ' + c.ip, 60, 60);
    const sel = alea(16), code = nouveauCode(), [h, hs] = await s.calculer(c, async () => [await empreinte(mdp, sel), await empreinte(codeNu(code), sel + 'secours')]);
    if (!s.sql('INSERT INTO comptes (cle, pseudo, sel, mdp, secours) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING RETURNING cle', cle, p, sel, h, hs).length) throw new Refus('Ce pseudo vient d’être pris. Choisis-en un autre.');
    await c.ouvrir(cle, { secours: code });
  },
  async entrer(c, o) {
    if (c.cle) throw new Refus('Tu es déjà connecté.');
    const cle = clePseudo(texte(o.pseudo).trim()).slice(0, 40), mdp = texte(o.mdp).slice(0, 200); c.s.freiner(c, cle);
    const x = c.s.compte(cle), h = await c.s.calculer(c, () => empreinte(mdp, x ? x.sel : 'personne'));
    if (!x || !pareil(h, x.mdp)) { c.s.rate(c, cle); throw new Refus('Pseudo ou mot de passe incorrect.'); }
    c.s.oublier(c, cle); await c.ouvrir(cle);
  },
  async secours(c, o) {
    if (c.cle) throw new Refus('Tu es déjà connecté.');
    const cle = clePseudo(texte(o.pseudo).trim()).slice(0, 40), mdp = texte(o.mdp); c.s.freiner(c, cle); verifMdp(mdp);
    const x = c.s.compte(cle), h = await c.s.calculer(c, () => empreinte(codeNu(texte(o.code)).slice(0, 40), (x ? x.sel : 'personne') + 'secours'));
    if (!x || !pareil(h, x.secours)) { c.s.rate(c, cle); throw new Refus('Pseudo ou code de secours incorrect.'); }
    const sel = alea(16), code = nouveauCode(); c.s.oublier(c, cle); const [n1, n2] = await c.s.calculer(c, async () => [await empreinte(mdp, sel), await empreinte(codeNu(code), sel + 'secours')]);
    // l'ancien code doit encore être valable au moment d'écrire : il ne sert qu'une fois
    if (!c.s.sql('UPDATE comptes SET sel = ?, mdp = ?, secours = ? WHERE cle = ? AND secours = ? RETURNING cle', sel, n1, n2, cle, h).length) throw new Refus('Ce code de secours vient d’être utilisé.'); await c.ouvrir(cle, { secours: code });
  },
  async jeton(c, o) { if (c.cle) return; c.s.quota('jeton ' + c.ip, 300, 10); const l = c.s.sql('SELECT cle FROM sessions WHERE jeton = ? AND fin > ?', await sha(texte(o.jeton)), c.s.maintenant())[0]; if (!l || !c.s.compte(l.cle)) { c.envoyer({ t: 'perime' }); return; } await c.ouvrir(l.cle); },
  async sortir(c) { if (!c.cle || c.match) return; c.quitterFile(); c.s.sql('DELETE FROM sessions WHERE cle = ?', c.cle); c.cle = null; c.envoyer({ t: 'sorti' }); },
  async supprimer(c, o) {
    if (!c.cle || c.match) return; c.s.freiner(c, c.cle); const x = c.s.compte(c.cle); if (!pareil(await c.s.calculer(c, () => empreinte(texte(o.mdp).slice(0, 200), x.sel)), x.mdp)) { c.s.rate(c, c.cle); throw new Refus('Mot de passe incorrect : le compte n’a pas été supprimé.'); }
    c.quitterFile(); c.s.sql('DELETE FROM sessions WHERE cle = ?', c.cle); c.s.sql('DELETE FROM comptes WHERE cle = ?', c.cle); c.cle = null; c.envoyer({ t: 'sorti', supprime: 1 });
  },
  async chercher(c, o) {
    if (!c.cle) throw new Refus('Connecte-toi d’abord.'); if (c.match || c.format) return;
    if (!Object.hasOwn(FORMATS, texte(o.format))) throw new Refus('Ce format n’existe pas.');
    const x = c.fiche(); if (!x.canards.includes(o.canard) || !Object.hasOwn(COMBAT.FICHES, o.canard)) throw new Refus('Tu n’as pas encore débloqué ce canard.');
    const coul = [0, 1, 2].includes(o.couleur) ? o.couleur : 0; c.s.sql('UPDATE comptes SET favori = ?, couleur = ? WHERE cle = ?', o.canard, coul, c.cle); c.canard = o.canard; c.couleur = coul; c.format = o.format; c.s.file[o.format].push(c); c.s.chercher(o.format);
  },
  async annuler(c) { c.quitterFile(); c.envoyer({ t: 'annule' }); },
  async quitter(c) { if (c.match) c.match.abandon(c); },
  async ping(c) { c.envoyer({ t: 'pong', enLigne: c.s.enLigne() }); },
};

class Match {
  constructor(s, format, clients) {
    this.s = s; this.format = format; this.bruits = []; this.abandons = new Set();
    this.j = clients.map((c, i) => { c.format = null; c.match = this; return { c, cle: c.cle, eq: i % 2, touches: new Map(), k: 0, recu: 0, vu: 0 }; });
    const joueurs = this.j.map(x => ({ type: x.c.canard, equipe: x.eq })), graine = crypto.getRandomValues(new Uint32Array(1))[0];
    const A = Object.keys(COMBAT.ARENES), arene = A[graine % A.length], prises = new Set();
    this.sim = COMBAT.creer({ joueurs, graine, arene, vies: 3, compte: 241 });
    // deux canards identiques n'ont jamais la même couleur tant qu'il en reste une de libre
    const fiches = this.j.map(x => { const q = x.c.fiche(); let k = x.c.couleur; for (let i = 0; i < 3 && prises.has(x.c.canard + k); i++) k = (k + 1) % 3; prises.add(x.c.canard + k); return { pseudo: q.pseudo, niveau: q.niveau, couleur: k }; });
    this.j.forEach((x, i) => x.c.envoyer({ t: 'match', moi: i, format, graine, arene, compte: 241, vies: 3, joueurs: joueurs.map((q, k) => ({ ...q, ...fiches[k] })) }));
  }
  // o.n = premier tour concerné, o.k = touches de chaque tour
  recevoir(c, o) {
    const x = this.j.find(q => q.c === c), n = this.sim.n; if (!x || !Number.isInteger(o.n) || !Array.isArray(o.k) || o.k.length > 30) return;
    o.k.forEach((k, i) => { const t = o.n + i; if (Number.isInteger(k) && k >= 0 && k < 512 && t < n + 90) { if (t >= n) x.touches.set(t, k); else if (t > (x.dernier ?? -1)) { x.k = k; x.dernier = t; } x.recu = Math.max(x.recu, t); } }); x.vu = n;
  }
  tour() {
    const s = this.sim, n = s.n;
    for (const x of this.j) { if (x.touches.has(n)) { x.k = x.touches.get(n); x.dernier = n; x.touches.delete(n); } if (!x.parti && n - x.vu > 900) this.abandon(x.c); }
    COMBAT.tick(s, this.j.map(x => x.parti ? 0 : x.k));
    for (const e of s.ev) if (IMPORTANTS.has(e.e)) this.bruits.push(Object.assign({}, e));
    if (n > DUREE_MAX && !s.fini) { const p = [0, 1].map(q => s.f.filter(f => f.eq === q).reduce((a, f) => a + f.vies * 1000 - f.dmg, 0)); s.fini = 1; s.gagnant = p[0] === p[1] ? -1 : p[0] > p[1] ? 0 : 1; this.bruits.push({ e: 'fin' }); }
    if (s.n % 2 === 0 || this.bruits.length) {
      const corps = '"e":' + JSON.stringify(COMBAT.photo(s)) + (this.bruits.length ? ',"v":' + JSON.stringify(this.bruits) : '') + '}'; this.bruits = [];
      for (const x of this.j) if (!x.parti) x.c.envoyer(`{"t":"s","m":${x.recu - s.n},` + corps);
    }
    if (s.fini > 80) this.terminer();
  }
  abandon(c) {
    const x = this.j.find(q => q.c === c); if (!x || x.parti) return; x.parti = true; c.match = null; const f = this.sim.f[this.j.indexOf(x)];
    if (!this.sim.fini) { x.lache = true; Object.assign(f, { vies: 0, etat: 'elimine', y: 40, vx: 0, vy: 0, rx: 0, ry: 0 }); this.sauver(x, false); }
    c.envoyer({ t: 'quitte' }); if (this.j.every(q => q.parti)) this.s.matchs.delete(this);
  }
  sauver(x, gagne) { const f = this.sim.f[this.j.indexOf(x)]; if (x.sauve) return; x.sauve = true; const P = PROGRESSION.POINTS; // rien pour un abandon ni pour un combat expédié
    x.gain = x.lache || this.sim.n < 1200 ? 0 : (gagne && (f.ko > 0 || !this.j.some(q => q.lache)) ? P.victoire : P.participation) + Math.min(5, f.ko) * P.ejection;
    this.s.sql('UPDATE comptes SET victoires = victoires + ?, combats = combats + 1, ejections = ejections + ?, xp = xp + ? WHERE cle = ?', gagne ? 1 : 0, f.ko, x.gain, x.cle); }
  terminer() {
    this.s.matchs.delete(this); const s = this.sim;
    for (const x of this.j) { const g = s.gagnant === x.eq && s.n > 900; this.sauver(x, g && !x.lache); }
    for (const x of this.j) if (!x.parti) { x.c.match = null; x.c.envoyer(Object.assign({ t: 'fin', gain: x.gain, gagnant: s.gagnant, ko: s.f.map(f => f.ko), lache: this.j.map(q => !!q.lache) }, { compte: x.c.fiche() })); }
  }
  annuler() { this.s.matchs.delete(this); for (const x of this.j) if (!x.parti) { x.c.match = null; x.c.envoyer({ t: 'quitte', msg: 'Le combat a été interrompu par un problème du serveur.' }); } }
}
