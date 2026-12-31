# Mode en ligne

Cette branche ajoute les comptes et les combats en ligne. Elle a besoin d'un serveur : GitHub Pages ne suffit pas.

## Essayer sur ton PC ou en atelier

1. Installe [Node.js](https://nodejs.org) (22.13 ou plus récent).
2. Double-clique sur `jouer-en-atelier.bat` (ou lance `node serveur/local.mjs`).
3. Le jeu s'ouvre. Les autres PC du même réseau utilisent l'adresse « sur le réseau » affichée dans la fenêtre noire.

Les comptes sont gardés dans `serveur/donnees.db`, sur ce PC. Sur un réseau partagé, les mots de passe ne sont pas chiffrés pendant l'envoi : réserve ce mode aux essais.

## Mettre en ligne gratuitement (Cloudflare)

Dans un terminal ouvert dans ce dossier :

    npm install
    npx wrangler login
    npx wrangler deploy

La dernière commande affiche l'adresse publique du jeu, en `https`. Le serveur y sert le jeu et garde les comptes.

Pour jouer aussi depuis GitHub Pages, indique cette adresse dans `config.js`.

## Ce qui est gardé

Pour chaque compte : pseudo, empreintes du mot de passe et du code de secours, victoires, combats, éjections, canard favori, canards débloqués. Une connexion ouverte garde un jeton pendant 12 heures au plus. Le jeu n'enregistre ni e-mail, ni nom, ni adresse IP. L'hébergeur, lui, voit passer les adresses IP comme pour tout site web.

Un joueur peut supprimer son compte depuis sa fiche.

## Comment ça marche

| Fichier | Rôle |
|---|---|
| `serveur/coeur.mjs` | Comptes, file publique, combats arbitrés |
| `serveur/cloudflare.mjs` | Branchement sur Cloudflare |
| `serveur/local.mjs` | Branchement sur un PC |
| `enligne.js` | Écrans de compte et synchronisation côté joueur |
| `tests/serveur.mjs` | Tests : `npm test` |

Le serveur calcule les combats, donc un joueur ne peut pas s'inventer une victoire.

**Canard à débloquer :** ajouter `aDebloquer: true` à sa fiche dans `combat.js`. Le serveur refuse alors qu'on le joue sans l'avoir. La façon de l'obtenir (code secret, défi) reste à faire.
