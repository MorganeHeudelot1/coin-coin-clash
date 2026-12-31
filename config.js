/* L'adresse unique du jeu est celle de Cloudflare : la page GitHub y renvoie, en gardant le code d'invitation (#CODE).
   Chargé en tête de page, avant tout affichage. */
if (/\.github\.io$/.test(location.hostname)) { document.documentElement.hidden = true; location.replace('https://coin-coin-clash.canards-club.workers.dev/' + location.hash); }
/* Serveur en ligne. Vide : celui qui affiche cette page (Cloudflare ou un PC en atelier). */
window.CCC_SERVEUR = '';
