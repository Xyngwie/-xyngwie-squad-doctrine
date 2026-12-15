'use strict';
// 部屋突入シミュレーター本体。ツーマンセル小部屋デモ（claude.ai のページ）から取り出したもの。
// 部屋の形は addLayout(name, json) で登録する。乱数は setRandom(fn) で差し替えられる。
// Parametrized version of the demo sim. With O={} it must reproduce orig.js exactly (same RNG stream).
// O.phys  : test1  (friendly line of fire, body collision, flashbang affects teammates incl. doorway)
// O.layout: test2  ('std' | 'corner' | 'L' | 'furn')
// O.stack : test2  ('L' = stack on the door's left side (original) | 'R')
// O.enemy : test3  (suspicious/alert levels, cover retreat, pre-aim bonus)
// O.pre   : sequential mode {A:{read,stack,quiet},B:...}; O.decide(st,op)->action index, called after the door is open
// O.swing : door leaves {A:'Li'|'Lo'|'Ri'|'Ro', B:...}  hinge on the door's L/R side seen from outside, i=inward o=outward
let _rand=Math.random;const rnd=()=>_rand();
function setRandom(f){_rand=f||Math.random}
const OPC=['a','b','c','d'];
const DT=1/30,TMAX=20,D2R=Math.PI/180,R=1.7;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],mul=(a,k)=>[a[0]*k,a[1]*k],len=a=>Math.hypot(a[0],a[1]),ang=a=>Math.atan2(a[1],a[0]);
const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
const turn=(c,g,m)=>{const d=wrap(g-c);return Math.abs(d)<=m?g:c+Math.sign(d)*m};
const inCone=(f,v,h)=>Math.abs(wrap(ang(v)-f))<=h;
const ACTS=[{m:'Q',s:'L',t:'静かに開けて即入る・左へ'},{m:'Q',s:'R',t:'静かに開けて即入る・右へ'},{m:'D',s:'L',t:'フラッシュバン突入・左へ'},{m:'D',s:'R',t:'フラッシュバン突入・右へ'},{m:'S',s:'L',t:'静かに開けて左側からパイ→左へ'},{m:'S',s:'R',t:'静かに開けて右側からパイ→右へ'}];
const QUIET_OPEN=1.2,LOUD_OPEN=.4,HEAR=.2,FUSE=1.2,FLASH_R=4,FLASH_T=2;
const NA=36,READ_T=1.0,READ_HEAR=.1,LEAF_HIT=1/3,BLIND_T=1.5,NAMES=['α','β','γ','δ'];
const A1=a=>ACTS[a/6|0],A2=a=>ACTS[a%6];

/* ---------- rooms ---------- */
const LAYOUTS={};
function prepLayout(L){
  for(const id in L.doors){const d=L.doors[id];d.id=id;d.l=[d.n[1],-d.n[0]]}
  // wall segments with door gaps
  const segs=[];const P=L.poly;
  for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],e=sub(b,a),el=len(e),u=mul(e,1/el);
    const cuts=[];for(const d of Object.values(L.doors)){const v=sub(d.c,a),t=v[0]*u[0]+v[1]*u[1],perp=Math.abs(v[0]*u[1]-v[1]*u[0]);if(perp<1e-6&&t>0&&t<el)cuts.push(t)}
    cuts.sort((x,y)=>x-y);let s=0;for(const t of cuts){segs.push([add(a,mul(u,s)),add(a,mul(u,t-.45))]);s=t+.45}segs.push([add(a,mul(u,s)),b])}
  L.wallSegs=segs.slice();
  for(const[x0,y0,x1,y1]of L.obst)segs.push([[x0,y0],[x1,y0]],[[x1,y0],[x1,y1]],[[x1,y1],[x0,y1]],[[x0,y1],[x0,y0]]);
  L.base=segs;
  // corners (convex) for cover
  L.corners=[];for(let i=0;i<P.length;i++){const p=P[i],a=P[(i+P.length-1)%P.length],b=P[(i+1)%P.length];const c=(p[0]-a[0])*(b[1]-p[1])-(p[1]-a[1])*(b[0]-p[0]);if(c>0){const ia=sub(a,p),ib=sub(b,p);L.corners.push(add(p,add(mul(ia,.6/len(ia)),mul(ib,.6/len(ib)))))}
    // へこんだ角（L字の内側の角など）：壁を回り込むための点を部屋の内側に置く
    else if(c<0){L.concave=true;const ia=sub(a,p),ib=sub(b,p),v=add(mul(ia,-1/len(ia)),mul(ib,-1/len(ib)));L.corners.push(add(p,mul(v,.6/len(v))))}}
  for(const[x0,y0,x1,y1]of L.obst)for(const q of[[x0-.5,y0-.5],[x1+.5,y0-.5],[x1+.5,y1+.5],[x0-.5,y1+.5],[(x0+x1)/2,y0-.5],[(x0+x1)/2,y1+.5],[x0-.5,(y0+y1)/2],[x1+.5,(y0+y1)/2]])L.corners.push(q);
}
// 部屋JSONを計算用の形にする（登録はしない）。座標は左下が(0,0)になるようずらし、ずらした量を L.offset に残す
function prepareLayout(name,def){const L=JSON.parse(JSON.stringify(def));L.layout=name;L.obst=L.obst||[];
  const xs=L.poly.map(p=>p[0]),ys=L.poly.map(p=>p[1]),x0=Math.min(...xs),y0=Math.min(...ys);
  L.offset=[x0,y0];L.poly=L.poly.map(([x,y])=>[x-x0,y-y0]);for(const id in L.doors)L.doors[id].c=[L.doors[id].c[0]-x0,L.doors[id].c[1]-y0];
  L.obst=L.obst.map(([a,b,c,d])=>[a-x0,b-y0,c-x0,d-y0]);L.W=Math.max(...xs)-x0;L.H=Math.max(...ys)-y0;
  prepLayout(L);
  const cen=[L.poly.reduce((t,p)=>t+p[0],0)/L.poly.length,L.poly.reduce((t,p)=>t+p[1],0)/L.poly.length],d0=Object.values(L.doors)[0];
  L.inner=pip(L.poly,cen)&&!nearWall(L,cen,.5)?cen:add(d0.c,mul(d0.n,1));
  return L}
function addLayout(name,def){const L=prepareLayout(name,def);LAYOUTS[name]=L;return L}
function pip(P,p){let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
const inObst=(L,p,m)=>L.obst.some(([x0,y0,x1,y1])=>p[0]>x0-m&&p[0]<x1+m&&p[1]>y0-m&&p[1]<y1+m);
const OBM=.25;
// 壁を横切るか（へこんだ部屋だけで使う。ドアの開口部は壁に含まれない）
function crossW(L,p,q){for(const[a,b]of L.wallSegs){if(cr(a,b,p)*cr(a,b,q)<0&&cr(p,q,a)*cr(p,q,b)<0)return true}return false}
function mvObst(L,from,to){if(!L.obst.length&&!L.concave)return to;const bad=q=>inObst(L,q,OBM)||(L.concave&&crossW(L,from,q));if(!bad(to))return to;const a=[to[0],from[1]],b=[from[0],to[1]];if(!bad(a))return a;if(!bad(b))return b;return from}
function segFree(L,p,q){if(L.concave&&crossW(L,p,q))return false;const d=Math.hypot(q[0]-p[0],q[1]-p[1]),n=Math.max(1,Math.ceil(d/.08));for(let i=1;i<n;i++){const t=i/n;if(inObst(L,[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t],OBM))return false}return true}
function route(L,p,q){if((!L.obst.length&&!L.concave)||segFree(L,p,q))return[q];const N=[p,...L.corners.filter(c=>pip(L.poly,c)&&!inObst(L,c,OBM+.05)),q],n=N.length,D=Array(n).fill(1e9),P=Array(n).fill(-1),U=Array(n).fill(false);D[0]=0;
  for(let it=0;it<n;it++){let u=-1;for(let i=0;i<n;i++)if(!U[i]&&(u<0||D[i]<D[u]))u=i;if(u<0||D[u]>=1e9)break;U[u]=true;if(u===n-1)break;for(let v=0;v<n;v++){if(U[v])continue;const w=Math.hypot(N[v][0]-N[u][0],N[v][1]-N[u][1]);if(D[u]+w<D[v]&&segFree(L,N[u],N[v])){D[v]=D[u]+w;P[v]=u}}}
  if(P[n-1]<0)return[q];const out=[];for(let v=n-1;v>0;v=P[v])out.unshift(N[v]);return out}
const distSeg=(p,a,b)=>{const ab=sub(b,a),t=Math.max(0,Math.min(1,((p[0]-a[0])*ab[0]+(p[1]-a[1])*ab[1])/(ab[0]*ab[0]+ab[1]*ab[1])));return len(sub(p,add(a,mul(ab,t))))};
const nearWall=(L,p,m)=>{for(let i=0;i<L.poly.length;i++)if(distSeg(p,L.poly[i],L.poly[(i+1)%L.poly.length])<m)return true;return false};

function leafOf(O,d,ext){const s=O.swing&&O.swing[d.id];if(!s)return null;const hs=s[0]==='L'?1:-1,inw=s[1]==='i',h0=add(d.c,mul(d.l,hs*.45));return[h0,add(h0,mul(d.n,(inw?1:-1)*(ext||.9)))]}
function walls(st){const L=st.L,s=L.base.slice();for(const d of Object.values(L.doors)){if(!st.open[d.id])s.push([add(d.c,mul(d.l,-.45)),add(d.c,mul(d.l,.45))]);else{const lf=leafOf(st.O,d);if(lf){lf.lf=1;s.push(lf)}}}return s}
const cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function los(st,p,q){for(const[a,b]of st.ws){if(cr(a,b,p)*cr(a,b,q)<0&&cr(p,q,a)*cr(p,q,b)<0)return false}return true}
// bullets pass through an open door leaf (sight and flash do not)
function losB(st,p,q){for(const w of st.ws){if(w.lf)continue;const[a,b]=w;if(cr(a,b,p)*cr(a,b,q)<0&&cr(p,q,a)*cr(p,q,b)<0)return false}return true}
// keep a target that just went behind a door leaf: fire through it for up to BLIND_T s
function keepT(st,s,o){if(!losB(st,s.pos,o.pos)){s.bt=0;return 0}if(los(st,s.pos,o.pos)){s.bt=0;return 1}s.bt=(s.bt||0)+DT;return s.bt<=BLIND_T?2:0}
function log(st,m){if(st.vis)st.logs.push(st.t.toFixed(1)+'秒 '+m)}
const inRoom=(st,p)=>pip(st.L.poly,p);
const clampIn=(st,p)=>{const L=st.L,q=[Math.min(L.W-.5,Math.max(.5,p[0])),Math.min(L.H-.5,Math.max(.5,p[1]))];
  if(!L.concave||(pip(L.poly,q)&&!nearWall(L,q,.5)))return q;
  // へこんだ部屋で外側に出た点は、部屋の内側の点との間で、壁から0.5m離れた内側まで戻す
  let a=L.inner,b=q;for(let i=0;i<20;i++){const m=mul(add(a,b),.5);if(pip(L.poly,m)&&!nearWall(L,m,.5))a=m;else b=m}return a};
const arcPos=(d,th)=>add(d.c,add(mul(d.n,-R*Math.cos(th)),mul(d.l,R*Math.sin(th))));

function build(st,op){
  const d=op.door,a=op.act,sv=a.s==='L'?d.l:mul(d.l,-1),T=[{k:'open',q:a.m!=='D'}];
  const a0=ang(sv),sg=(sv[0]*d.n[1]-sv[1]*d.n[0])>0?1:-1;
  const ef=ang(add(d.n,mul(sv,1.2))),entry=[{k:'go',to:add(d.c,mul(d.n,-.35)),sp:3,f:ef,ent:1},{k:'go',to:add(d.c,mul(d.n,.7)),sp:3,f:ef,inn:1},{k:'go',to:clampIn(st,add(add(d.c,mul(d.n,1.3)),mul(sv,1.8))),sp:2.6,f:ang(add(sv,mul(d.n,.4))),clr:1},{k:'scan',a0:a0-sg*.3,a1:a0+sg*(Math.PI+.3)}];
  const th=(a.s==='L'?70:-70)*D2R;
  if(a.m==='Q')T.push(...entry);
  else if(a.m==='D')T.push({k:'bang'},...entry);
  else T.push({k:'go',to:arcPos(d,th),sp:2,f:'door'},{k:'arc',a:th,b:-th*.15,sp:1.2},...entry);
  // walk around an open door leaf instead of through it
  const lf=leafOf(st.O,d,1.15);if(lf){const out=[];let p=op.pos;const sgn=st.O.swing[d.id][1]==='i'?1:-1,det=add(lf[0],mul(d.n,sgn*1.3));
    for(const t of T){if(t.k==='go'){if(cr(lf[0],lf[1],p)*cr(lf[0],lf[1],t.to)<0&&cr(p,t.to,lf[0])*cr(p,t.to,lf[1])<0){out.push({k:'go',to:det,sp:t.sp,f:t.f,ent:t.ent,det:1});t.ent=0;st.detour=(st.detour||0)+1}p=t.to}else if(t.k==='arc')p=arcPos(d,t.b);out.push(t)}
    return out}
  return T}
const stackOf=(O,d)=>(O.pre&&O.pre[d.id]?O.pre[d.id].stack:O.stack)||'L';
function mkOp(st,i,d,act,si){const ss=stackOf(st.O,d)==='R'?-1:1;const pos=add(d.c,add(mul(d.n,-.35),mul(d.l,ss*(.9+si*.5))));return{i,name:NAMES[i],door:d,act,si,pos,face:ang(sub(d.c,pos)),alive:true,started:si===0&&!(st.O.delay&&st.O.delay[d.id]>0),entered:false,tgt:null,tt:0,trail:[pos.slice()],wait:.25,stun:0,kc:0,bt:0,sh:0,seenT:0,st0:si===0&&!(st.O.delay&&st.O.delay[d.id]>0)?0:-1,dl:(st.O.delay&&st.O.delay[d.id])||0}}
function newSt(c,a,O,noEn){
  O=O||{};const L=typeof O.layout==='object'?O.layout:LAYOUTS[O.layout||'std'];if(!L)throw new Error('unknown layout: '+O.layout);
  const st={O,L,t:0,open:Object.fromEntries(Object.keys(L.doors).map(k=>[k,false])),opening:{},bang:{},logs:[],fx:[],done:false,ffHold:0,mateFlash:0};st.ws=walls(st);st.en=[];
  const W=L.W,H=L.H;
  let g=0;while(!noEn&&st.en.length<3&&g++<999){const p=[.5+rnd()*(W-1),.5+rnd()*(H-1)];if(Object.values(L.doors).some(d=>len(sub(p,d.c))<1.4)||st.en.some(e=>len(sub(e.pos,p))<.9))continue;
    if(!pip(L.poly,p)||nearWall(L,p,.45)||inObst(L,p,.45))continue;
    const e={i:st.en.length+1,pos:p,face:rnd()*6.283-3.1416,alive:true,alert:false,alertAt:1e9,pusher:rnd()<.4,pd:3+rnd()*4,pushAt:1e9,seen:false,tgt:null,rt:0,stun:0};
    if(O.enemy){e.coverer=!e.pusher&&rnd()<.5;e.susAt=1e9}
    st.en.push(e)}
  if(O.team){const cnt={},last={};st.ops=O.team.map((m,i)=>{const si=cnt[m.d]||0;cnt[m.d]=si+1;const o=mkOp(st,i,L.doors[m.d],ACTS[m.a],si);if(last[m.d])o.leader=last[m.d];last[m.d]=o;return o})}
  else{const o0=mkOp(st,0,L.doors[c[0]],A1(a),0),o1=mkOp(st,1,L.doors[c[1]],A2(a),c[0]===c[1]?1:0);
  if(c[0]===c[1])o1.leader=o0;st.ops=[o0,o1]}
  for(const o of st.ops)o.mates=st.ops.filter(x=>x!==o);
  if(O.pre){let heard=false;for(const o of st.ops){const p=O.pre[o.door.id];if(o.leader){o.tasks=[{k:'decide'}];continue}
      o.tasks=[...(p.read?[{k:'wait',t:READ_T}]:[]),{k:'open',q:!!p.quiet},{k:'decide'}];if(p.read)heard=true}
    if(heard&&!noEn)for(const e of st.en)if(rnd()<READ_HEAR){if(O.enemy){e.susAt=.6;e.spt=st.ops[0].door.c}else{e.alertAt=.6;e.pushAt=.6+e.pd;e.apt=st.ops[0].door.c}}}
  else for(const o of st.ops)o.tasks=build(st,o);return st}
function alertAll(st,pt,delay){for(const e of st.en){if(!e.alive)continue;if(st.t+delay<e.alertAt){e.alertAt=st.t+delay;e.pushAt=e.alertAt+e.pd}e.apt=pt}}
function openDoor(st,d,op,q){st.open[d.id]=true;st.ws=walls(st);
  if(q){for(const e of st.en)if(e.alive&&rnd()<HEAR){
      if(st.O.enemy){if(st.t+.5<e.susAt){e.susAt=st.t+.5;e.spt=d.c}}
      else if(st.t+.5<e.alertAt){e.alertAt=st.t+.5;e.pushAt=e.alertAt+e.pd;e.apt=d.c}}
    log(st,op.name+'が'+d.id+'扉を静かに開けた')}
  else{alertAll(st,d.c,.3);log(st,op.name+'が'+d.id+'扉を勢いよく開けた')}}
function detonate(st,b){b.det=1;for(const e of st.en)if(e.alive&&len(sub(e.pos,b.p))<=FLASH_R&&los(st,b.p,e.pos)){e.stun=st.t+FLASH_T;e.tgt=null}
  for(const o of st.ops){if(!o.alive)continue;
    if(st.O.phys){ // anyone with line of sight inside the radius, including the doorway / outside
      if(len(sub(o.pos,b.p))<=FLASH_R&&los(st,b.p,o.pos)){const facing=inCone(o.face,sub(b.p,o.pos),70*D2R);o.stun=Math.max(o.stun,st.t+(facing?FLASH_T:.7));o.tgt=null;st.mateFlash++;log(st,o.name+'も閃光を受けた'+(facing?'（直視）':'（音と光）'))}}
    else if(inRoom(st,o.pos)&&len(sub(o.pos,b.p))<=FLASH_R&&los(st,b.p,o.pos)){o.stun=st.t+FLASH_T;o.tgt=null;log(st,o.name+'も閃光を受けた')}}
  alertAll(st,b.p,0);if(st.vis)st.fx.push({bang:b.p,t:st.t});log(st,'フラッシュバンが炸裂')}
function shot(st,a,b,col){if(st.vis)st.fx.push({a:a.slice(),b:b.slice(),t:st.t,col})}
function mateInLine(op,e){const ab=sub(e.pos,op.pos),L2=ab[0]*ab[0]+ab[1]*ab[1];for(const m of op.mates){if(!m.alive)continue;const t=((m.pos[0]-op.pos[0])*ab[0]+(m.pos[1]-op.pos[1])*ab[1])/L2;if(t<=.03||t>=.97)continue;if(len(sub(m.pos,add(op.pos,mul(ab,t))))<.35)return true}return false}
function runDecide(st,op){while(op.tasks[0]&&op.tasks[0].k==='decide'){const a=st.O.decide(st,op);op.act=ACTS[a];op.ai=a;op.tasks=build(st,op);if(!op.leader&&st.open[op.door.id]&&op.tasks[0].k==='open')op.tasks.shift()}}
function stepOp(st,op){
  if(!op.alive)return;const O=st.O;
  const stunned=st.t<op.stun;if(stunned)op.tgt=null;
  if(!stunned&&op.tgt){const e=op.tgt,vis=e.alive?keepT(st,op,e):0;if(!vis)op.tgt=null;else{op.face=turn(op.face,ang(sub(e.pos,op.pos)),15*DT);
      const blocked=O.phys&&mateInLine(op,e);if(blocked){op.tt=Math.max(op.tt,.15);st.ffHold+=DT;op.bt+=DT}else op.tt-=DT;
      if(op.tt<=0){op.sh++;shot(st,op.pos,e.pos,OPC[op.i]);alertAll(st,op.pos.slice(),0);
        if(vis===2&&rnd()>=LEAF_HIT){op.tt=.33;log(st,op.name+'が扉板越しに撃った（外れ）')}
        else{e.alive=false;op.kc++;log(st,op.name+'が敵'+e.i+'を制圧'+(vis===2?'（扉板越し）':''));op.tgt=null}}}}
  if(!stunned&&!op.tgt){let best=null,bd=1e9;for(const e of st.en){if(!e.alive)continue;const v=sub(e.pos,op.pos),L=len(v);if(L<bd&&inCone(op.face,v,55*D2R)&&los(st,op.pos,e.pos)){best=e;bd=L}}if(best){op.tgt=best;op.tt=.4;op.seenT++;best.seen=true;log(st,op.name+'が敵'+best.i+'を発見')}}
  if(!op.started){const L=op.leader;if(!L){if(st.t>=op.dl){op.started=true;op.st0=st.t}if(!op.tgt)op.face=turn(op.face,ang(sub(op.door.c,op.pos)),9*DT);return}if(!L.alive||L.entered||(L.tasks[0]&&(L.tasks[0].ent||L.tasks[0].k==='arc'))){op.wait-=DT;if(op.wait<=0){op.started=true;op.st0=st.t}}if(!op.tgt)op.face=turn(op.face,ang(sub(op.door.c,op.pos)),9*DT);return}
  runDecide(st,op);
  const tk=op.tasks[0],d=op.door;if(!tk)return;let f=null;
  if(tk.k==='wait'){tk.e=(tk.e||0)+DT;f=ang(sub(d.c,op.pos));if(tk.e>=tk.t){op.tasks.shift();log(st,op.name+'がドアを確かめた')}op.face=turn(op.face,f,9*DT);return}
  if(tk.k==='open'){if(st.open[d.id]){op.tasks.shift();return}if(st.opening[d.id]&&st.opening[d.id]!==op)return;st.opening[d.id]=op;tk.t=(tk.t||0)+DT;f=ang(d.n);if(tk.t>=(tk.q?QUIET_OPEN:(O.swing&&O.swing[d.id]&&O.swing[d.id][1]==='o'?.7:LOUD_OPEN))){openDoor(st,d,op,tk.q);op.tasks.shift();if(O.pre)runDecide(st,op)}}
  else if(tk.k==='bang'){f=ang(d.n);const b=st.bang[d.id];if(!b){tk.t=(tk.t||0)+DT;if(tk.t>=.3){st.bang[d.id]={p:add(d.c,mul(d.n,2.2)),at:st.t+FUSE};alertAll(st,d.c,.2);log(st,op.name+'がフラッシュバンを投げた')}}else if(b.det&&st.t>=b.at)op.tasks.shift()}
  else if(tk.k==='go'){const v=sub(tk.to,op.pos),L=len(v),s=tk.sp*DT;
    let np=L<=s?tk.to.slice():add(op.pos,mul(v,s/L)),moved=true;
    // bodies collide only in the doorway (fatal funnel) and inside the room; the stack outside is abstracted
    let mm=null,md=1e9;if(O.phys)for(const x of op.mates)if(x.alive){const q=len(sub(np,x.pos));if(q<md){md=q;mm=x}}
    if(mm&&(inRoom(st,np)||len(sub(np,d.c))<.9)){const m=mm.pos,dn=md;if(dn<.6&&dn<len(sub(op.pos,m))){moved=false;tk.blk=(tk.blk||0)+DT;st.bump=(st.bump||0)+DT;if((tk.clr&&tk.blk>.6)||tk.blk>3)op.tasks.shift()}}
    if(moved){const q=mvObst(st.L,op.pos,np);if(q===op.pos){tk.ob=(tk.ob||0)+DT;if(tk.ob>1)op.tasks.shift()}else{op.pos=q;if(L<=s&&q===np)op.tasks.shift()}}f=tk.f==='door'?ang(sub(d.c,op.pos)):tk.f}
  else if(tk.k==='arc'){if(op.tgt)return;if(tk.th==null){tk.th=tk.a;tk.dn=Math.sign(tk.b-tk.a)}tk.th+=tk.dn*tk.sp/R*DT;if((tk.dn>0&&tk.th>=tk.b)||(tk.dn<0&&tk.th<=tk.b)){tk.th=tk.b;op.tasks.shift()}op.pos=arcPos(d,tk.th);f=ang(sub(d.c,op.pos))}
  else if(tk.k==='scan'){tk.ph=(tk.ph||0)+DT*1.0;f=tk.a0+(tk.a1-tk.a0)*(.5-.5*Math.cos(tk.ph));
    // second-stage clearing: if part of the room is still out of sight (behind furniture / round the L), go and look
    if(tk.ph>2.5&&!op.tgt&&st.en.some(e=>e.alive)){op.vis=op.vis||[];const L=st.L;let q=null,bd=1e9;
      for(const p of L.corners){if(op.vis.some(v=>len(sub(v,p))<1.6)||!pip(L.poly,p)||inObst(L,p,.3)||los(st,op.pos,p))continue;const dd=len(sub(p,op.pos));if(dd<bd){bd=dd;q=p}}
      if(q){op.vis.push(q);tk.ph=2;const wp=route(L,op.pos,q);let pp=op.pos;op.tasks.unshift(...wp.map(w=>{const t={k:'go',to:w,sp:2,f:ang(sub(w,pp)),sw:1};pp=w;return t}));log(st,op.name+'が死角の確認に向かう')}}}
  if(inRoom(st,op.pos)&&!op.entered){op.entered=true;op.et=st.t}
  if(st.vis&&Math.round(st.t*30)%3===0)op.trail.push(op.pos.slice());
  if(!op.tgt&&f!=null)op.face=turn(op.face,f,(tk.k==='scan'?6:9)*DT)}
function coverPoint(st,e){const L=st.L,from=e.apt||e.pos;let best=null,bs=-1e9;
  for(const q of L.corners){if(!pip(L.poly,q)||inObst(L,q,.3))continue;const hidden=!los(st,from,q);const s=(hidden?6:0)+len(sub(q,from))-.6*len(sub(q,e.pos));if(s>bs){bs=s;best=q}}return best}
function stepEn(st,e){
  if(!e.alive)return;const O=st.O;if(!e.alert&&st.t>=e.alertAt)e.alert=true;
  if(st.t<e.stun){e.tgt=null;return}
  if(e.tgt){const o=e.tgt,vis=o.alive?keepT(st,e,o):0;if(!vis)e.tgt=null;else{e.face=turn(e.face,ang(sub(o.pos,e.pos)),8*DT);e.rt-=DT;if(e.rt<=0){shot(st,e.pos,o.pos,'en');if(rnd()<(vis===2?.6*LEAF_HIT:.6)){o.alive=false;log(st,'敵'+e.i+'の射撃で'+o.name+'が倒れた'+(vis===2?'（扉板越し）':''))}e.rt=.33}}}
  if(!e.tgt){let best=null,bd=1e9;for(const o of st.ops){if(!o.alive)continue;const v=sub(o.pos,e.pos),L=len(v);if(L<bd&&inCone(e.face,v,65*D2R)&&los(st,e.pos,o.pos)){best=o;bd=L}}
    if(best){e.tgt=best;
      if(O.enemy&&e.alert&&inCone(e.face,sub(best.pos,e.pos),15*D2R))e.rt=.2+rnd()*.1; // already aimed there
      else if(O.enemy&&!e.alert&&st.t>=e.susAt)e.rt=.55+rnd()*.2;                       // suspicious, looking around
      else e.rt=e.alert?Math.max(.25,.55-.08*(st.t-e.alertAt))+rnd()*.15:.7+rnd()*.3;
      if(!e.alert){e.alert=true;e.alertAt=st.t;e.pushAt=st.t+e.pd;if(O.enemy)e.apt=best.pos.slice()}}}
  if(!e.tgt&&e.alert){
    if(e.pusher&&st.t>=e.pushAt){let dd=null,bd=1e9;for(const d of Object.values(st.L.doors))if(st.open[d.id]){const L=len(sub(d.c,e.pos));if(L<bd){bd=L;dd=d}}
      if(dd){const to=add(dd.c,mul(dd.n,.8)),v=sub(to,e.pos),L=len(v);if(L>.05){e.pos=mvObst(st.L,e.pos,add(e.pos,mul(v,Math.min(L,1.1*DT)/L)));e.face=turn(e.face,ang(v),3*DT)}}}
    else if(O.enemy&&e.coverer&&!e.inCover){if(!e.cp)e.cp=coverPoint(st,e);if(e.cp){const v=sub(e.cp,e.pos),L=len(v);if(L<.05)e.inCover=true;else{e.pos=mvObst(st.L,e.pos,add(e.pos,mul(v,Math.min(L,1.4*DT)/L)));e.face=turn(e.face,ang(v),4*DT)}}else e.inCover=true}
    else if(e.apt)e.face=turn(e.face,ang(sub(e.apt,e.pos)),2.6*DT)}
  else if(!e.tgt&&O.enemy&&st.t>=e.susAt&&e.spt)e.face=turn(e.face,ang(sub(e.spt,e.pos)),1.5*DT)}
function step(st){st.t+=DT;for(const id in st.bang){const b=st.bang[id];if(!b.det&&st.t>=b.at)detonate(st,b)}for(const o of st.ops)stepOp(st,o);for(const e of st.en)stepEn(st,e);
  const k=st.en.filter(e=>!e.alive).length,l=st.ops.filter(o=>!o.alive).length;
  if(k===3||l===st.ops.length||st.t>=TMAX){st.done=true;st.res={k,l,t:st.t,c:k===3&&l===0?1:0,det:st.detour||0,ff:st.ffHold,mf:st.mateFlash,bump:st.bump||0}}}
function runHeadless(c,a,O){const st=newSt(c,a,O);while(!st.done)step(st);return st.res}



module.exports={newSt,step,runHeadless,ACTS,NA,DT,TMAX,LAYOUTS,addLayout,prepareLayout,setRandom};
