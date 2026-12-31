# Mode en ligne

Le jeu, les comptes et les combats en ligne sont sur Cloudflare : https://coin-coin-clash.canards-club.workers.dev. La page GitHub ne fait que renvoyer vers cette adresse.

Après un changement de règles dans `combat.js`, augmenter `VERSION` et remettre en ligne sur Cloudflare. À chaque mise à jour, augmenter aussi le `?v=` des fichiers dans `index.html`, pour que personne ne garde d'anciens fichiers. Mettre à jour hors atelier : les combats en cours sont coupés.

## Essayer sur ton PC ou en atelier

1. Installe [Node.js](https://nodejs.org) (22.13 ou plus récent).
2. Double-clique sur `jouer-en-atelier.bat` (ou lance `node serveur/local.mjs`).
3. Le jeu s'ouvre. Les autres PC du même réseau utilisent l'adresse « sur le réseau » affichée dans la fenêtre noire.

Les comptes sont gardés dans `serveur/donnees.db`, sur ce PC. Sur un réseau partagé, les échanges ne sont pas chiffrés : réserve ce mode aux essais.

## Mettre en ligne gratuitement (Cloudflare)

Dans un terminal ouvert dans ce dossier :

    npm install
    npx wrangler login
    npx wrangler deploy

La dernière commande affiche l'adresse publique du jeu, en `https`. Le serveur y sert le jeu et garde les comptes.

La page GitHub renvoie vers cette adresse, notée dans `config.js`.

## Ce qui est gardé

Pour chaque compte : pseudo, empreintes du mot de passe et du code de secours, victoires, combats, éjections, points d'expérience, points de la semaine, canard et couleur favoris, canards débloqués. Une connexion ouverte garde un jeton pendant 12 heures au plus. Le jeu n'enregistre ni e-mail, ni nom, ni adresse IP. L'adresse IP sert seulement en mémoire, pendant l'heure au plus, à freiner les abus. L'hébergeur, lui, voit passer les adresses IP comme pour tout site web.

Sur Cloudflare, les comptes sont stockés dans l'Union européenne. Cloudflare permet de revenir en arrière sur 30 jours : un compte supprimé disparaît du jeu tout de suite, et de ces sauvegardes au bout de 30 jours.

Un joueur peut supprimer son compte depuis sa fiche.

## Comment ça marche

| Fichier | Rôle |
|---|---|
| `serveur/coeur.mjs` | Comptes, file publique, combats arbitrés |
| `serveur/cloudflare.mjs` | Branchement sur Cloudflare |
| `serveur/local.mjs` | Branchement sur un PC |
| `identite.js` | Règles de pseudo, protection du mot de passe |
| `progression.js` | Points, niveaux et titres |
| `enligne.js` | Écrans de compte et synchronisation côté joueur |
| `tests/serveur.mjs` | Tests : `npm test` |

Le serveur calcule les combats, donc un joueur ne peut pas s'inventer une victoire.

## Trouver un adversaire

- **Adversaire au hasard :** file publique, en 1 contre 1 ou 2 contre 2.
- **Partie privée :** un code de 5 caractères, ou un lien `…/#CODE`. On choisit l'arène et, en 2 contre 2, son équipe. Le salon reste ouvert pour la revanche et disparaît quand il est vide. Les essais de codes sont limités. Rien n'est enregistré.

## Niveaux

Victoire 100 points, participation 40, éjection 15 (5 au plus). En partie privée, les points comptent pour moitié. Aucun point pour un abandon ou un combat de moins de 20 secondes. Les paliers et les titres sont dans `progression.js`.

## Classement

Visible par les joueurs connectés, avec le pseudo, le niveau et les points. Il montre les 20 premiers et la place du joueur, et se met à jour toutes les 10 secondes : on peut le projeter pendant un atelier.

- **Cette semaine :** points gagnés depuis lundi (0 h UTC). Le lundi, le podium est gardé et tout le monde repart de zéro.
- **Général :** tous les points depuis le début.

Les points sont ceux des niveaux. Un compte supprimé disparaît aussi du classement et du podium.

## Sécurité

- Le mot de passe ne quitte pas le PC du joueur : la page en tire une clé (PBKDF2-SHA256, 600 000 tours, voir `identite.js`) et le serveur n'en garde qu'une empreinte salée.
- Code de secours aléatoire de 16 caractères, gardé sous forme d'empreinte et utilisable une seule fois.
- Essais limités par pseudo, par adresse et par connexion ; connexions et messages limités.
- Serveur de jeu ouvert à sa propre page uniquement ; en-têtes de protection dans `_headers`.
- Aucun service tiers appelé par la page : les polices sont dans `polices/`.
- Aucune dépendance dans le jeu ni dans le serveur (`wrangler` ne sert qu'à la mise en ligne).

Limites connues : deux complices peuvent s'échanger des victoires, un robot peut jouer à la place d'un joueur, et une attaque massive peut épuiser l'offre gratuite jusqu'au lendemain.

**Canard à débloquer :** ajouter `aDebloquer: true` à sa fiche dans `combat.js`. Le serveur refuse alors qu'on le joue sans l'avoir. La façon de l'obtenir (code secret, défi) reste à faire.
