/* Serveur local, sans rien à installer : node serveur/local.mjs (Node 22.13 ou plus récent)
   Tous les PC du même réseau peuvent jouer sur http://<adresse de ce PC>:8080 */
import http from 'node:http'; import os from 'node:os'; import path from 'node:path'; import { readFile } from 'node:fs/promises'; import { createHash } from 'node:crypto'; import { DatabaseSync } from 'node:sqlite'; import { fileURLToPath } from 'node:url';
import { Serveur } from './coeur.mjs';
const RACINE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), PORT = +process.env.PORT || 8080, BASE = process.env.BASE || path.join(RACINE, 'serveur', 'donnees.db'), RETARD = +process.env.RETARD || 0;
const db = new DatabaseSync(BASE), pret = new Map(), serveur = new Serveur({ sql: (q, ...v) => { let p = pret.get(q); if (!p) pret.set(q, p = db.prepare(q)); return p.all(...v); } });
const PUBLIC = { '/': 'index.html' }; for (const f of ['index.html', 'combat.js', 'rendu.js', 'canards.js', 'modeles.js', 'config.js', 'progression.js', 'identite.js', 'enligne.js', 'jeu.js', 'polices/anton.woff2', 'polices/ibm-plex-sans.woff2', 'polices/space-mono.woff2', 'polices/space-mono-gras.woff2']) PUBLIC['/' + f] = f;
const ENTETES = Object.fromEntries((await readFile(path.join(RACINE, '_headers'), 'utf8')).split('\n').slice(1).map(l => l.trim().split(/: (.*)/)).filter(x => x[1] && !/^Strict/.test(x[0])));
const h = http.createServer(async (q, r) => { const f = PUBLIC[q.url.split('?')[0]]; if (!f) { r.writeHead(404); return r.end(); } r.writeHead(200, { ...ENTETES, 'Content-Type': f.endsWith('.woff2') ? 'font/woff2' : (f.endsWith('.js') ? 'text/javascript' : 'text/html') + '; charset=utf-8', 'Cache-Control': 'no-cache' }); r.end(await readFile(path.join(RACINE, f))); });
h.on('upgrade', (q, s) => {
  let origine = ''; try { origine = new URL(q.headers.origin).host; } catch (e) { /* absente */ }
  if (q.url !== '/ws' || !q.headers['sec-websocket-key'] || origine !== q.headers.host) { s.end('HTTP/1.1 403 Forbidden\r\n\r\n'); return; }
  s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + createHash('sha1').update(q.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n'); s.setNoDelay(true);
  const trame = (op, b) => { if (s.destroyed) return; const n = b.length, t = n < 126 ? Buffer.from([128 | op, n]) : n < 65536 ? Buffer.from([128 | op, 126, n >> 8, n & 255]) : null; if (t) s.write(Buffer.concat([t, b])); };
  const plus = f => RETARD ? setTimeout(f, RETARD) : f(); // RETARD simule une mauvaise connexion pendant les tests
  const c = serveur.connecter({ envoyer: t => plus(() => trame(1, Buffer.from(t))), fermer: () => { trame(8, Buffer.alloc(0)); s.end(); } }, s.remoteAddress || '');
  let tampon = Buffer.alloc(0), morceaux = [];
  s.on('data', d => {
    tampon = Buffer.concat([tampon, d]);
    while (tampon.length >= 2) {
      const op = tampon[0] & 15, fin = tampon[0] & 128; let n = tampon[1] & 127, o = 2; if (!(tampon[1] & 128) || n === 127) { s.destroy(); return; }
      if (n === 126) { if (tampon.length < 4) return; n = tampon.readUInt16BE(2); o = 4; } if (n > 4096) { s.destroy(); return; } if (tampon.length < o + 4 + n) return;
      const k = tampon.subarray(o, o + 4), b = Buffer.from(tampon.subarray(o + 4, o + 4 + n)); for (let i = 0; i < n; i++) b[i] ^= k[i & 3]; tampon = tampon.subarray(o + 4 + n);
      if (op === 8) { trame(8, Buffer.alloc(0)); s.end(); return; } if (op === 9) { trame(10, b); continue; } if (op === 10) continue;
      morceaux.push(b); if (morceaux.length > 8) { s.destroy(); return; } if (fin) { const t = Buffer.concat(morceaux).toString(); morceaux = []; plus(() => c.message(t)); }
    }
  });
  s.on('close', () => c.parti()); s.on('error', () => c.parti());
});
h.listen(PORT, () => { console.log(`Coin-Coin Clash est prêt :\n  sur ce PC : http://localhost:${PORT}`); for (const l of Object.values(os.networkInterfaces()).flat()) if (l.family === 'IPv4' && !l.internal) console.log(`  sur le réseau : http://${l.address}:${PORT}`); });
