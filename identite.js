/* IDENTITÉ : règles de pseudo et de mot de passe, partagées par la page et le serveur.
   Le mot de passe ne quitte jamais le PC du joueur : la page en calcule une clé (PBKDF2-SHA256, 600 000 tours)
   et n'envoie que cette clé. Le serveur garde seulement une empreinte de la clé. */
(function (root) {
'use strict';
const TOURS = 600000, PSEUDO = /^[A-Za-zÀ-ÖØ-öø-ÿ0-9_-]{3,14}$/;
const clePseudo = p => p.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const FAIBLES = new Set(['password', 'password1', 'motdepasse', 'azertyui', 'azertyuiop', 'qwertyui', 'qwertyuiop', 'iloveyou', 'jetaime1', '123456789', '12345678', '1234567890', '87654321', 'azerty123', 'qwerty123', 'coincoin', 'coin-coin', 'canard123']);
// renvoie le problème, ou rien si tout va bien
function defautMdp(m, pseudo) {
  if (m.length < 8) return 'Le mot de passe doit avoir au moins 8 caractères.';
  if (m.length > 100) return 'Ce mot de passe est trop long (100 caractères maximum).';
  if (FAIBLES.has(m.toLowerCase()) || /^(.)\1*$/.test(m)) return 'Ce mot de passe est trop facile à deviner.';
  if (clePseudo(m) === clePseudo(pseudo)) return 'Le mot de passe doit être différent du pseudo.';
}
const hexa = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');

// --- Version de secours en JavaScript : les navigateurs n'offrent pas crypto.subtle en http (atelier sur réseau local)
const H0 = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19].map(x => x | 0), KT = Int32Array.from([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]), W = new Int32Array(64);
function bloc(h, m) {
  for (let i = 0; i < 16; i++) W[i] = m[i];
  for (let i = 16; i < 64; i++) { const a = W[i-15], b = W[i-2]; W[i] = (W[i-16] + W[i-7] + ((a >>> 7 | a << 25) ^ (a >>> 18 | a << 14) ^ a >>> 3) + ((b >>> 17 | b << 15) ^ (b >>> 19 | b << 13) ^ b >>> 10)) | 0; }
  let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], k = h[7];
  for (let i = 0; i < 64; i++) { const t = (k + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + (e & f ^ ~e & g) + KT[i] + W[i]) | 0, u = (((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + (a & b ^ a & c ^ b & c)) | 0; k = g; g = f; f = e; e = (d + t) | 0; d = c; c = b; b = a; a = (t + u) | 0; }
  h[0] = h[0] + a | 0; h[1] = h[1] + b | 0; h[2] = h[2] + c | 0; h[3] = h[3] + d | 0; h[4] = h[4] + e | 0; h[5] = h[5] + f | 0; h[6] = h[6] + g | 0; h[7] = h[7] + k | 0;
}
const mots = (o, n) => { const m = new Int32Array(n / 4); o.forEach((x, i) => { m[i >> 2] |= x << 24 - (i & 3) * 8; }); return m; };
function sha(o, h = Int32Array.from(H0), avant = 0) { const n = (o.length + 9 + 63 >> 6) << 6, m = mots([...o, 128], n); m[n / 4 - 1] = (o.length + avant) * 8; for (let i = 0; i < m.length; i += 16) bloc(h, m.subarray(i, i + 16)); return h; }
async function pbkdf2js(mdp, sel, tours, suivi) {
  let k = [...new TextEncoder().encode(mdp)]; if (k.length > 64) { const h = sha(k); k = [...h].flatMap(x => [x >>> 24, x >>> 16 & 255, x >>> 8 & 255, x & 255]); } while (k.length < 64) k.push(0);
  const I = Int32Array.from(H0), O = Int32Array.from(H0); bloc(I, mots(k.map(x => x ^ 0x36), 64)); bloc(O, mots(k.map(x => x ^ 0x5c), 64));
  const m = new Int32Array(16), h = new Int32Array(8); m[8] = 0x80000000 | 0; m[15] = 768; const fin = () => { m.set(h); h.set(O); bloc(h, m); };
  h.set(sha([...new TextEncoder().encode(sel), 0, 0, 0, 1], I.slice(), 64)); fin(); const T = h.slice();
  for (let i = 1; i < tours; i++) { m.set(h); h.set(I); bloc(h, m); fin(); for (let j = 0; j < 8; j++) T[j] ^= h[j]; if (i % 40000 === 0) { if (suivi) suivi(i / tours); await new Promise(r => setTimeout(r)); } }
  return [...T].map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
async function deriver(pseudo, mdp, { tours = TOURS, forcerJs = false, suivi } = {}) {
  const m = mdp.normalize('NFKC'), sel = 'coin-coin-clash/1/' + clePseudo(pseudo.trim()), s = !forcerJs && globalThis.crypto && globalThis.crypto.subtle; if (!s) return pbkdf2js(m, sel, tours, suivi);
  const e = new TextEncoder(), k = await s.importKey('raw', e.encode(m), 'PBKDF2', false, ['deriveBits']); return hexa(await s.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode(sel), iterations: tours }, k, 256));
}
const API = { PSEUDO, clePseudo, defautMdp, deriver };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.IDENTITE = API;
})(typeof window !== 'undefined' ? window : globalThis);
