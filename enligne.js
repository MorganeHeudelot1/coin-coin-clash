/* EN LIGNE : connexion au serveur, écrans de compte et synchronisation des combats.
   Le serveur décide de tout. Pour que les touches répondent tout de suite, chaque PC calcule un peu en avance
   puis se recale sur la photo envoyée par le serveur en rejouant les dernières touches. */
const ENLIGNE = (() => {
'use strict';
const $ = i => document.getElementById(i);
let prise = null, attente = null, compte = null, jeu = null, combat = null;
const lireJeton = () => { try { return sessionStorage.getItem('ccc-jeton'); } catch (e) { return null; } }, garder = j => { try { j ? sessionStorage.setItem('ccc-jeton', j) : sessionStorage.removeItem('ccc-jeton'); } catch (e) { /* navigation privée */ } };
const dire = o => { if (prise && prise.readyState === 1) prise.send(JSON.stringify(o)); };

function connecter() {
  if (prise && prise.readyState === 1) return Promise.resolve();
  if (attente) return attente;
  return attente = new Promise((ok, non) => {
    const base = window.CCC_SERVEUR || (/^http/.test(location.protocol) ? location.origin : ''); if (!base) { attente = null; return non(new Error('hors ligne')); }
    let p; try { p = new WebSocket(base.replace(/^http/, 'ws').replace(/\/$/, '') + '/ws'); } catch (e) { attente = null; return non(e); }
    const fin = setTimeout(() => p.close(), 8000);
    p.onopen = () => { clearTimeout(fin); prise = p; attente = null; ok(); };
    p.onmessage = e => { if (p === prise) recevoir(JSON.parse(e.data)); };
    p.onclose = () => { clearTimeout(fin); if (attente && prise !== p) { attente = null; return non(new Error('fermé')); } if (prise === p) { prise = null; const jouait = combat || salon; combat = null; salon = null; const c = compte; compte = null; peindre(); if (jouait || ['attente', 'profil', 'prive', 'salon', 'classement'].includes(jeu.ecran()) || (c && jeu.mode() === 'ligne')) { jeu.va('titre'); jeu.bulle('Connexion au serveur perdue.'); } } };
  });
}
setInterval(() => dire({ t: 'ping' }), 40000);

function recevoir(o) {
  if (o.t === 's') { if (combat) combat.photo(o); return; }
  occupe(false);
  if (o.t === 'compte' && o.version !== COMBAT.VERSION) { jeu.va('titre'); jeu.bulle('Une nouvelle version du jeu est sortie. Recharge la page pour jouer en ligne.'); if (o.secours) { garder(o.jeton); $('codeS').textContent = o.secours; jeu.va('code'); } return; }
  if (o.t === 'compte') { compte = o; garder(o.jeton); peindre(); if (o.secours) { $('codeS').textContent = o.secours; $('codeOk').checked = false; $('codeSuite').disabled = true; jeu.va('code'); } else choisir(); }
  else if (o.t === 'perime') { garder(null); ouvrirCompte(); }
  else if (o.t === 'salon') { const avant = salon; salon = o; peindreSalon(avant); if (['prive', 'choix'].includes(jeu.ecran()) && !avant) { invite = null; if (location.hash) history.replaceState(null, '', location.pathname + location.search); jeu.va('salon'); } }
  else if (o.t === 'refus') { const e = jeu.ecran(); if (e === 'prive') $('vErreur').textContent = o.msg; else if (o.sur === 'salonRejoindre') { invite = null; jeu.va('prive'); $('vErreur').textContent = o.msg; } else if (e === 'compte') { $('cErreur').textContent = o.msg; $('cPseudo').focus(); } else if (e === 'profil') $('pErreur').textContent = o.msg; else { if (e === 'attente') jeu.va('choix'); jeu.bulle(o.msg); } }
  else if (o.t === 'remplace') { garder(null); compte = null; combat = null; salon = null; const p = prise; prise = null; p.close(); peindre(); jeu.va('titre'); jeu.bulle('Ce compte vient de se connecter ailleurs.'); }
  else if (o.t === 'sorti') { compte = null; salon = null; garder(null); peindre(); jeu.va('titre'); jeu.bulle(o.supprime ? 'Ton compte est supprimé.' : 'Tu es déconnecté.'); }
  else if (o.t === 'file') { $('aTexte').textContent = `${o.attente} joueur${o.attente > 1 ? 's' : ''} sur ${o.besoin}`; $('aNb').textContent = o.enLigne > 1 ? `${o.enLigne} joueurs connectés en ce moment` : 'Tu es la première personne connectée. Invite quelqu’un !'; }
  else if (o.t === 'classement') { rangs = o; if (jeu.ecran() === 'classement') peindreRangs(); }
  else if (o.t === 'annule') jeu.va('choix');
  else if (o.t === 'match') { combat = new Combat(o); jeu.lancer(o, combat); }
  else if (o.t === 'quitte') { combat = null; if (o.msg) { jeu.va('titre'); jeu.bulle(o.msg); } }
  else if (o.t === 'fin') { Object.assign(compte, o.compte); peindre(); const c = combat; combat = null; if (c) { c.sim.gagnant = o.gagnant; o.ko.forEach((k, i) => { c.sim.f[i].ko = k; }); direRang(o.rang); jeu.finir(o); } }
}

// ---------- Un combat vu depuis ce PC
class Combat {
  constructor(o) {
    this.moi = o.moi; this.sim = COMBAT.creer({ joueurs: o.joueurs.map(j => ({ type: j.type, equipe: j.equipe })), graine: o.graine, arene: o.arene, vies: o.vies, compte: o.compte });
    this.touches = new Map(); this.aEnvoyer = []; this.debut = 0; this.vitesse = 1.12; this.vus = []; this.bruits = []; this.ecarts = this.sim.f.map(() => [0, 0]); this.photoN = 0; this.marges = []; this.repos = 0;
  }
  // un tour de jeu local ; renvoie les effets à montrer
  tour(k) {
    const s = this.sim; if (s.n - this.photoN > 90) return []; // serveur muet : on attend plutôt que d'inventer
    this.touches.set(s.n, k); if (!this.aEnvoyer.length) this.debut = s.n; this.aEnvoyer.push(k);
    if (this.aEnvoyer.length >= 2) { dire({ t: 'e', n: this.debut, k: this.aEnvoyer }); this.aEnvoyer = []; }
    this.avancer(); this.trier(); const b = this.bruits; this.bruits = []; for (const e of this.ecarts) { e[0] *= .82; e[1] *= .82; } return b;
  }
  avancer() { const s = this.sim, n = s.n; COMBAT.tick(s, s.f.map((f, i) => i === this.moi ? this.touches.get(n) || 0 : f.avant | 0)); }
  trier() { // un même effet recalculé plusieurs fois ne doit être montré qu'une fois
    const s = this.sim; for (const e of s.ev) { if (['ko', 'fin', 'compte', 'retour'].includes(e.e)) continue; const c = e.e + e.i + (e.nom || e.type || ''), l = e.e === 'jet' ? 0 : e.e === 'touche' ? 5 : 12; if (this.vus.some(v => v[0] === c && Math.abs(v[1] - s.n) <= l)) continue; this.vus.push([c, s.n]); this.bruits.push(Object.assign({}, e)); }
    if (this.vus.length > 60) this.vus.splice(0, 30);
  }
  photo(o) {
    const s = this.sim, cible = s.n, av = s.f.map(f => [f.x, f.y, f.etat]); COMBAT.charger(s, o.e); this.photoN = s.n;
    for (const n of this.touches.keys()) if (n < s.n) this.touches.delete(n);
    let g = 0; while (s.n < cible && g++ < 90) { this.avancer(); if (cible - s.n < 14) this.trier(); }
    s.f.forEach((f, i) => { const dx = av[i][0] - f.x, dy = av[i][1] - f.y, e = this.ecarts[i]; if (Math.hypot(dx, dy) > 3 || f.etat === 'retour' || f.etat === 'elimine' || av[i][2] === 'retour') e[0] = e[1] = 0; else { e[0] += dx; e[1] += dy; } });
    if (o.v) for (const e of o.v) this.bruits.push(e);
    // trop en retard (page ralentie, réseau qui change) : on saute d'un coup les tours manquants
    if (this.repos > 0) this.repos--; else if (o.m < -1 && !s.fini) { const k = this.touches.get(s.n - 1) || 0; for (let i = Math.min(30, 3 - o.m); i > 0; i--) { this.touches.set(s.n, k); dire({ t: 'e', n: s.n, k: [k] }); this.avancer(); this.trier(); } this.aEnvoyer = []; this.marges = []; this.repos = 25; return; }
    // garder nos touches 3 tours en avance sur le serveur : on accélère ou ralentit très légèrement
    this.marges.push(o.m); if (this.marges.length > 12) this.marges.shift(); const m = Math.min(...this.marges); this.vitesse = COMBAT.clamp(1 + (3 - m) * .012, .94, s.compte > 0 ? 1.15 : 1.06);
  }
}

// ---------- Écrans
// ---------- Partie privée
let salon = null, invite = null;
const lireInvite = () => { const m = /^#([A-Za-z2-9]{5})$/.exec(location.hash); invite = m ? m[1].toUpperCase() : null; $('enLigne').firstChild.textContent = invite ? 'Rejoindre la partie ' + invite : 'Jouer en ligne'; };
const partageable = () => /^https:/.test(location.protocol);
function peindreSalon(avant) {
  const o = salon, m = o.joueurs[o.moi], duo = o.besoin === 2, z = $('sJ'), el = (t, k, x) => { const e = document.createElement(t); if (k) e.className = k; if (x !== undefined) e.textContent = x; return e; };
  $('sCode').textContent = o.code; $('sInfo').textContent = (duo ? '1 contre 1' : '2 contre 2') + ' · ' + (o.arene ? COMBAT.ARENES[o.arene].nom : 'arène au hasard'); $('sLien').hidden = !partageable(); z.textContent = ''; z.className = duo ? '' : 'eq';
  const ligne = j => { const d = el('div', 'sj' + (j ? '' : ' vide')); if (!j) { d.append(el('span', '', 'En attente d’un joueur…')); return d; } const t = el('span'); t.append(el('b', '', j.pseudo + (j === m ? ' (toi)' : '')), el('small', '', `Nv ${j.niveau} · ${COMBAT.FICHES[j.canard].nom}`)); d.append(jeu.portrait(j.canard, j.couleur), t, el('i', j.pret ? 'ok' : '', j.occupe ? 'En combat' : j.pret ? 'Prêt' : 'Pas prêt')); return d; };
  for (const e of [0, 1]) { const c = el('div'), L = o.joueurs.filter(j => j.eq === e); if (!duo) c.append(el('h3', '', 'Équipe ' + (e + 1))); for (let i = 0; i < Math.max(o.besoin / 2, L.length); i++) c.append(ligne(L[i])); z.append(c); }
  const E = o.joueurs.filter(j => j.eq === 0).length, plein = o.joueurs.length === o.besoin;
  $('sEquipe').hidden = duo; $('sPret').textContent = m.pret ? 'Attendre encore' : 'Je suis prêt'; $('sPret').hidden = duo && m.pret; $('sPret').classList.toggle('fort', !m.pret);
  $('sAide').textContent = !plein ? 'Donne ce code à ' + (duo ? 'ton ami' : 'tes amis') + '. Il se tape dans « Jouer en ligne », puis « Partie privée ».' : E !== o.besoin / 2 ? 'Il faut deux joueurs par équipe.' : 'Le combat démarre dès que tout le monde est prêt.';
  if (avant && jeu.ecran() === 'resultat') for (const j of o.joueurs) { const a = avant.joueurs.find(x => x.pseudo === j.pseudo); if (j !== m && j.pret && a && !a.pret) jeu.bulle(j.pseudo + ' veut une revanche !'); }
  if (avant) for (const a of avant.joueurs) if (!o.joueurs.some(j => j.pseudo === a.pseudo) && ['salon', 'resultat'].includes(jeu.ecran())) jeu.bulle(a.pseudo + ' est parti.');
}
// ---------- Classement
let rangs = null, onglet = 'semaine', but = 'jouer';
const ordinal = n => n === 1 ? '1re' : n + 'e', pts = n => n + (n > 1 ? ' points' : ' point');
const suivant = d => d ? `Encore ${pts(d.ecart)} pour dépasser ${d.pseudo}.` : 'Personne devant toi. Garde ta place !';
function voirRangs() { jeu.va('classement'); peindreRangs(); dire({ t: 'classement' }); }
setInterval(() => { if (jeu && jeu.ecran() === 'classement' && !document.hidden) dire({ t: 'classement' }); }, 10000); // se met à jour tout seul, même projeté au mur
function peindreRangs() {
  for (const b of document.querySelectorAll('[data-rang]')) b.setAttribute('aria-pressed', b.dataset.rang === onglet);
  const z = $('rListe'), sem = onglet === 'semaine', el = (t, k, x) => { const e = document.createElement(t); if (k) e.className = k; if (x !== undefined) e.textContent = x; return e; };
  $('rRegle').textContent = sem ? 'Tout le monde repart de zéro chaque lundi.' : 'Tous les points gagnés depuis le début.'; $('rPodium').hidden = true; z.textContent = '';
  if (!rangs) { $('rMoi').textContent = 'Chargement…'; return; } const o = rangs[onglet], moi = o.moi || o.top.find(x => x.moi);
  const ligne = x => { const l = el('li', 'rl' + (x.moi ? ' moi' : '') + (x.rang < 4 ? ' r' + x.rang : '')), t = el('span'); t.append(el('b', '', x.pseudo + (x.moi ? ' (toi)' : '')), el('small', '', `Nv ${x.niveau}` + (sem ? '' : ` · ${x.victoires} victoire${x.victoires > 1 ? 's' : ''} sur ${x.combats}`))); l.append(el('i', '', x.rang), jeu.portrait(COMBAT.FICHES[x.canard] ? x.canard : 'pixel', x.couleur), t, el('strong', '', pts(x.points))); return l; };
  z.append(...o.top.map(ligne)); if (o.moi) z.append(el('li', 'rtrou', '…'), ligne(o.moi));
  $('rMoi').textContent = moi ? `Tu es à la ${ordinal(moi.rang)} place sur ${o.joueurs}. ${suivant(o.devant)}` : o.joueurs ? 'Tu n’es pas encore classé. Joue un combat en ligne pour entrer dans le classement.' : 'Personne n’a encore marqué de points. La première place est à prendre !';
  if (sem && rangs.podium.length) { $('rPodium').hidden = false; $('rPodium').textContent = 'Dernier podium : ' + rangs.podium.map((p, i) => `${i + 1}. ${p.pseudo} (${p.points})`).join('   '); }
}
function direRang(r) {
  $('resR').textContent = !r || !r.rang ? 'Voir le classement' : (!r.avant ? `Tu entres dans le classement de la semaine à la ${ordinal(r.rang)} place !` : r.rang < r.avant ? `Tu passes de la ${ordinal(r.avant)} à la ${ordinal(r.rang)} place cette semaine !` : `Tu es à la ${ordinal(r.rang)} place cette semaine.`) + ' ' + suivant(r.devant);
}
let vue = 'creer';
const VUES = { creer: ['Créer un compte', 'Créer mon compte'], entrer: ['Se connecter', 'Me connecter'], secours: ['Mot de passe oublié', 'Changer mon mot de passe'] };
function montrer(v) {
  vue = v; $('cTitre').textContent = VUES[v][0]; $('cGo').textContent = VUES[v][1]; $('cErreur').textContent = ''; $('cCodeL').hidden = v !== 'secours'; $('cCode').required = v === 'secours'; $('cMdpT').textContent = v === 'secours' ? 'Nouveau mot de passe' : 'Mot de passe';
  $('cMdp').autocomplete = v === 'entrer' ? 'current-password' : 'new-password'; $('cAide').hidden = v === 'entrer'; $('cAideP').hidden = v !== 'creer'; $('cInfo').hidden = v !== 'creer';
  for (const b of document.querySelectorAll('[data-vue]')) { b.hidden = b.dataset.vue === v; }
}
const occupe = o => { $('cGo').disabled = o; };
function ouvrirCompte() { montrer(vue === 'secours' ? 'entrer' : vue); $('cMdp').value = ''; jeu.va('compte'); $('cPseudo').focus(); }
function choisir() { if (but === 'classement') { but = 'jouer'; return voirRangs(); } jeu.choisirEnLigne(compte); }
function peindre() {
  $('puce').hidden = !compte; if (!compte) { $('puce').textContent = ''; return; } $('puce').textContent = compte.pseudo + ' · Nv ' + compte.niveau; $('pNom').textContent = compte.pseudo; jauge($('pN'));
  $('pStats').innerHTML = ''; for (const [l, v] of [['Victoires', compte.victoires], ['Combats', compte.combats], ['Éjections', compte.ejections], ['Canards', compte.canards.length + ' sur 24']]) { const d = document.createElement('div'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = l; b.textContent = v; d.append(a, b); $('pStats').append(d); }
}
// niveau, titre et barre de progression ; gain = points du dernier combat
function jauge(z, gain) {
  const c = compte, avant = gain ? PROGRESSION.niveau(c.xp - gain) : c, monte = gain && c.niveau > avant.niveau, el = (t, k, x) => { const e = document.createElement(t); e.className = k; if (x !== undefined) e.textContent = x; return e; };
  z.textContent = ''; const n = el('b', 'nv', c.niveau), d = el('div', 'nvd'), l = el('div', 'nvl'), b = el('div', 'nvb'), i = el('i', '');
  l.append(el('strong', '', monte ? 'Niveau supérieur !' : c.titre), el('span', '', gain === undefined ? `${c.dans} / ${c.besoin} points` : gain ? `+${gain} points` : 'Combat trop court : 0 point')); b.append(i);
  i.style.width = (monte ? 0 : avant.dans / avant.besoin * 100) + '%'; setTimeout(() => { i.style.width = c.dans / c.besoin * 100 + '%'; }, 350);
  d.append(l, b, el('small', '', c.suite ? `Prochain titre au niveau ${c.suite.niveau} : ${c.suite.titre}` : 'Tu as le plus haut titre !')); z.append(n, d); z.classList.toggle('monte', !!monte);
}
async function ouvrir(pour) {
  but = pour === 'classement' ? pour : 'jouer';
  if (compte && prise) return choisir();
  jeu.bulle('Connexion au serveur…');
  try { await connecter(); } catch (e) { jeu.bulle('Le mode en ligne n’est pas disponible ici pour le moment.'); return; }
  jeu.bulle(''); const j = lireJeton(); if (j) dire({ t: 'jeton', jeton: j }); else ouvrirCompte();
}
function brancher(j) {
  $('ouvreRangs').onclick = $('pRangs').onclick = () => ouvrir('classement'); $('rRetour').onclick = () => jeu.va('titre'); $('rJouer').onclick = () => ouvrir();
  $('resR').onclick = () => { quitterSalon(); jeu.oublier(); ouvrir('classement'); };
  document.querySelectorAll('[data-rang]').forEach(b => { b.onclick = () => { onglet = b.dataset.rang; peindreRangs(); }; });
  jeu = j; lireInvite(); addEventListener('hashchange', lireInvite);
  $('vCreer').onclick = () => { $('vErreur').textContent = ''; const c = jeu.canard(); dire({ t: 'salonCreer', format: jeu.format(), arene: $('vArene').value, ...c }); };
  $('vForm').onsubmit = e => { e.preventDefault(); $('vErreur').textContent = ''; rejoindre($('vCode').value); }; $('vRetour').onclick = () => jeu.va('choix');
  $('sPret').onclick = () => dire({ t: 'salonPret', pret: !salon.joueurs[salon.moi].pret }); $('sEquipe').onclick = () => dire({ t: 'salonEquipe' });
  $('sCanard').onclick = () => { dire({ t: 'salonPret', pret: false }); jeu.va('choix'); }; $('sQuitter').onclick = () => { quitterSalon(); jeu.va('choix'); };
  const copier = (t, m) => navigator.clipboard.writeText(t).then(() => jeu.bulle(m), () => jeu.bulle('Copie impossible : recopie le code à la main.'));
  $('sCopie').onclick = () => copier(salon.code, 'Code copié.'); $('sLien').onclick = () => copier(location.origin + location.pathname + '#' + salon.code, 'Lien copié : envoie-le à ton ami.');
  montrer(lireVu() ? 'entrer' : 'creer');
  document.querySelectorAll('[data-vue]').forEach(b => { b.onclick = () => { montrer(b.dataset.vue); $('cPseudo').focus(); }; });
  $('cForm').onsubmit = async e => {
    e.preventDefault(); $('cErreur').textContent = ''; const pseudo = $('cPseudo').value.trim(), secret = $('cMdp').value, v = vue, d = !IDENTITE.PSEUDO.test(pseudo) ? 'Le pseudo doit avoir 3 à 14 caractères : lettres, chiffres, - ou _.' : v !== 'entrer' && IDENTITE.defautMdp(secret, pseudo);
    if (d) { $('cErreur').textContent = d; return; }
    occupe(true); $('cGo').textContent = 'Un instant…'; const mdp = await IDENTITE.deriver(pseudo, secret); $('cGo').textContent = VUES[v][1]; if (jeu.ecran() !== 'compte') { occupe(false); return; }
    try { await connecter(); } catch (x) { occupe(false); $('cErreur').textContent = 'Le serveur ne répond pas. Réessaie dans un instant.'; return; } marquer(); dire({ t: v, pseudo, mdp, code: $('cCode').value }); $('cMdp').value = '';
  };
  $('cVoir').onclick = () => { const v = $('cMdp').type === 'password'; $('cMdp').type = v ? 'text' : 'password'; $('cVoir').textContent = v ? 'Cacher' : 'Voir'; };
  $('cRetour').onclick = $('pRetour').onclick = () => jeu.va('titre');
  $('codeOk').onchange = e => { $('codeSuite').disabled = !e.target.checked; }; $('codeSuite').onclick = () => { $('codeS').textContent = ''; choisir(); };
  $('codeCopie').onclick = () => navigator.clipboard.writeText($('codeS').textContent).then(() => jeu.bulle('Code copié.'), () => jeu.bulle('Copie impossible : recopie-le à la main.'));
  $('puce').onclick = () => { $('pErreur').textContent = ''; $('pMdp').value = ''; $('pSuppr').hidden = true; jeu.va('profil'); };
  $('pJouer').onclick = choisir; $('pSortir').onclick = () => dire({ t: 'sortir' }); $('pOuvreSuppr').onclick = () => { $('pSuppr').hidden = false; $('pMdp').focus(); };
  $('pSuppr').onsubmit = async e => { e.preventDefault(); const m = $('pMdp').value; $('pMdp').value = ''; $('pErreur').textContent = 'Un instant…'; dire({ t: 'supprimer', mdp: await IDENTITE.deriver(compte.pseudo, m) }); };
  $('aAnnule').onclick = () => dire({ t: 'annuler' });
}
const rejoindre = code => dire({ t: 'salonRejoindre', code, ...jeu.canard() });
const quitterSalon = () => { if (salon) dire({ t: 'salonQuitter' }); salon = null; };
const lireVu = () => { try { return localStorage.getItem('ccc-compte') === 'oui'; } catch (e) { return false; } }, marquer = () => { try { localStorage.setItem('ccc-compte', 'oui'); } catch (e) { /* rien */ } };
return { salon: () => salon, invite: () => invite, rejoindre, quitterSalon, revanche: () => { dire({ t: 'salonPret', pret: true }); jeu.va('salon'); }, valider: c => { dire({ t: 'salonCanard', ...c }); jeu.va('salon'); },
  ouvrirPrive: () => { $('vErreur').textContent = ''; $('vCode').value = ''; $('vFormat').textContent = jeu.format() === '1v1' ? '1 contre 1' : '2 contre 2'; jeu.va('prive'); }, brancher, ouvrir, jauge, chercher: (format, canard, couleur) => { $('aTexte').textContent = 'Recherche…'; $('aNb').textContent = ''; jeu.va('attente'); dire({ t: 'chercher', format, canard, couleur }); }, quitter: () => { dire({ t: 'quitter' }); combat = null; salon = null; }, combat: () => combat, compte: () => compte };
})();
