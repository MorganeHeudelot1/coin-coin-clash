/* Hébergement Cloudflare : sert le jeu et une seule « salle » commune qui garde les comptes */
import { DurableObject } from 'cloudflare:workers';
import { Serveur } from './coeur.mjs';

export class Salle extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.serveur = new Serveur({ sql: (q, ...v) => ctx.storage.sql.exec(q, ...v).toArray() }); }
  async fetch(req) {
    const { 0: joueur, 1: ici } = new WebSocketPair(); ici.accept();
    const c = this.serveur.connecter({ envoyer: t => { try { ici.send(t); } catch (e) { /* la fermeture suit */ } }, fermer: () => { try { ici.close(1000); } catch (e) { /* déjà fermée */ } } }, req.headers.get('CF-Connecting-IP') || '');
    ici.addEventListener('message', e => c.message(e.data)); ici.addEventListener('close', () => c.parti()); ici.addEventListener('error', () => c.parti());
    return new Response(null, { status: 101, webSocket: joueur });
  }
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url); if (u.pathname !== '/ws') return env.ASSETS.fetch(req);
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Connexion en direct attendue', { status: 426 });
    const o = req.headers.get('Origin'), ok = [u.origin, ...(env.ORIGINES || '').split(',').map(x => x.trim()).filter(Boolean)];
    if (!ok.includes(o)) return new Response('Origine refusée', { status: 403 });
    const ue = env.SALLE.jurisdiction('eu'); // les comptes sont stockés et traités dans l'Union européenne
    return ue.get(ue.idFromName('principale')).fetch(req);
  },
};
