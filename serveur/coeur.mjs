/* CŒUR DU SERVEUR : comptes, file d'attente publique et combats arbitrés.
   Ne dépend d'aucun hébergeur : local.mjs et cloudflare.mjs ne font que le brancher.
   Données gardées par compte : pseudo, empreintes du mot de passe et du code de secours, scores, points de la semaine, canards.
   Ni e-mail, ni adresse IP, ni date. L'adresse IP sert seulement, en mémoire et quelques minutes, à freiner les abus. */
import COMBAT from '../combat.js';
import PROGRESSION from '../progression.js';
import IDENTITE from '../identite.js';

const enc = new TextEncoder();
const hexa = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const alea = n => hexa(crypto.getRandomValues(new Uint8Array(n)));
const sha = async t => hexa(await crypto.subtle.digest('SHA-256', enc.encode(t)));
// La page envoie une clé déjà renforcée (voir identite.js), aussi longue qu'une clé aléatoire : une empreinte salée suffit ici.
// Le serveur ne voit jamais le mot de passe, et reste léger même si toute une classe arrive en même temps.
const empreinte = (secret, sel) => sha(sel + ':' + secret);
const pareil = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

// --- Pseudos
const { PSEUDO, clePseudo } = IDENTITE;
// À compléter selon vos besoins. Le chiffre 1 vaut i, 3 vaut e, etc.
const INTERDITS = ['merde', 'putain', 'connard', 'connass', 'salope', 'salaud', 'encul', 'bitch', 'fuck', 'shit', 'nazi', 'hitler', 'porn', 'penis', 'vagin', 'niquer', 'niquet', 'batard', 'tapette', 'pedophil', 'negre', 'nigger', 'nigga', 'suicid', 'violeur', 'admin', 'moderateur', 'epitech'];
export function pseudoPropre(p) {
  const l = clePseudo(p).replace(/[0134578@$]/g, c => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b' })[c] || c).replace(/[^a-z]/g, ''), c = l.replace(/(.)\1+/g, '$1');
  return !INTERDITS.some(m => l.includes(m) || c.includes(m.replace(/(.)\1+/g, '$1')));
}

class Refus extends Error {}
const FORMATS = { '1v1': 2, '2v2': 4 }, IMPORTANTS = new Set(['ko', 'fin', 'compte', 'retour']), DUREE_MAX = 60 * 60 * 5;
const semaineDe = ms => Math.floor((ms / 864e5 + 3) / 7), PLACES = 20; // la semaine change le lundi à 0 h UTC
const LIBRES = Object.keys(COMBAT.FICHES).filter(c => !COMBAT.FICHES[c].aDebloquer);

export class Serveur {
  // sql(requete, ...valeurs) renvoie un tableau de lignes
  constructor({ sql, maintenant = () => Date.now() }) {
    this.sql = sql; this.maintenant = maintenant; this.clients = new Set(); this.file = { '1v1': [], '2v2': [] }; this.matchs = new Set(); this.salons = new Map(); this.compteurs = new Map(); this.boucle = null; this.menage = null;
    sql(`CREATE TABLE IF NOT EXISTS comptes (cle TEXT PRIMARY KEY, pseudo TEXT NOT NULL, sel TEXT NOT NULL, mdp TEXT NOT NULL, secours TEXT NOT NULL, victoires INTEGER NOT NULL DEFAULT 0, combats INTEGER NOT NULL DEFAULT 0, ejections INTEGER NOT NULL DEFAULT 0, favori TEXT NOT NULL DEFAULT 'pixel', canards TEXT NOT NULL DEFAULT '[]', xp INTEGER NOT NULL DEFAULT 0, couleur INTEGER NOT NULL DEFAULT 0, sem INTEGER NOT NULL DEFAULT 0)`);
    for (const c of ['xp', 'couleur', 'sem']) if (!sql('PRAGMA table_info(comptes)').some(x => x.name === c)) sql(`ALTER TABLE comptes ADD COLUMN ${c} INTEGER NOT NULL DEFAULT 0`);
    sql(`CREATE TABLE IF NOT EXISTS sessions (jeton TEXT PRIMARY KEY, cle TEXT NOT NULL, fin INTEGER NOT NULL)`);
    sql(`CREATE TABLE IF NOT EXISTS etat (nom TEXT PRIMARY KEY, valeur TEXT NOT NULL)`); this.liste = null; this.semaine = null; this.nouvelleSemaine();
  }
  lire(nom) { const l = this.sql('SELECT valeur FROM etat WHERE nom = ?', nom)[0]; return l ? JSON.parse(l.valeur) : null; }
  ecrire(nom, v) { this.sql('INSERT INTO etat (nom, valeur) VALUES (?, ?) ON CONFLICT (nom) DO UPDATE SET valeur = excluded.valeur', nom, JSON.stringify(v)); }
  // --- classement : chaque lundi, on garde le podium puis tout le monde repart de zéro
  nouvelleSemaine() {
    const s = semaineDe(this.maintenant()); if (s === this.semaine) return; const avant = this.lire('semaine');
    if (avant !== s) {
      const p = this.sql('SELECT cle, sem FROM comptes WHERE sem > 0 ORDER BY sem DESC, victoires DESC, cle LIMIT 3');
      if (p.length) { this.ecrire('podium', p.map(x => [x.cle, x.sem])); this.sql('UPDATE comptes SET sem = 0 WHERE sem > 0'); }
      this.ecrire('semaine', s); this.liste = null;
    }
    this.semaine = s;
  }
  // gardé en mémoire et relu seulement quand un score change : consulter le classement ne coûte rien à la base
  scores() { this.nouvelleSemaine(); return this.liste || (this.liste = this.sql('SELECT cle, pseudo, xp, sem, victoires, combats, favori, couleur FROM comptes WHERE xp > 0')); }
  tri(quoi) { return this.scores().filter(x => x[quoi] > 0).sort((a, b) => b[quoi] - a[quoi] || b.victoires - a.victoires || (a.cle < b.cle ? -1 : 1)); }
  rang(quoi, cle) { const L = this.tri(quoi), x = L.find(q => q.cle === cle); if (!x) return null; const D = L.filter(q => q[quoi] > x[quoi]), d = D.at(-1); return { rang: D.length + 1, sur: L.length, points: x[quoi], devant: d ? { pseudo: d.pseudo, ecart: d[quoi] - x[quoi] + 1 } : null }; }
  classement(cle) {
    const un = quoi => { const L = this.tri(quoi); let r = 0, p = -1; const T = L.map((x, i) => { if (x[quoi] !== p) { r = i + 1; p = x[quoi]; } return { rang: r, pseudo: x.pseudo, niveau: PROGRESSION.niveau(x.xp).niveau, canard: x.favori, couleur: x.couleur, points: x[quoi], victoires: x.victoires, combats: x.combats, moi: x.cle === cle }; }), m = T.findIndex(x => x.moi); return { joueurs: L.length, top: T.slice(0, PLACES), moi: m >= PLACES ? T[m] : null, devant: (this.rang(quoi, cle) || {}).devant || null }; };
    return { t: 'classement', semaine: un('sem'), general: un('xp'), podium: (this.lire('podium') || []).map(([c, points]) => { const x = this.compte(c); return x && { pseudo: x.pseudo, points }; }).filter(Boolean) };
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
  // un essai de connexion ou une création de compte
  essai(c) { if (++c.essais > 25) { c.prise.fermer(); c.parti(); throw new Refus('Trop d’essais.'); } this.quota('ip ' + c.ip, 150, 10); }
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
  constructor(s, prise, ip) { Object.assign(this, { s, prise, ip, essais: 0, actif: s.maintenant(), cle: null, match: null, format: null, salon: null, occupe: false, debit: 0, fenetre: 0, ouvert: true }); }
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
  quitterSalon() { if (this.salon) this.salon.sortir(this); }
  parti() { if (!this.ouvert) return; this.ouvert = false; this.quitterFile(); this.quitterSalon(); if (this.match) this.match.abandon(this); this.s.clients.delete(this); }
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
const cle256 = v => { if (typeof v !== 'string' || !/^[0-9a-f]{64}$/.test(v)) throw new Refus('Recharge la page, puis réessaie.'); return v; };
const nouveauCode = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(16)); return [...r].map((x, i) => (i && i % 4 === 0 ? '-' : '') + A[x % 32]).join(''); };
const codeNu = c => c.toUpperCase().replace(/[^A-Z0-9]/g, '');
function choisirCanard(c, o) {
  const x = c.fiche(); if (!x.canards.includes(o.canard) || !Object.hasOwn(COMBAT.FICHES, o.canard)) throw new Refus('Tu n’as pas encore débloqué ce canard.');
  const coul = [0, 1, 2].includes(o.couleur) ? o.couleur : 0; c.s.sql('UPDATE comptes SET favori = ?, couleur = ? WHERE cle = ?', o.canard, coul, c.cle); c.canard = o.canard; c.couleur = coul;
}
const ACTIONS = {
  async creer(c, o) {
    if (c.cle) throw new Refus('Tu es déjà connecté.');
    const p = texte(o.pseudo).trim(), mdp = cle256(o.mdp), s = c.s;
    if (!PSEUDO.test(p)) throw new Refus('Le pseudo doit avoir 3 à 14 caractères : lettres, chiffres, - ou _.');
    if (!pseudoPropre(p)) throw new Refus('Ce pseudo n’est pas autorisé. Choisis-en un autre.');
    const cle = clePseudo(p);
    if (s.compte(cle)) throw new Refus('Ce pseudo est déjà pris. Si c’est le tien, connecte-toi.');
    s.essai(c); s.quota('creer ' + c.ip, 60, 60);
    const sel = alea(16), code = nouveauCode(), h = await empreinte(mdp, sel), hs = await empreinte(codeNu(code), sel + 'secours');
    if (!s.sql('INSERT INTO comptes (cle, pseudo, sel, mdp, secours) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING RETURNING cle', cle, p, sel, h, hs).length) throw new Refus('Ce pseudo vient d’être pris. Choisis-en un autre.');
    await c.ouvrir(cle, { secours: code });
  },
  async entrer(c, o) {
    if (c.cle) throw new Refus('Tu es déjà connecté.');
    const cle = clePseudo(texte(o.pseudo).trim()).slice(0, 40), mdp = cle256(o.mdp); c.s.freiner(c, cle); c.s.essai(c);
    const x = c.s.compte(cle), h = await empreinte(mdp, x ? x.sel : 'personne');
    if (!x || !pareil(h, x.mdp)) { c.s.rate(c, cle); throw new Refus('Pseudo ou mot de passe incorrect.'); }
    c.s.oublier(c, cle); await c.ouvrir(cle);
  },
  async secours(c, o) {
    if (c.cle) throw new Refus('Tu es déjà connecté.');
    const cle = clePseudo(texte(o.pseudo).trim()).slice(0, 40), mdp = cle256(o.mdp); c.s.freiner(c, cle); c.s.essai(c);
    const x = c.s.compte(cle), h = await empreinte(codeNu(texte(o.code)).slice(0, 40), (x ? x.sel : 'personne') + 'secours');
    if (!x || !pareil(h, x.secours)) { c.s.rate(c, cle); throw new Refus('Pseudo ou code de secours incorrect.'); }
    const sel = alea(16), code = nouveauCode(); c.s.oublier(c, cle); const n1 = await empreinte(mdp, sel), n2 = await empreinte(codeNu(code), sel + 'secours');
    // l'ancien code doit encore être valable au moment d'écrire : il ne sert qu'une fois
    if (!c.s.sql('UPDATE comptes SET sel = ?, mdp = ?, secours = ? WHERE cle = ? AND secours = ? RETURNING cle', sel, n1, n2, cle, h).length) throw new Refus('Ce code de secours vient d’être utilisé.'); await c.ouvrir(cle, { secours: code });
  },
  async jeton(c, o) { if (c.cle) return; c.s.quota('jeton ' + c.ip, 300, 10); const l = c.s.sql('SELECT cle FROM sessions WHERE jeton = ? AND fin > ?', await sha(texte(o.jeton)), c.s.maintenant())[0]; if (!l || !c.s.compte(l.cle)) { c.envoyer({ t: 'perime' }); return; } await c.ouvrir(l.cle); },
  async sortir(c) { if (!c.cle || c.match) return; c.quitterFile(); c.quitterSalon(); c.s.sql('DELETE FROM sessions WHERE cle = ?', c.cle); c.cle = null; c.envoyer({ t: 'sorti' }); },
  async supprimer(c, o) {
    if (!c.cle || c.match) return; c.s.freiner(c, c.cle); const x = c.s.compte(c.cle); if (!pareil(await empreinte(cle256(o.mdp), x.sel), x.mdp)) { c.s.rate(c, c.cle); throw new Refus('Mot de passe incorrect : le compte n’a pas été supprimé.'); }
    c.quitterFile(); c.quitterSalon(); c.s.sql('DELETE FROM sessions WHERE cle = ?', c.cle); c.s.sql('DELETE FROM comptes WHERE cle = ?', c.cle); c.s.ecrire('podium', (c.s.lire('podium') || []).filter(q => q[0] !== c.cle)); c.s.liste = null; c.cle = null; c.envoyer({ t: 'sorti', supprime: 1 });
  },
  async chercher(c, o) {
    if (!c.cle) throw new Refus('Connecte-toi d’abord.'); if (c.match || c.format) return;
    if (!Object.hasOwn(FORMATS, texte(o.format))) throw new Refus('Ce format n’existe pas.');
    c.quitterSalon(); choisirCanard(c, o); c.format = o.format; c.s.file[o.format].push(c); c.s.chercher(o.format);
  },
  async annuler(c) { c.quitterFile(); c.envoyer({ t: 'annule' }); },
  async quitter(c) { c.quitterSalon(); if (c.match) c.match.abandon(c); },
  // --- parties privées
  async salonCreer(c, o) {
    if (!c.cle) throw new Refus('Connecte-toi d’abord.'); if (c.match || c.format) return;
    if (!Object.hasOwn(FORMATS, texte(o.format))) throw new Refus('Ce format n’existe pas.');
    c.s.quota('salon ' + c.ip, 200, 10); if (c.s.salons.size >= 150) throw new Refus('Trop de parties privées sont ouvertes. Réessaie dans un moment.');
    c.quitterSalon(); choisirCanard(c, o); new Salon(c.s, o.format, Object.hasOwn(COMBAT.ARENES, texte(o.arene)) ? o.arene : null).entrer(c);
  },
  async salonRejoindre(c, o) {
    if (!c.cle) throw new Refus('Connecte-toi d’abord.'); if (c.match || c.format) return;
    const code = texte(o.code).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10), q = 'code ' + c.ip; c.s.quota(q, 80, 10, 0);
    const x = c.s.salons.get(code); if (!x) { c.s.quota(q, 80, 10); throw new Refus('Aucune partie avec ce code. Vérifie-le avec ton ami.'); }
    if (x === c.salon) return x.dire(); if (x.j.length >= x.besoin) throw new Refus('Cette partie est déjà complète.');
    c.quitterSalon(); choisirCanard(c, o); x.entrer(c);
  },
  async salonQuitter(c) { if (!c.match) c.quitterSalon(); },
  async salonPret(c, o) { if (c.salon && !c.match) { c.pret = o.pret === true; c.salon.suite(); } },
  async salonEquipe(c) { if (c.salon && !c.match && c.salon.besoin > 2) { c.eq = 1 - c.eq; c.pret = false; c.salon.suite(); } },
  async salonCanard(c, o) { if (c.salon && !c.match) { choisirCanard(c, o); c.salon.suite(); } },
  async classement(c) { if (!c.cle) throw new Refus('Connecte-toi d’abord.'); c.envoyer(c.s.classement(c.cle)); },
  async ping(c) { c.envoyer({ t: 'pong', enLigne: c.s.enLigne() }); },
};

// Partie privée : on y entre avec un code, et on y reste entre deux combats pour la revanche
class Salon {
  constructor(s, format, arene) {
    const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let code; do code = [...crypto.getRandomValues(new Uint32Array(5))].map(x => A[x % A.length]).join(''); while (s.salons.has(code) || !pseudoPropre(code));
    Object.assign(this, { s, code, format, arene, besoin: FORMATS[format], j: [] }); s.salons.set(code, this);
  }
  entrer(c) { const n = this.j.filter(x => x.eq === 0).length; c.eq = n > this.j.length - n ? 1 : 0; c.salon = this; c.pret = this.besoin === 2; this.j.push(c); this.suite(); }
  sortir(c) { this.j = this.j.filter(x => x !== c); c.salon = null; if (!this.j.length) this.s.salons.delete(this.code); else { if (this.besoin === 2) this.j[0].eq = 0; this.dire(); } }
  dire() { const L = this.j.map(c => { const f = c.fiche(); return { pseudo: f.pseudo, niveau: f.niveau, canard: c.canard, couleur: c.couleur, eq: c.eq, pret: c.pret, occupe: !!c.match }; }); this.j.forEach((c, i) => c.envoyer({ t: 'salon', code: this.code, format: this.format, besoin: this.besoin, arene: this.arene, moi: i, joueurs: L })); }
  suite() {
    this.dire(); const E = [0, 1].map(e => this.j.filter(c => c.eq === e)), n = this.besoin / 2;
    if (E[0].length !== n || E[1].length !== n || this.j.some(c => !c.pret || c.match)) return;
    this.j.forEach(c => { c.pret = false; }); this.s.matchs.add(new Match(this.s, this.format, E[0].flatMap((c, i) => [c, E[1][i]]), this)); this.s.tourner();
  }
}

class Match {
  constructor(s, format, clients, salon = null) {
    this.salon = salon;
    this.s = s; this.format = format; this.bruits = []; this.abandons = new Set();
    this.j = clients.map((c, i) => { c.format = null; c.match = this; return { c, cle: c.cle, eq: i % 2, touches: new Map(), k: 0, recu: 0, vu: 0 }; });
    const joueurs = this.j.map(x => ({ type: x.c.canard, equipe: x.eq })), graine = crypto.getRandomValues(new Uint32Array(1))[0];
    const A = Object.keys(COMBAT.ARENES), arene = (salon && salon.arene) || A[graine % A.length], prises = new Set();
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
  sauver(x, gagne) { this.s.nouvelleSemaine(); const f = this.sim.f[this.j.indexOf(x)]; if (x.sauve) return; x.sauve = true; const P = PROGRESSION.POINTS; // rien pour un abandon ni pour un combat expédié
    x.gain = x.lache || this.sim.n < 1200 ? 0 : (gagne && (f.ko > 0 || !this.j.some(q => q.lache)) ? P.victoire : P.participation) + Math.min(5, f.ko) * P.ejection;
    if (this.salon) x.gain = Math.round(x.gain / 2); // entre amis, les points comptent pour moitié : pas de niveaux gagnés entre complices
    this.s.sql('UPDATE comptes SET victoires = victoires + ?, combats = combats + 1, ejections = ejections + ?, xp = xp + ?, sem = sem + ? WHERE cle = ?', gagne ? 1 : 0, f.ko, x.gain, x.gain, x.cle); this.s.liste = null; }
  terminer() {
    this.s.matchs.delete(this); const s = this.sim, avant = this.j.map(x => (this.s.rang('sem', x.cle) || {}).rang || 0);
    for (const x of this.j) { const g = s.gagnant === x.eq && s.n > 900; this.sauver(x, g && !x.lache); }
    for (const [i, x] of this.j.entries()) if (!x.parti) { x.c.match = null; x.c.envoyer(Object.assign({ t: 'fin', gain: x.gain, rang: Object.assign({ avant: avant[i] }, this.s.rang('sem', x.cle)), gagnant: s.gagnant, ko: s.f.map(f => f.ko), lache: this.j.map(q => !!q.lache) }, { compte: x.c.fiche() })); }
    if (this.salon && this.salon.j.length) this.salon.dire();
  }
  annuler() { this.s.matchs.delete(this); for (const x of this.j) if (!x.parti) { x.c.match = null; x.c.envoyer({ t: 'quitte', msg: 'Le combat a été interrompu par un problème du serveur.' }); } }
}
