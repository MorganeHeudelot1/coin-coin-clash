/* RENDU : petit moteur 3D WebGL2, sans dépendance (fonctionne même si le réseau bloque les CDN) */
const RENDU = (() => {
'use strict';
// --- matrices 4x4 (colonnes)
const M = {
  id: () => [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1],
  mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c*4+r] = a[r]*b[c*4] + a[4+r]*b[c*4+1] + a[8+r]*b[c*4+2] + a[12+r]*b[c*4+3]; return o; },
  t: (x, y, z) => [1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z||0,1],
  s: (x, y, z) => [x,0,0,0, 0,y===undefined?x:y,0,0, 0,0,z===undefined?x:z,0, 0,0,0,1],
  rx(a) { const c = Math.cos(a), s = Math.sin(a); return [1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]; },
  ry(a) { const c = Math.cos(a), s = Math.sin(a); return [c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]; },
  rz(a) { const c = Math.cos(a), s = Math.sin(a); return [c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]; },
  suite(...m) { return m.reduce((a, b) => M.mul(a, b)); },
  persp(f, a, n, l) { const t = 1 / Math.tan(f / 2); return [t/a,0,0,0, 0,t,0,0, 0,0,(l+n)/(n-l),-1, 0,0,2*l*n/(n-l),0]; },
  ortho(w, h, n, l) { return [1/w,0,0,0, 0,1/h,0,0, 0,0,-2/(l-n),0, 0,0,-(l+n)/(l-n),1]; },
  vue(o, c) { const n = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, x = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]], d = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    const z = n(o.map((v, i) => v - c[i])), X = n(x([0,1,0], z)), Y = x(z, X); return [X[0],Y[0],z[0],0, X[1],Y[1],z[1],0, X[2],Y[2],z[2],0, -d(X,o),-d(Y,o),-d(z,o),1]; },
};
const hex = h => Array.isArray(h) ? h : [1, 3, 5].map(i => Math.pow(parseInt(h.substr(i, 2), 16) / 255, 2.2));

// --- géométrie
class Geo {
  constructor() { this.p = []; this.c = []; this.lisse = 0; }
  tri(a, b, c, col) { this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) this.c.push(...col); return this; }
  quad(a, b, c, d, col) { return this.tri(a, b, c, col).tri(a, c, d, col); }
  boite(x, y, z, w, h, d, col, m) {
    col = hex(col); const f = (i, j, k) => { let v = [x + i*w/2, y + j*h/2, z + k*d/2]; if (m) v = [0,1,2].map(r => m[r]*v[0] + m[4+r]*v[1] + m[8+r]*v[2] + m[12+r]); return v; };
    return this.quad(f(-1,-1,1), f(1,-1,1), f(1,1,1), f(-1,1,1), col).quad(f(1,-1,-1), f(-1,-1,-1), f(-1,1,-1), f(1,1,-1), col).quad(f(1,-1,1), f(1,-1,-1), f(1,1,-1), f(1,1,1), col)
      .quad(f(-1,-1,-1), f(-1,-1,1), f(-1,1,1), f(-1,1,-1), col).quad(f(-1,1,1), f(1,1,1), f(1,1,-1), f(-1,1,-1), col).quad(f(-1,-1,-1), f(1,-1,-1), f(1,-1,1), f(-1,-1,1), col);
  }
  // boîte aux arêtes arrondies : ce sont elles qui accrochent la lumière
  bloc(x, y, z, w, h, d, k, col) {
    col = hex(col); const a = w/2, b = h/2, c = d/2, v = (i, j, l, q) => [x + i*(a-(q===0?0:k)), y + j*(b-(q===1?0:k)), z + l*(c-(q===2?0:k))], S = [-1, 1];
    const Q = (p, q, r, t, n) => { const u = [q[0]-p[0],q[1]-p[1],q[2]-p[2]], w2 = [r[0]-p[0],r[1]-p[1],r[2]-p[2]], N = [u[1]*w2[2]-u[2]*w2[1], u[2]*w2[0]-u[0]*w2[2], u[0]*w2[1]-u[1]*w2[0]]; const o = N[0]*n[0]+N[1]*n[1]+N[2]*n[2] > 0; if (t) { if (o) this.quad(p,q,r,t,col); else this.quad(t,r,q,p,col); } else if (o) this.tri(p,q,r,col); else this.tri(r,q,p,col); };
    for (const s of S) { Q(v(s,-1,-1,0),v(s,1,-1,0),v(s,1,1,0),v(s,-1,1,0),[s,0,0]); Q(v(-1,s,-1,1),v(1,s,-1,1),v(1,s,1,1),v(-1,s,1,1),[0,s,0]); Q(v(-1,-1,s,2),v(1,-1,s,2),v(1,1,s,2),v(-1,1,s,2),[0,0,s]); }
    for (const s of S) for (const t of S) { Q(v(s,t,-1,0),v(s,t,1,0),v(s,t,1,1),v(s,t,-1,1),[s,t,0]); Q(v(s,-1,t,0),v(s,1,t,0),v(s,1,t,2),v(s,-1,t,2),[s,0,t]); Q(v(-1,s,t,1),v(1,s,t,1),v(1,s,t,2),v(-1,s,t,2),[0,s,t]); for (const q of S) Q(v(s,t,q,0),v(s,t,q,1),v(s,t,q,2),null,[s,t,q]); }
    return this;
  }
  // solide de révolution autour de Y : profil [[rayon, hauteur]...]
  tour(x, y, z, profil, col, n = 20, sx = 1, sz = 1) {
    col = hex(col); const P = (i, k) => { const a = i / n * Math.PI * 2; return [x + Math.cos(a) * profil[k][0] * sx, y + profil[k][1], z + Math.sin(a) * profil[k][0] * sz]; };
    for (let k = 0; k < profil.length - 1; k++) for (let i = 0; i < n; i++) { if (profil[k][0]) this.tri(P(i,k), P(i+1,k+1), P(i+1,k), col); if (profil[k+1][0]) this.tri(P(i,k), P(i,k+1), P(i+1,k+1), col); }
    return this;
  }
  boule(x, y, z, r, col, sy = 1, n = 16, sx = 1, sz = 1) { const p = []; for (let k = 0; k <= 10; k++) { const a = -Math.PI/2 + k/10*Math.PI; p.push([k % 10 ? Math.cos(a)*r : 0, Math.sin(a)*r*sy]); } return this.tour(x, y, z, p, col, n, sx, sz); }
  anneau(r0, r1, a0, a1, n, col) { col = hex(col); for (let i = 0; i < n; i++) { const A = a0 + (a1-a0)*i/n, B = a0 + (a1-a0)*(i+1)/n, e = q => a1-a0 > 6 ? r0 : r1 - (r1-r0)*Math.sin(Math.PI*q/n); this.quad([Math.cos(A)*e(i),Math.sin(A)*e(i),0],[Math.cos(A)*r1,Math.sin(A)*r1,0],[Math.cos(B)*r1,Math.sin(B)*r1,0],[Math.cos(B)*e(i+1),Math.sin(B)*e(i+1),0],col); } return this; }
  modele(m, ech, ox, oy, oz, col) {
    const dec = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, P = new Int16Array(dec(m.p)), I = new Uint16Array(dec(m.i)); col = hex(col);
    for (const i of I) { this.p.push((P[i*3]/100-ox)*ech, (P[i*3+1]/100-oy)*ech, (P[i*3+2]/100-oz)*ech); this.c.push(...col); } return this;
  }
}

function creer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true });
  if (!gl) return null;
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;precision highp int;\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
    ['P','N','C','O'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const A = 'layout(location=0) in vec3 P;layout(location=1) in vec3 N;layout(location=2) in vec3 C;layout(location=3) in vec3 O;uniform mat4 m,vp;';
  const PALETTE = 'const vec3 BLEU=vec3(.0004,.042,.965),VERT=vec3(0.,1.,.309),ORAN=vec3(1.,.115,.042),ROSE=vec3(1.,.013,.93);';
  const pMain = prog(A + 'uniform mat4 ls;out vec3 w,n,c;out vec4 l;out float hy;void main(){hy=P.y;vec4 q=m*vec4(P,1.);n=normalize(mat3(m)*N);w=q.xyz;c=C;l=ls*vec4(w+n*.03,1.);gl_Position=vp*q;}',
    `uniform vec3 oeil,teinte,brume,sil;uniform float alpha,flash,rug,metal,couches,temps,mode,lum,fd,usil,ts,monde;uniform vec3 soleil,ambH,ambB,dirL;uniform vec3 pl[4],pc[4];uniform mat4 lsF;uniform highp sampler2DShadow om,omF;
    in vec3 w,n,c;in vec4 l;in float hy;out vec4 s;
    ${PALETTE}
    float al(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    float ombre(){vec3 p=l.xyz/l.w*.5+.5;if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.)return 1.;float a=0.,o=al(gl_FragCoord.xy)*6.283;for(int i=0;i<12;i++){float t=float(i)*2.4+o,q=sqrt((float(i)+.5)/12.)*ts;a+=texture(om,vec3(p.xy+vec2(cos(t),sin(t))*q,p.z-.0012));}return a/12.;}
    float ombreF(vec3 N){vec4 q=lsF*vec4(w+N*.22,1.);vec3 p=q.xyz*.5+.5;if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.)return 1.;float a=0.,o=al(gl_FragCoord.xy+7.)*6.283;for(int i=0;i<8;i++){float t=float(i)*2.4+o,r=sqrt((float(i)+.5)/8.)*.0016;a+=texture(omF,vec3(p.xy+vec2(cos(t),sin(t))*r,p.z-.0016));}return a/8.;}
    float bo(vec2 p,vec2 c,vec2 h,float b){vec2 q=smoothstep(h+b,h-b,abs(p-c));return q.x*q.y;}
    float br(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(al(i),al(i+vec2(1,0)),f.x),mix(al(i+vec2(0,1)),al(i+vec2(1,1)),f.x),f.y);}
    float fb(vec2 p){return br(p)*.5+br(p*2.1+3.7)*.26+br(p*4.3+9.1)*.15+br(p*8.9+1.3)*.09;}
    // studio reflété par les matières : deux rampes blanches, un panneau de face, deux néons latéraux
    vec3 env(vec3 d,float r){
      if(monde>1.5){vec3 e=mix(vec3(1.05,.72,.45),vec3(.13,.32,.85),smoothstep(-.05,.7+r*.3,d.y));e=mix(e,vec3(.34,.25,.17),smoothstep(.08+r*.3,-.12-r*.3,d.y));return e+vec3(1.,.72,.38)*pow(max(0.,dot(d,dirL)),mix(180.,6.,r))*mix(10.,.7,r);}
      if(monde>-.5&&monde<.5){ // pièce claire : grande fenêtre à gauche, suspensions chaudes
        float b=.05+r*1.1;vec3 e=mix(vec3(.5,.34,.2),vec3(.72,.6,.46),smoothstep(-.3,.9,d.y));e=mix(e,vec3(.34,.19,.09),smoothstep(.1+r*.4,-.25-r*.4,d.y));
        if(d.x<-.05){vec2 p=d.zy/-d.x;e+=vec3(.82,.93,1.)*(bo(p,vec2(-.25,.62),vec2(.42,.46),b)+bo(p,vec2(.75,.62),vec2(.42,.46),b))*5./(1.+b*2.2);}
        if(d.y>.02){vec2 p=d.xz/d.y;e+=vec3(1.,.8,.52)*bo(p,vec2(.6,.5),vec2(.3,.3),b)*6./(1.+b*3.);}
        if(d.z>.05){vec2 p=d.xy/d.z;e+=vec3(1.,.93,.84)*bo(p,vec2(.9,.8),vec2(.5,.4),b)*1.3/(1.+b*1.5);}return e;}
      float b=.04+r*1.1;vec3 e=mix(vec3(.02,.03,.09),vec3(.13,.17,.32),smoothstep(-.4,1.,d.y));if(monde>.5)e*=vec3(.35,.95,.8);
      e=mix(e,vec3(.01,.05,.42)*.55,smoothstep(.1+r*.4,-.25-r*.4,d.y));
      if(d.y>.02){vec2 p=d.xz/d.y;e+=vec3(1.,.98,.95)*(bo(p,vec2(-.75,.35),vec2(.24,1.5),b)+.8*bo(p,vec2(.85,.35),vec2(.16,1.5),b))*6./(1.+b*2.5);}
      if(d.z>.05){vec2 p=d.xy/d.z;e+=vec3(.85,.92,1.)*bo(p,vec2(-1.1,.75),vec2(.55,.42),b)*2.6/(1.+b*1.5);}
      if(d.x<-.05){vec2 p=d.zy/-d.x;e+=VERT*bo(p,vec2(-.3,.35),vec2(.07,.9),b)*1.5/(1.+b*2.);}
      if(d.x>.05){vec2 p=d.zy/d.x;e+=ROSE*bo(p,vec2(-.3,.35),vec2(.07,.9),b)*1.8/(1.+b*2.);}
      return e;}
    float gr(vec2 p,float e){vec2 f=fwidth(p),q=abs(fract(p-.5)-.5);vec2 k=1.-smoothstep(vec2(e),vec2(e)+f*1.2,q);return max(k.x,k.y)*clamp(1.-max(f.x,f.y)*2.2,0.,1.);}
    vec3 fond(vec2 p){ // l'atelier : mur ocre, grande fenêtre, étagères pleines de couleurs, guirlande
      vec3 b=vec3(.62,.36,.17)*(.75+.35*fb(p*.12));b*=mix(1.25,.62,smoothstep(-30.,42.,p.x));b*=.72+.5*smoothstep(-8.,16.,p.y);
      vec2 f=p-vec2(-21.,13.);float ca=bo(f,vec2(0),vec2(15.5,13.),.25),vi=bo(f,vec2(0),vec2(14.4,11.9),.15)*(1.-bo(f,vec2(0),vec2(.4,12.),.1))*(1.-bo(vec2(f.x,f.y-2.),vec2(0),vec2(15.,.4),.1));
      vec3 d=mix(vec3(1.1,1.25,1.3),vec3(.35,.8,1.7),smoothstep(-6.,12.,f.y));float ar=fb(p*.16+3.),h=-11.+ar*17.;d=mix(d,mix(vec3(.03,.13,.04),vec3(.22,.4,.09),fb(p*.9)),smoothstep(h+.8,h-.8,f.y));b=mix(b,vec3(.85,.78,.66),ca);b=mix(b,d*1.15,vi);
      for(int i=0;i<3;i++){float y=1.5+float(i)*8.2;vec2 q=p-vec2(24.,y);float dans=bo(q,vec2(0,3.8),vec2(17.,3.9),.1);b*=1.-.5*dans;float id=floor(p.x/1.25),a=al(vec2(id,float(i)+2.)),ht=3.+3.4*a,x=fract(p.x/1.25);float li=dans*step(q.y,ht)*step(0.,q.y)*step(.1,x)*step(.16,al(vec2(id,float(i)+20.)));float t=al(vec2(id,float(i)+40.))*6.;
        vec3 k=t<1.?vec3(.02,.2,.95):t<2.?vec3(.0,.72,.34):t<3.?vec3(1.,.2,.06):t<4.?vec3(.9,.05,.6):t<5.?vec3(1.,.62,.08):vec3(.85,.78,.66);b=mix(b,k*(.55+.45*x)*(1.-.35*step(ht-.9,q.y)*step(q.y,ht-.5)),li);b=mix(b,vec3(.34,.17,.07),bo(q,vec2(0,-.25),vec2(17.6,.3),.06));}
      for(int i=0;i<22;i++){float g=float(i);vec2 c=vec2(-46.+g*4.4,27.5-2.6*abs(sin(g*.55)));b+=vec3(1.9,1.05,.4)*(.8+.3*sin(temps*1.3+g*2.))*smoothstep(.75,.35,length(p-c));}
      return b;}
    vec3 baies(vec2 p){ // le fond du couloir : halo du cœur de calcul
      vec2 q=p-vec2(0,5.);float d=length(q),a=atan(q.y,q.x);vec3 b=mix(vec3(.09,.015,.26),vec3(.01,.03,.2),smoothstep(-8.,26.,p.y));b+=vec3(.6,.06,.85)*exp(-d*.07)*.55+vec3(.05,.6,.9)*exp(-d*.16)*.6;
      for(int i=0;i<4;i++){float R=11.+float(i)*4.6;b+=(i%2==0?vec3(.1,.85,1.):vec3(1.,.15,.8))*smoothstep(.28,.08,abs(d-R))*step(.32,fract(a*(1.6+float(i)*.32)+temps*(i%2==0?.05:-.04)))*(1.1-float(i)*.16);}
      vec2 g=abs(fract(p/4.)-.5);b*=1.-.3*smoothstep(.47,.49,max(g.x,g.y));return b;}
    vec3 ciel(vec2 p){ // fin d'après-midi : bleu profond en haut, or à l'horizon, vrais nuages éclairés par le côté
      float y=smoothstep(-6.,30.,p.y);vec3 b=mix(vec3(.85,.62,.45),vec3(.2,.42,.9),smoothstep(-.05,.17,y));b=mix(b,vec3(.03,.13,.62),smoothstep(.25,1.,y));
      vec2 so=p-vec2(-34.,8.);b+=vec3(1.,.55,.2)*exp(-dot(so,so)*.0016)*1.1;
      vec2 q=vec2(p.x*.045+temps*.006,p.y*.1);vec2 dq=vec2(-.09,.05);float n=fb(q*1.7),m=fb((q+dq)*1.7),c=smoothstep(.47,.66,n)*smoothstep(-2.,9.,p.y);
      vec3 k=mix(vec3(.62,.5,.68),vec3(1.5,1.12,.82),clamp((n-m)*5.+.6,0.,1.));return mix(b,k,c*.92);}
    // la place : bandes claires et sombres, de largeurs irrégulières
    vec3 place(vec2 g){float k=dot(g,vec2(.42,.91))/1.5,f=fwidth(k)+.004,id=floor(k),c=fract(k),l=.3+.42*al(vec2(id,7.)),m=smoothstep(0.,f,c)*smoothstep(l+f,l,c);
      float t=al(floor(g*16.)),loin=clamp(1.-fwidth(g.x)*9.,0.,1.),j=gr(vec2(dot(g,vec2(.91,-.42))/3.4,k/3.),.006);
      float u=.72+.55*fb(g*.55);return mix(vec3(.15,.125,.115)*(1.+(t-.5)*.8*loin),vec3(.56,.44,.32)*(1.+(t-.5)*.14*loin),m)*(1.-.45*j)*u;}
    vec3 bois(vec2 p,float l){float id=floor(p.y/l),f=fract(p.y/l),h=al(vec2(id,3.));vec2 q=vec2(p.x*.22+h*40.,p.y*1.6);float a=fb(q+vec2(0.,fb(q*vec2(1.4,.5))*2.2)),v=sin((q.y+a*3.4)*9.)*.5+.5,g=fb(vec2(p.x*1.1+h*9.,p.y*26.));vec3 b=mix(vec3(.3,.125,.045),vec3(.74,.42,.19),clamp(.32+.5*a+.22*v,0.,1.))*(.72+.5*g)*(.82+.36*h);float e=fwidth(p.y)/l+.012;return b*(1.-.75*smoothstep(e*1.6,0.,min(f,1.-f)));}
    void main(){
      if(mode==2.){s=vec4(monde>1.5?ciel(w.xy*.67-vec2(0.,2.5)):monde>.5?baies(w.xy):fond(w.xy),1.);return;}
      vec3 b=c*teinte;if(lum>0.){s=vec4(b*lum,1.)*alpha;return;}
      vec3 N=normalize(gl_FrontFacing?n:-n),V=normalize(oeil-w),L=dirL,H=normalize(L+V);float R=rug,me=metal,oc=1.;
      float loinF=clamp(1.-fwidth(w.x)*6.,0.,1.);
      if(mode==1.){vec2 g=w.xz;me=0.;
        if(monde<.5){b=bois(g*vec2(.32,.32),1.7)*.95;R=.45;vec2 m=abs(g-vec2(0.,-3.))-vec2(24.,13.);float t=smoothstep(.06,-.06,max(m.x,m.y));vec3 v=mix(vec3(.004,.055,.4),vec3(.5,.7,1.),gr(g/2.,.007)*.45+gr(g/10.,.004)*.5);v=mix(v,vec3(.7,.85,1.),smoothstep(.12,.05,abs(max(m.x,m.y)+.9))*.8);b=mix(b,v,t);R=mix(R,.6,t);oc=mix(.45,1.,smoothstep(.2,2.5,max((abs(w.x)-8.)*.8,abs(w.z+1.)-3.)));}
        else if(monde<1.5){vec2 c=abs(fract(g/3.2)-.5);float j=smoothstep(.47,.49,max(c.x,c.y));b=mix(vec3(.05,.045,.1),vec3(.01),j)*(.8+.4*al(floor(g/3.2)));R=.12+.1*fb(g*.8);oc=.8;}
        else{b=place(g);if(g.y<-9.){vec2 c=vec2(g.x*1.7+.5*mod(floor(g.y*1.7),2.),g.y*1.7);b=vec3(.2,.16,.13)*(.6+.75*al(floor(c)))*(1.-.6*gr(c,.06));}R=.7;}}
      if(mode==5.&&N.y>.9){vec2 g=w.xz/.5;vec2 f=abs(fract(g)-.5);float o=smoothstep(.3,.36,max(f.x,f.y));b=mix(b*.12,b,clamp(o+fwidth(g.x)*1.5,0.,1.));}
      if(mode==6.&&abs(N.y)<.5){vec2 g=vec2((abs(N.z)>.5?w.x:w.z)/.62,w.y/.2);g.x+=.5*mod(floor(g.y),2.);vec2 f=fract(g)-.5;float j=max(smoothstep(.43,.48,abs(f.x)*1.03),smoothstep(.36,.46,abs(f.y))),h=al(floor(g)),k=al(floor(g)+31.);b=mix(b*(.55+.75*h)*mix(vec3(1.),vec3(.7,.6,.75),step(.86,k))*mix(vec3(1.),vec3(1.25,1.15,.8),step(k,.2)),vec3(.42,.35,.28),j*.8*loinF)*(.7+.55*fb(w.xy*.9));vec2 t=smoothstep(.34,.5,abs(f))*sign(f)*loinF;N=normalize(N+vec3(t.x*.35,t.y*.55,0.));R=.82;}
      if(mode==10.){vec2 g=N.y>.6?w.xz:abs(N.x)>.6?w.zy*vec2(1.,3.):w.xy*vec2(1.,3.);b=bois(g,N.y>.6?1.35:4.);R=.34+.2*fb(g*3.);}
      if(mode==11.){ // feuillage
        float h=fb(w.xy*3.+w.z*2.);b*=.55+1.*h;N=normalize(N+vec3(br(w.xy*7.)-.5,br(w.yz*7.)-.5,br(w.zx*7.)-.5)*1.1);R=.7;}
      if(mode==4.&&N.y>.9){b=mix(b,vec3(.02,.1,.85),gr(w.xz/1.5,.006)*.6);}
      if(mode==7.&&N.y>.9)b=place(w.xz);
      if(mode==8.&&abs(N.y)<.5){vec2 g=vec2(w.x/1.5,w.y/.62);g.x+=.5*mod(floor(g.y),2.);b*=(.84+.26*al(floor(g)))*(1.-.4*gr(g,.012)*loinF)*(.68+.52*fb(w.xy*.55))*(.82+.28*br(vec2(w.x*2.6,w.y*.22)));N=normalize(N+vec3(fb(w.xy*5.)-.5,fb(w.yx*5.+4.)-.5,0.)*.22*loinF);R=.85;}
      if(mode==9.){ // mur-rideau : chaque vitre reflète un peu de travers le ciel et les façades d'en face
        vec2 g=c.rg*vec2(13.,9.),id=floor(g),f=fract(g);float a=al(id+3.);vec2 p=g+vec2((a-.5)*.5,(al(id+9.)-.5)*.35);float h=4.1+2.1*step(.45,al(vec2(floor(p.x/3.1),2.)))+.5*step(.6,fract(p.x/3.1));
        vec3 v=mix(vec3(1.3,.78,.4),vec3(.1,.3,.85),clamp((p.y-3.6)/4.5,0.,1.));vec3 fa=vec3(.5,.3,.16)*(1.-.75*step(.3,fract(p.x*.95))*step(fract(p.x*.95),.62)*step(.25,fract(p.y*.8))*step(fract(p.y*.8),.8));v=mix(v,fa,smoothstep(h+.05,h-.05,p.y))*(.75+.4*a);
        float k=max(smoothstep(.44,.47,abs(f.x-.5)),smoothstep(.44,.47,abs(f.y-.5)));s=vec4(mix(mix(v,vec3(.02,.025,.035),k),brume,.05),1.);return;}
      if(couches>0.){float f=hy*30.,q=fwidth(f),k=clamp(1.-q*1.6,0.,1.);N=normalize(N+vec3(0.,sin(f*6.2832)*.075*k,0.));}
      float o=ombre()*ombreF(N),nl=max(0.,dot(N,L)),nv=max(.02,dot(N,V)),nh=max(0.,dot(N,H)),vh=max(0.,dot(V,H)),a2=R*R*R*R;
      vec3 F0=mix(vec3(.045),b,me),F=F0+(1.-F0)*pow(1.-vh,5.);
      float D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.)),k=(R+1.)*(R+1.)/8.,G=1./((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.);
      float wrap=max(0.,(dot(N,L)+.18)/1.18);
      vec3 q=(b*(1.-me)*mix(nl,wrap,.6)/3.14159+min(D*G,14.)*F*nl)*soleil*o;
      vec3 amb=mix(ambB,ambH,N.y*.5+.5);if(monde<-.5)amb+=VERT*.07*max(0.,-N.x)+ROSE*.09*max(0.,N.x)+vec3(.2,.21,.25)*max(0.,N.z);else if(monde>.5&&monde<1.5)amb+=vec3(0.,.5,.62)*.5*max(0.,-N.x)+vec3(.8,.08,.6)*.5*max(0.,N.x)+vec3(.2,.18,.32)*max(0.,N.z);else amb+=ambH*.35*max(0.,N.z);
      for(int i=0;i<4;i++){vec3 v=pl[i]-w;float d2=dot(v,v);v*=inversesqrt(d2);vec3 h=normalize(v+V);q+=(b*(1.-me)*max(0.,dot(N,v))*.32+pow(max(0.,dot(N,h)),mix(120.,8.,R))*F0*(1.6-R))*pc[i]/(1.+d2*.06);}
      q+=b*(1.-me)*amb*oc*mix(.8,1.,o);
      vec3 Fe=F0+(max(vec3(1.-R),F0)-F0)*pow(1.-nv,5.);q+=.8*env(reflect(-V,N),R)*Fe*oc*mix(.6,1.,o)*(1.-R*.35);
      float ri=pow(1.-nv,3.5)*smoothstep(-.2,.6,-N.z+.5);if(couches>0.)q+=(monde<-.5?1.:monde>.5&&monde<1.5?.8:.22)*ri*(VERT*smoothstep(0.,.7,-N.x)*.55+ROSE*smoothstep(0.,.7,N.x)*.7+vec3(.25,.4,1.)*.35);
      float di=length(oeil-w);
      if(mode==1.)q=mix(q,brume,smoothstep(monde>.5?34.:30.,monde>.5?95.:75.,length(w.xz-vec2(0,4)))*.8);else q=mix(q,brume,clamp((di-fd)/(monde>1.5?480.:monde>.5?90.:140.),0.,.45));
      q=mix(q,vec3(2.2),flash);if(usil>0.)q=mix(q,sil,usil);
      s=vec4(q,1.)*alpha;}`);
  const quadV = 'out vec2 uv;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}';
  const pFlou = prog(quadV, 'uniform sampler2D t;uniform vec2 d;uniform float seuil;in vec2 uv;out vec4 s;void main(){vec3 a=vec3(0);float g=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)/14.);vec3 c=min(texture(t,uv+d*float(i)).rgb,vec3(8.));if(seuil>0.)c*=smoothstep(seuil,seuil+.6,max(c.r,max(c.g,c.b)));a+=c*k;g+=k;}s=vec4(a/g,1.);}');
  const LIN = 'float lin(float d){return 220./(220.5-(2.*d-1.)*219.5);}'; // distance réelle, de .5 à 220
  // creux et contacts assombris, calculés à partir de la profondeur
  const pAo = prog(quadV, 'uniform highp sampler2D z;uniform vec2 px;uniform vec2 pr;in vec2 uv;out vec4 s;' + LIN + `vec3 P(vec2 u){float d=lin(textureLod(z,u,0.).r);return vec3((u*2.-1.)*pr*d,-d);}
    void main(){vec3 p=P(uv);if(-p.z>90.){s=vec4(1.);return;}vec3 a=P(uv+vec2(px.x,0.))-p,b=p-P(uv-vec2(px.x,0.)),c=P(uv+vec2(0.,px.y))-p,e=p-P(uv-vec2(0.,px.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));
      float o=0.,t=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))*6.283,R=1.5+.02*-p.z;for(int i=0;i<12;i++){float k=(float(i)+.5)/12.,g=float(i)*2.4+t;vec3 v=P(uv+vec2(cos(g),sin(g))*k*R/(-p.z*pr*2.))-p;float d=dot(v,v);o+=max(0.,dot(v,n)-.04-.0016*-p.z)/(d+.12)*smoothstep(R*R*2.2,0.,d);}s=vec4(clamp(1.-o*.21,0.,1.));}`);
  const pLis = prog(quadV, 'uniform sampler2D t;uniform highp sampler2D z;uniform vec2 px;in vec2 uv;out vec4 s;' + LIN + 'void main(){float d=lin(texture(z,uv).r),a=0.,g=0.;for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){vec2 u=uv+vec2(x,y)*px;float k=exp(-abs(lin(textureLod(z,u,0.).r)-d)*3./(1.+d*.05));a+=texture(t,u).r*k;g+=k;}s=vec4(a/g);}');
  // arrière-plan flou, comme sur une photo de maquette
  const COC = LIN + 'uniform vec2 net;float coc(vec2 u){return clamp((lin(textureLod(z,u,0.).r)-net.x)*net.y,0.,1.);}';
  const pPre = prog(quadV, 'uniform sampler2D t;uniform highp sampler2D z;uniform vec2 px;in vec2 uv;out vec4 s;' + COC + 'void main(){s=vec4(0);for(int i=0;i<4;i++){vec2 u=uv+(vec2(i&1,i>>1)-.5)*px*2.;float c=coc(u)+.001;s+=vec4(min(texture(t,u).rgb,vec3(6.))*c,c)*.25;}}');
  const pBok = prog(quadV, 'uniform sampler2D t;uniform highp sampler2D z;uniform vec2 px;in vec2 uv;out vec4 s;' + COC + 'void main(){float r=max(.15,coc(uv));vec4 a=vec4(0);for(int i=0;i<36;i++){float g=float(i)*2.39996,q=sqrt((float(i)+.5)/36.);a+=texture(t,uv+vec2(cos(g),sin(g))*q*r*px);}s=a/36.;}');
  const pFin = prog(quadV, `uniform sampler2D t,b1,b2,tao,td;uniform highp sampler2D z;uniform float bloom,grade,ao,dof;uniform vec3 ton;in vec2 uv;out vec4 s;${COC}void main(){vec4 c=texture(t,uv);vec3 q=c.rgb;
    if(ao>0.){float a=texture(tao,uv).r;q*=mix(vec3(1.),mix(vec3(a*a,a*a*1.02,a*(.45+.55*a)),vec3(1.),smoothstep(1.4,3.,max(q.r,max(q.g,q.b)))),ao);}
    if(dof>0.){vec4 d=texture(td,uv);q=mix(q,d.rgb/max(d.a,.001),smoothstep(.04,.45,coc(uv)));}
    if(bloom>0.)q+=(texture(b1,uv).rgb*.5+texture(b2,uv).rgb*.5)*bloom;
    q*=.92;q=clamp((q*(2.51*q+.03))/(q*(2.43*q+.59)+.14),0.,1.);vec2 e=uv-.5;q*=1.-grade*dot(e,e)*.32;q=pow(q,vec3(1./2.2));
    if(grade>0.){float l=dot(q,vec3(.3,.59,.11));q=max(vec3(0.),mix(vec3(l),q,ton.x));q=mix(q,q*q*(3.-2.*q),ton.y);q+=(l-.45)*vec3(.05,.012,-.05)*ton.z;}
    q+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/255.*c.a;s=vec4(q,c.a);}`);
  const pOmbre = prog(A + 'void main(){gl_Position=vp*m*vec4(P,1.);}', 'void main(){}');
  // image intermédiaire en haute dynamique, anticrénelée
  const hdr = !!gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); const FI = hdr ? gl.RGBA16F : gl.RGBA8, vaoV = gl.createVertexArray(), MS = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
  const cible = () => { const t = gl.createTexture(), f = gl.createFramebuffer(); return { t, f, w: 0, h: 0 }; }, taille = (c, w, h) => { if (c.w === w && c.h === h) return; c.w = w; c.h = h; gl.deleteTexture(c.t); c.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, c.t); gl.texStorage2D(gl.TEXTURE_2D, 1, FI, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c.t, 0); };
  const cNet = cible(), c1 = cible(), c1b = cible(), c2 = cible(), c2b = cible(), cAo = cible(), cAob = cible(), cP = cible(), cB = cible(), zF = gl.createFramebuffer(); let zT = null, ms = { f: gl.createFramebuffer(), c: gl.createRenderbuffer(), d: gl.createRenderbuffer(), w: 0, h: 0 };
  function prepare(w, h) {
    taille(cNet, w, h); const w1 = Math.max(1, w >> 2), h1 = Math.max(1, h >> 2), w2 = Math.max(1, w >> 4), h2 = Math.max(1, h >> 4); taille(c1, w1, h1); taille(c1b, w1, h1); taille(c2, w2, h2); taille(c2b, w2, h2); taille(cAo, Math.max(1, w >> 1), Math.max(1, h >> 1)); taille(cAob, Math.max(1, w >> 1), Math.max(1, h >> 1)); taille(cP, w1, h1); taille(cB, w1, h1);
    if (ms.w !== w || ms.h !== h) { ms.w = w; ms.h = h; gl.bindFramebuffer(gl.FRAMEBUFFER, ms.f); gl.bindRenderbuffer(gl.RENDERBUFFER, ms.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, MS, FI, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, ms.c); gl.bindRenderbuffer(gl.RENDERBUFFER, ms.d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, MS, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, ms.d);
      if (zT) gl.deleteTexture(zT); zT = texProf(w, h, false); gl.bindFramebuffer(gl.FRAMEBUFFER, zF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, zT, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
  }
  const passe = (p, but, w, h, tx, u) => { gl.bindFramebuffer(gl.FRAMEBUFFER, but); gl.viewport(0, 0, w, h); gl.useProgram(p.p); tx.forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(p.u[n], i); }); u(p.u); gl.bindVertexArray(vaoV); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0); };
  const TO = 2048;
  function texProf(w, h, cmp) { const t = gl.createTexture(), f = cmp ? gl.LINEAR : gl.NEAREST; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], ...(cmp ? [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]] : [])]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
  const [tex, texF] = [0, 1].map(() => texProf(TO, TO, true)), [fb, fbF] = [tex, texF].map(t => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); return f; }); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  function maille(g) {
    const n = g.p.length / 9, V = new Float32Array(n * 3 * 12), F = [];
    if (!g.lisse) { for (let t = 0; t < n; t++) { const i = t * 9, p = g.p, u = [p[i+3]-p[i], p[i+4]-p[i+1], p[i+5]-p[i+2]], v = [p[i+6]-p[i], p[i+7]-p[i+1], p[i+8]-p[i+2]], N = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]], l = Math.hypot(...N) || 1; for (let k = 0; k < 3; k++) for (let c = 0, j = (t*3+k)*12; c < 3; c++) { V[j+c] = p[i+k*3+c]; V[j+3+c] = N[c]/l; V[j+6+c] = g.c[i+k*3+c]; } } return envoie(V, n); }
    const pos = new Map(), cle = i => Math.round(g.p[i]*2000) + ',' + Math.round(g.p[i+1]*2000) + ',' + Math.round(g.p[i+2]*2000), cl = [];
    for (let t = 0; t < n; t++) { const i = t * 9, a = g.p.slice(i, i+3), b = g.p.slice(i+3, i+6), c = g.p.slice(i+6, i+9), u = b.map((x, k) => x-a[k]), v = c.map((x, k) => x-a[k]), N = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]], l = Math.hypot(...N) || 1; F.push([N[0]/l, N[1]/l, N[2]/l, l]);
      for (let k = 0; k < 3; k++) { const q = cle(i + k*3); cl.push(q); let e = pos.get(q); if (!e) pos.set(q, e = []); e.push(t); } }
    const seuil = Math.cos(g.lisse * Math.PI / 180);
    for (let j = 0; j < n * 3; j++) { const t = j / 3 | 0, f = F[t], S = [0,0,0], O = [0,0,0], vu = [];
      for (const q of pos.get(cl[j])) { const h = F[q]; if (g.lisse && h[0]*f[0]+h[1]*f[1]+h[2]*f[2] > seuil) for (let k = 0; k < 3; k++) S[k] += h[k]*h[3]; if (!vu.some(o => o[0]*h[0]+o[1]*h[1]+o[2]*h[2] > .95)) { vu.push(h); for (let k = 0; k < 3; k++) O[k] += h[k]; } }
      const N = g.lisse && Math.hypot(...S) ? S.map(x => x / Math.hypot(...S)) : f, ol = Math.hypot(...O) || 1;
      V.set([g.p[j*3], g.p[j*3+1], g.p[j*3+2], N[0], N[1], N[2], g.c[j*3], g.c[j*3+1], g.c[j*3+2], O[0]/ol, O[1]/ol, O[2]/ol], j*12); }
    return envoie(V, n);
  }
  function envoie(V, n) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, V, gl.STATIC_DRAW);
    for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 48, i * 12); } gl.bindVertexArray(null);
    return { vao, n: n * 3 };
  }
  // un éclairage par décor. net = [début du flou, vitesse], ton = [saturation, contraste, chaleur]
  const U = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, STUDIO = U([-.45, .8, .62]), L0 = [0, -99, 0], N0 = [0, 0, 0];
  const MONDES = [
    { dir: U([-.72, .78, .5]), soleil: [3.7,3.1,2.3], ambH: [.34,.33,.36], ambB: [.26,.15,.08], brume: [.5,.3,.16], net: [7, .034], ton: [1.12, .32, .8], lampes: [[-9, 7, -9], [11, 8, 5], L0, L0], couls: [[7, 3.6, 1.2], [1.6, 1.2, .8], N0, N0] },
    { dir: U([-.3, .9, .45]), soleil: [3.1,3.0,3.7], ambH: [.42,.4,.66], ambB: [.24,.1,.38], brume: [.12,.035,.3], net: [9, .022], ton: [1.12, .3, 0], lampes: [[-13, 5, 3], [13, 5, 3], [0, 6, -9], [0, 12, 4]], couls: [[.4, 5.6, 7.6], [7.6, .9, 5.6], [4, 1.8, 7], [4, 3.9, 4.4]] },
    { dir: U([-.86, .56, .46]), soleil: [5.2,3.5,1.85], ambH: [.24,.34,.62], ambB: [.2,.13,.09], brume: [.6,.5,.48], net: [18, .0085], ton: [1.16, .34, 1], lampes: [L0, L0, L0, L0], couls: [N0, N0, N0, N0] },
    { dir: STUDIO, soleil: [3.1,2.98,2.79], ambH: [.2,.24,.36], ambB: [.03,.06,.26], brume: [.004,.012,.085], net: [0, 0], ton: [1, 0, 0], lampes: [L0, L0, L0, L0], couls: [N0, N0, N0, N0] },
  ];
  let VP = null; const loinV = { m: -1, e: '', n: 0 }; // le décor bouge à peine : ses ombres sont refaites 2 ou 3 fois par seconde
  const BLANC = [1,1,1], NOIR = [.012,.014,.06];
  let file = [];
  const dessine = (me, m, o) => file.push({ me, m, o: o || {} });
  // cam : {oeil, cible, fov, brume, fond?}
  function rendre(cam, temps, w, h) {
    const Mo = MONDES[cam.simple ? 3 : cam.monde | 0], LP = Mo.dir.map((v, i) => cam.cible[i] * (i < 2 ? 1 : 0) + v * 40), O = cam.ombre || 17;
    const ls = M.mul(M.ortho(O, O, 1, 90), M.vue(LP, [cam.cible[0], cam.cible[1], 0]));
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.disable(gl.BLEND); gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, TO, TO); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(pOmbre.p); gl.uniformMatrix4fv(pOmbre.u.vp, false, ls);
    const joue = (l, f) => { for (const d of l) { f(d); gl.frontFace(d.o.miroir ? gl.CW : gl.CCW); gl.bindVertexArray(d.me.vao); gl.drawArrays(gl.TRIANGLES, 0, d.me.n); } };
    const porte = d => !(d.o.mode > 0 && d.o.mode < 3) && !d.o.lum && !(d.o.alpha < .9) && !d.o.fixe;
    joue(file.filter(d => !d.o.sansOmbre && porte(d)), d => gl.uniformMatrix4fv(pOmbre.u.m, false, d.m));
    // le décor lointain a sa propre carte d'ombres, plus large
    const lsF = M.mul(M.ortho(46, 46, 1, 170), M.vue(Mo.dir.map((v, i) => [0, 2, -26][i] + v * 85), [0, 2, -26])); if (!cam.simple) { const neuf = loinV.m !== cam.monde || loinV.e !== cam.e || --loinV.n < 0; if (neuf) { Object.assign(loinV, { m: cam.monde, e: cam.e, n: 24 }); gl.bindFramebuffer(gl.FRAMEBUFFER, fbF); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(pOmbre.u.vp, false, lsF); joue(file.filter(d => d.o.sansOmbre && porte(d)), d => gl.uniformMatrix4fv(pOmbre.u.m, false, d.m)); } }
    prepare(w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, ms.f); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const u = pMain.u; gl.useProgram(pMain.p); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texF); gl.uniform1i(u.omF, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u.om, 0);
    gl.uniformMatrix4fv(u.lsF, false, lsF); gl.uniform3fv(u.dirL, Mo.dir); gl.uniform3fv(u['pl[0]'], Mo.lampes.flat()); gl.uniform3fv(u['pc[0]'], Mo.couls.flat());
    VP = M.mul(M.persp(cam.fov, w / h, .5, 220), M.vue(cam.oeil, cam.cible)); gl.uniformMatrix4fv(u.vp, false, VP); gl.uniformMatrix4fv(u.ls, false, ls);
    gl.uniform3fv(u.oeil, cam.oeil); gl.uniform3fv(u.brume, Mo.brume); gl.uniform1f(u.ts, .05 / O); gl.uniform1f(u.temps, temps); gl.uniform1f(u.monde, cam.simple ? -1 : cam.monde | 0); gl.uniform3fv(u.soleil, Mo.soleil); gl.uniform3fv(u.ambH, Mo.ambH); gl.uniform3fv(u.ambB, Mo.ambB); gl.uniform1f(u.fd, Math.hypot(...cam.oeil.map((v, i) => v - cam.cible[i])) + 6);
    const regle = d => { const o = d.o; gl.uniformMatrix4fv(u.m, false, d.m); gl.uniform3fv(u.teinte, o.teinte || BLANC); gl.uniform1f(u.alpha, o.alpha === undefined ? 1 : o.alpha); gl.uniform1f(u.flash, o.flash || 0); gl.uniform1f(u.rug, o.rug === undefined ? .5 : o.rug); gl.uniform1f(u.metal, o.metal || 0); gl.uniform1f(u.mode, o.mode || 0); gl.uniform1f(u.lum, o.lum || 0); gl.uniform1f(u.couches, o.couches || 0); gl.uniform1f(u.usil, o.sil ? 1 : 0); gl.uniform3fv(u.sil, o.sil || BLANC); };
    const op = file.filter(d => !(d.o.alpha < 1)), tr = file.filter(d => d.o.alpha < 1); joue(op, regle);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); joue(tr, regle); gl.depthMask(true);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); file = [];
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, cNet.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.frontFace(gl.CCW);
    const riche = !cam.simple && !cam.leger, foc = Math.hypot(...cam.oeil.map((v, i) => v - cam.cible[i])), net = [foc + Mo.net[0], Mo.net[1]], T = Math.tan(cam.fov / 2), px = [1 / w, 1 / h];
    if (riche) {
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, zF); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      passe(pAo, cAo.f, cAo.w, cAo.h, [['z', zT]], u => { gl.uniform2f(u.px, 1 / w, 1 / h); gl.uniform2f(u.pr, T * w / h, T); });
      passe(pLis, cAob.f, cAob.w, cAob.h, [['t', cAo.t], ['z', zT]], u => gl.uniform2f(u.px, 1 / cAo.w, 1 / cAo.h));
      passe(pPre, cP.f, cP.w, cP.h, [['t', cNet.t], ['z', zT]], u => { gl.uniform2fv(u.px, px); gl.uniform2fv(u.net, net); });
      passe(pBok, cB.f, cB.w, cB.h, [['t', cP.t], ['z', zT]], u => { gl.uniform2f(u.px, .013 * h / w, .013); gl.uniform2fv(u.net, net); });
    }
    if (!cam.simple) { const f = (a, b, dx, dy, se) => passe(pFlou, b.f, b.w, b.h, [['t', a.t]], u => { gl.uniform2f(u.d, dx, dy); gl.uniform1f(u.seuil, se); }); f(cNet, c1b, 1.6 / c1.w, 0, 1.35); f(c1b, c1, 0, 1.6 / c1.h, 0); f(c1, c2b, 1.4 / c2.w, 0, 0); f(c2b, c2, 0, 1.4 / c2.h, 0); }
    passe(pFin, null, w, h, [['t', cNet.t], ['b1', c1.t], ['b2', c2.t], ['tao', cAob.t], ['td', cB.t], ['z', zT]], u => { gl.uniform1f(u.ao, riche ? 1 : 0); gl.uniform1f(u.dof, riche ? 1 : 0); gl.uniform2fv(u.net, net); gl.uniform3fv(u.ton, Mo.ton); gl.uniform1f(u.bloom, cam.simple ? 0 : .55); gl.uniform1f(u.grade, cam.simple ? 0 : 1); }); gl.bindVertexArray(null);
  }
  // position à l'écran (0 à 1) d'un point du monde
  const ecran = (x, y, z) => { const k = i => VP[i] * x + VP[4+i] * y + VP[8+i] * z + VP[12+i], q = k(3); return [k(0) / q * .5 + .5, .5 - k(1) / q * .5]; };
  return { ecran, gl, maille, dessine, rendre, vide: () => { file = []; } };
}
return { M, Geo, creer, hex };
})();
