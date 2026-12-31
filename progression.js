/* PROGRESSION : partagé par le serveur (qui donne les points) et la page (qui les montre) */
(function (root) {
'use strict';
const POINTS = { victoire: 100, participation: 40, ejection: 15 }, MAX = 50;
const TITRES = [[1, 'Œuf'], [3, 'Caneton'], [5, 'Canard curieux'], [8, 'Canard de combat'], [12, 'Canard d’élite'], [17, 'Maître canard'], [25, 'Légende de la mare']];
const palier = n => 100 + (n - 1) * 40; // points pour passer du niveau n au suivant
function niveau(xp) {
  let n = 1, reste = Math.max(0, xp | 0); while (n < MAX && reste >= palier(n)) { reste -= palier(n); n++; }
  const suite = TITRES.find(t => t[0] > n);
  return { niveau: n, dans: n === MAX ? palier(n) : reste, besoin: palier(n), titre: TITRES.filter(t => t[0] <= n).pop()[1], suite: suite ? { niveau: suite[0], titre: suite[1] } : null };
}
const API = { POINTS, niveau };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PROGRESSION = API;
})(typeof window !== 'undefined' ? window : globalThis);
