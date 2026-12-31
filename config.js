/* Adresse du serveur en ligne.
   Vide : le serveur est celui qui affiche cette page (Cloudflare ou un PC en atelier).
   Sur GitHub Pages, qui n'a pas de serveur, le jeu utilise celui de Cloudflare. */
window.CCC_SERVEUR = /\.github\.io$/.test(location.hostname) ? 'https://coin-coin-clash.canards-club.workers.dev' : '';
