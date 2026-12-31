# Coin-Coin Clash

Le jeu de combat des canards du coding club : éjecte ton adversaire de l'arène !

## ▶ [Jouer maintenant](https://coin-coin-clash.canards-club.workers.dev)

Rien à installer. Un compte (pseudo et mot de passe, sans e-mail) est demandé seulement pour jouer en ligne. Il faut un **ordinateur avec un clavier** et un navigateur à jour (Chrome, Edge ou Firefox).

## Comment jouer

1. Clique sur **Jouer en ligne** (adversaire au hasard, ou partie privée avec un code), ou sur **Combat** contre l'ordinateur.
2. Choisis ton canard et sa couleur.
3. Lance le combat.

Plus un canard a un pourcentage élevé, plus il s'envole loin. Le dernier qui a encore des vies gagne.

| Action | Seul | Duel, joueur 1 | Duel, joueur 2 |
|---|---|---|---|
| Bouger, viser | `Z Q S D` ou flèches | `Z Q S D` | Flèches |
| Sauter (2 fois) | `Espace` | `Espace` | `I` |
| Attaque | `J` | `F` | `K` |
| Coup spécial | `K` | `G` | `L` |
| Coup chargé (maintenir) | `L` | `H` | `M` |
| Bouclier, esquive | `Maj` | `R` | `O` |

**À retenir :** chaque attaque change selon la direction tenue. Si tu tombes, fais `Z` + `K` pour revenir dans l'arène.

## Ça ne marche pas ?

- **Le jeu est lent :** clique sur **Image : belle** en haut à droite pour passer en **Image : rapide**, puis ferme les autres onglets.
- **Pas de son :** clique une fois dans la page et vérifie le bouton « Son ».
- **Pas d'internet pendant l'atelier :** sur cette page, clique sur **Code**, puis **Download ZIP**. Décompresse le dossier et double-clique sur `index.html`.

## Pour les curieux du code

Le jeu est en JavaScript, sans bibliothèque ni étape de compilation.

| Fichier | Rôle |
|---|---|
| `combat.js` | Règles, coups, fiches des canards et ordinateur |
| `canards.js` | Modèles 3D et animations |
| `rendu.js` | Moteur d'affichage 3D (WebGL2) |
| `jeu.js` | Menus, clavier, sons, décor et effets |
| `enligne.js`, `serveur/` | Comptes et combats en ligne |
| `progression.js` | Points, niveaux et titres |
| `modeles.js` | Pièces 3D allégées |
| `tests/equilibrage.js` | Combats simulés : `node tests/equilibrage.js` |

**Ajouter un canard :** une fiche dans `FICHES` (`combat.js`) et un modèle dans `construire` (`canards.js`).

## État du projet

Le mode en ligne est ouvert : voir [EN-LIGNE.md](EN-LIGNE.md) pour son fonctionnement et sa sécurité. Prévu ensuite : canards à débloquer par code secret.
