const C=require('../combat.js');const ty=['pixel','kubik','turbo'];
function match(a,b,na,nb,g,eq){const js=eq?[0,1,0,1].map((e,i)=>({type:ty[(g+i)%3],equipe:e})):[{type:a},{type:b}];const s=C.creer({joueurs:js,graine:g,compte:0});
 const ia=js.map((_,i)=>C.creerIA((eq?i%2:i)?nb:na,g*31+i*977));let n=0;const ev={};
 while(!s.fini&&n<36000){C.tick(s,ia.map((f,i)=>f(s,i)));for(const e of s.ev){ev[e.e]=(ev[e.e]||0)+1;if(e.e=='ko')(s.kos=s.kos||[]).push(Math.round(e.y))}for(const f of s.f)if(!isFinite(f.x+f.y+f.vx+f.rx+f.dmg))throw 'NaN';n++}
 return {g:s.gagnant,n,ev,h:JSON.stringify(s.f.map(f=>[f.x,f.y,f.dmg]))}}
// déterminisme
console.log('déterministe',match('pixel','turbo',3,3,5).h===match('pixel','turbo',3,3,5).h);
for(const a of ty)for(const b of ty)if(a<b){let w=0,t=0,nul=0,ev={};for(let g=1;g<=40;g++){const r=match(a,b,3,3,g);r.g===0?w++:r.g<0||r.n>=36000?nul++:0;t+=r.n;for(const k in r.ev)ev[k]=(ev[k]||0)+r.ev[k]/40|0}console.log(a,'bat',b,w,'/40 non finis',nul,'durée',(t/40/60).toFixed(0)+'s',JSON.stringify(ev))}
let w=0;for(let g=1;g<=30;g++)w+=match('turbo','turbo',3,1,g).g===0;console.log('niv3 vs niv1',w,'/30');w=0;for(let g=1;g<=30;g++)w+=match('turbo','turbo',2,1,g).g===0;console.log('niv2 vs niv1',w,'/30');
let m=0;for(let g=1;g<=10;g++){const r=match(0,0,2,2,g,1);m+=r.n}console.log('2v2',(m/600).toFixed(0)+'s');
// chaque coup touche et ne fait pas planter ; % de KO d'un smash avant, chargé ou non
for(const a of ty){const o=[];for(const [nm,k] of [['jab',32],['cote',34],['haut',36],['bas',40],['smC',128|2],['smH',132],['smB',136],['sN',64],['sC',66],['sH',68],['sB',72]]){const s=C.creer({joueurs:[{type:a},{type:'turbo'}],compte:0});s.f[0].x=0;s.f[1].x=1.5;s.f[0].dir=1;if(nm=='haut'||nm=='smH')s.f[1].x=.4;let t=0;for(let n=0;n<130;n++){C.tick(s,[n<2?k:0,0])}o.push(nm+':'+s.f[1].dmg.toFixed(1))}console.log(a,o.join(' '));
 for(const [nm,k] of [['smash avant',130],['côté',34],['smash haut',132]]){let p=20;for(;p<300;p+=5){const s=C.creer({joueurs:[{type:a},{type:'turbo'}],compte:0});s.f[0].x=0;s.f[1].x=nm=='smash haut'?.4:1.4;s.f[1].dmg=p;let ko=0;for(let n=0;n<200;n++){C.tick(s,[n<2?k:0,0]);if(s.ev.some(e=>e.e=='ko'))ko=1}if(ko)break}console.log('   KO depuis le centre',nm,p+'%')}}
