// ツーマンセル突入ゲーム：ステージ定義で動く本体（画面に依存しない）
// 型（ボタンフック／クロスなど）はルールで直接書く。回数で学ぶのは、その型の中での選び方と隊員ごとの微調整だけ。
var CQB=(function(){
'use strict';
const DT=1/60,D2R=Math.PI/180,GAP=.45;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],mul=(a,k)=>[a[0]*k,a[1]*k],len=a=>Math.hypot(a[0],a[1]),ang=a=>Math.atan2(a[1],a[0]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
const turn=(c,g,m)=>{const d=wrap(g-c);return Math.abs(d)<=m?g:c+Math.sign(d)*m};
const inCone=(f,v,h)=>Math.abs(wrap(ang(v)-f))<=h;
const cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
let rnd=Math.random;
// 妨害・車両・火砲などの追加要素（hazards.js）。ステージに hz があるときだけ動く
const HZ=typeof HZM!=='undefined'?HZM:(typeof require!=='undefined'?require('./hazards.js'):null);let HZST=null;
const pick=a=>a[rnd()*a.length|0];
const span=v=>Array.isArray(v)?v[0]+rnd()*(v[1]-v[0]):v;

// 隊員の熟練度（反応の速さ・狙い・相方を待つ我慢強さ・旋回の速さ・撃つときの速さの残り）
const SKILL={
  rookie:{name:'新人',react:.55,hit:.55,patience:.35,turnR:7,stopShoot:.6,scanP:4.5,scanQ:.4,peekQ:.5,peekT:.5},
  vet:{name:'中堅',react:.40,hit:.72,patience:.7,turnR:9,stopShoot:.25,scanP:2.8,scanQ:.8,peekQ:.9,peekT:.8},
  ace:{name:'エース',react:.28,hit:.88,patience:.95,turnR:11,stopShoot:0,scanP:2,scanQ:.95,peekQ:.98,peekT:.9}
};

// ---------- ステージの準備 ----------
function prep(L){if(L._ok)return L;L._ok=1;
  for(const id in L.doors){const d=L.doors[id];d.id=id;d.l=[-d.n[1],d.n[0]];const R=L.rooms[d.to];d.ext={'-1':extent(R.r,d.c,mul(d.l,-1)),'1':extent(R.r,d.c,d.l)};d.depth=extent(R.r,d.c,d.n)}
  for(const id in L.rooms){L.rooms[id].id=id}
  // 部屋の壁（ドアの所は穴を開ける）
  const W=[];for(const id in L.rooms){if(L.rooms[id].open)continue;const[x0,y0,x1,y1]=L.rooms[id].r,P=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
    for(let i=0;i<4;i++){const a=P[i],b=P[(i+1)%4],e=sub(b,a),el=len(e),u=mul(e,1/el),cuts=[];
      for(const d of Object.values(L.doors)){const v=sub(d.c,a),t=dot(v,u),pp=Math.abs(v[0]*u[1]-v[1]*u[0]);if(pp<1e-6&&t>-1e-6&&t<el+1e-6)cuts.push([t,d.gap||GAP])}
      cuts.sort((p,q)=>p[0]-q[0]);let s=0;for(const[t,g]of cuts){if(t-g>s+1e-6)W.push([add(a,mul(u,s)),add(a,mul(u,t-g))]);s=t+g}if(el>s+1e-6)W.push([add(a,mul(u,s)),b])}}
  for(const w of L.extra||[])W.push(w);
  for(const[x0,y0,x1,y1]of L.obst||[])W.push([[x0,y0],[x1,y0]],[[x1,y0],[x1,y1]],[[x1,y1],[x0,y1]],[[x0,y1],[x0,y0]]);
  if(!(typeof global!=='undefined'&&global.OLDWALL)){const key=q=>Math.round(q[0]*1000)+','+Math.round(q[1]*1000),cnt={};for(const[a,b]of W){cnt[key(a)]=(cnt[key(a)]||0)+1;cnt[key(b)]=(cnt[key(b)]||0)+1}for(let i=0;i<W.length;i++){const[a,b]=W[i],e=sub(b,a),el=len(e);if(el>1e-6){const u=mul(e,.03/el);W[i]=[cnt[key(a)]>1?sub(a,u):a,cnt[key(b)]>1?add(b,u):b]}}}// 壁の端をわずかに延ばし、角の継ぎ目を通り抜けないようにする
  L.walls=W;L.wg=grid(W.slice());
  // 広い地図では、部屋・通路・野原の外（塹壕の外側など）を歩かない
  if(L.big&&!L.defense&&!(typeof global!=='undefined'&&global.OLDWALK)){const cs=.5,nx=Math.ceil(L.W/cs),ny=Math.ceil(L.H/cs),g=new Uint8Array(nx*ny);for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const p=[(i+.5)*cs,(j+.5)*cs];g[j*nx+i]=((L.halls||[]).some(h=>inRect(h,p,-.3))||Object.values(L.rooms).some(R=>inRect(R.r,p,R.open?-.3:.1)))?1:0}L.wk={cs,nx,ny,g}}L.obst=L.obst||[];
  // 確認マス（0.5m）と、死角を見に行く立ち位置
  L.cells=[];L.spots=[];const closed=Object.keys(L.rooms).filter(k=>!L.rooms[k].open);
  for(const id in L.rooms){const R=L.rooms[id],[x0,y0,x1,y1]=R.r,cs=R.open?1.5:.5,ss=R.open?1:.5,other=p=>R.open&&closed.some(k=>inRect(L.rooms[k].r,p,-.3));
    for(let x=x0+cs/2;x<x1;x+=cs)for(let y=y0+cs/2;y<y1;y+=cs){const p=[x,y];if(!inObst(L,p,.05)&&!other(p))L.cells.push({p,room:id})}
    for(let x=x0+.5;x<x1-.3;x+=ss)for(let y=y0+.5;y<y1-.3;y+=ss){const p=[x,y];if(!inObst(L,p,.45)&&!other(p))L.spots.push({p,room:id})}}
  L.byRoom={};L.cells.forEach((c,i)=>(L.byRoom[c.room]=L.byRoom[c.room]||[]).push(i));
  return L}
function extent(r,c,u){let t=1e9;const[x0,y0,x1,y1]=r;if(u[0]>1e-9)t=Math.min(t,(x1-c[0])/u[0]);if(u[0]<-1e-9)t=Math.min(t,(x0-c[0])/u[0]);if(u[1]>1e-9)t=Math.min(t,(y1-c[1])/u[1]);if(u[1]<-1e-9)t=Math.min(t,(y0-c[1])/u[1]);return t}
const inObst=(L,p,m)=>L.obst.some(([x0,y0,x1,y1])=>p[0]>x0-m&&p[0]<x1+m&&p[1]>y0-m&&p[1]<y1+m);
const inRect=(r,p,m)=>p[0]>r[0]+(m||0)&&p[0]<r[2]-(m||0)&&p[1]>r[1]+(m||0)&&p[1]<r[3]-(m||0);
function roomOf(L,p){for(const id in L.rooms)if(!L.rooms[id].open&&inRect(L.rooms[id].r,p))return id;for(const id in L.rooms)if(L.rooms[id].open&&inRect(L.rooms[id].r,p))return id;return'hall'}
function walls(st){const s=st.L.walls.slice();for(const d of Object.values(st.L.doors))if(!st.open[d.id]){const g=d.gap||GAP;s.push([add(d.c,mul(d.l,-g)),add(d.c,mul(d.l,g))])}return grid(s)}
// 壁を4m四方の升に分けて、見通しの判定を速くする
const GS=4;function grid(s){const g=new Map();s.forEach((w,i)=>{const x0=Math.floor(Math.min(w[0][0],w[1][0])/GS),x1=Math.floor(Math.max(w[0][0],w[1][0])/GS),y0=Math.floor(Math.min(w[0][1],w[1][1])/GS),y1=Math.floor(Math.max(w[0][1],w[1][1])/GS);
  for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const k=x*1000+y;let a=g.get(k);if(!a)g.set(k,a=[]);a.push(i)}});s.g=g;s.stamp=new Int32Array(s.length);s.q=0;return s}
function los(ws,p,q){if(!ws.g){for(const[a,b]of ws){if(cr(a,b,p)*cr(a,b,q)<0&&cr(p,q,a)*cr(p,q,b)<0)return false}return true}
  const x0=Math.floor(Math.min(p[0],q[0])/GS),x1=Math.floor(Math.max(p[0],q[0])/GS),y0=Math.floor(Math.min(p[1],q[1])/GS),y1=Math.floor(Math.max(p[1],q[1])/GS),qq=++ws.q;
  for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const a=ws.g.get(x*1000+y);if(!a)continue;for(const i of a){if(ws.stamp[i]===qq)continue;ws.stamp[i]=qq;const w=ws[i],A=w[0],B=w[1];if(cr(A,B,p)*cr(A,B,q)<0&&cr(p,q,A)*cr(p,q,B)<0)return false}}return true}
// 家具をよけて進む道（家具の角を経由）
function wkAt(L,p){const W=L.wk;if(!W)return true;const i=Math.floor(p[0]/W.cs),j=Math.floor(p[1]/W.cs);if(i<0||j<0||i>=W.nx||j>=W.ny)return false;return W.g[j*W.nx+i]===1}
function wkOK(L,p,q){if(!L.wk)return true;const v=sub(q,p),d=len(v);if(d<.6)return true;const n=Math.ceil(d/.35);for(let k=1;k<n;k++){const t=k/n;if(t*d<.6)continue;if(!wkAt(L,add(p,mul(v,t))))return false}return true}
function route(st,p,q){const ws=st.L.wg,L0=st.L;if(los(ws,p,q)&&wkOK(L0,p,q))return[q];const m=.45,C=[];for(const[x0,y0,x1,y1]of st.L.obst)C.push([x0-m,y0-m],[x1+m,y0-m],[x1+m,y1+m],[x0-m,y1+m]);
  for(const d of Object.values(st.L.doors))C.push(F(d,-.7,0),d.c.slice(),F(d,.7,0));for(const nd of st.L.nodes||[])C.push(nd);
  if(!(typeof global!=='undefined'&&global.OLDROUTE)){if(!st.L._rc){const rc=[],k=.5;for(const R of Object.values(st.L.rooms)){if(R.open)continue;const[x0,y0,x1,y1]=R.r;rc.push([x0-k,y0-k],[x1+k,y0-k],[x1+k,y1+k],[x0-k,y1+k],[x0+k,y0+k],[x1-k,y0+k],[x1-k,y1-k],[x0+k,y1-k])}for(const d of Object.values(st.L.doors))rc.push(F(d,-1.2,0),F(d,1.2,0));st.L._rc=rc.filter(q=>q[0]>0&&q[1]>0&&q[0]<st.L.W&&q[1]<st.L.H&&!inObst(st.L,q,.3))}for(const q of st.L._rc)C.push(q)}
  if(L0.wk){const C2=C.filter(c=>wkAt(L0,c));C.length=0;C.push(...C2)}const N=[p,...C,q],n=N.length,D=Array(n).fill(1e9),P=Array(n).fill(-1),U=Array(n).fill(false);D[0]=0;
  for(let it=0;it<n;it++){let u=-1;for(let i=0;i<n;i++)if(!U[i]&&(u<0||D[i]<D[u]))u=i;if(u<0||D[u]>=1e9)break;U[u]=true;for(let v=0;v<n;v++){if(U[v])continue;const w=len(sub(N[v],N[u]));if(D[u]+w<D[v]&&los(ws,N[u],N[v])&&wkOK(L0,N[u],N[v])){D[v]=D[u]+w;P[v]=u}}}
  if(P[n-1]<0){const OW=typeof global!=='undefined'&&global.OLDWALL;if((L0.wk||!OW)&&!st._rtry&&!(typeof global!=='undefined'&&global.OLDROUTE)){st._rtry=1;try{for(const r of[.25,.5,.8,1.2])for(let k=0;k<12;k++){const a=k/12*6.283,s0=[p[0]+Math.cos(a)*r,p[1]+Math.sin(a)*r];if(!wkAt(L0,s0)||inObst(L0,s0,.35))continue;if(wkAt(L0,p)&&!inObst(L0,p,.3)&&!los(ws,p,s0))continue;const rr=route(st,s0,q);if(rr.length>1||los(ws,s0,q)&&wkOK(L0,s0,q))return[s0,...rr]}}finally{st._rtry=0}}if(OW||st._rtry||los(ws,p,q))return[q];st.flags.noRoute=(st.flags.noRoute||0)+1;return[]}
  const out=[];for(let v=n-1;v>0;v=P[v])out.unshift(N[v]);return out}
// 通路では、どちらかの壁沿いを歩いて中央（味方の射線）を空ける
function corridors(L){if(L._cor)return L._cor;const C=[];for(const r of L.halls||[])if(Math.min(r[2]-r[0],r[3]-r[1])<=3.2)C.push(r);for(const id in L.rooms){const r=L.rooms[id].r;if(Math.min(r[2]-r[0],r[3]-r[1])<=3.2&&Math.max(r[2]-r[0],r[3]-r[1])>4)C.push(r)}return L._cor=C}
function hug(st,p,path){const C=corridors(st.L);if(!C.length)return path;const out=[];let a=p;
  for(const q of path){const r=C.find(r=>inRect(r,a,-.05)&&inRect(r,q,-.05));if(r){const hx=(r[2]-r[0])>=(r[3]-r[1]),i=hx?1:0,j=hx?0:1,lo=r[i+1-(hx?0:0)],w0=hx?r[1]:r[0],w1=hx?r[3]:r[2],mid=(w0+w1)/2;
      if(Math.abs(q[j]-a[j])>2.5){const side=q[i]<mid?w0+.45:w1-.45,P1=a.slice(),P2=q.slice();P1[i]=side;P2[i]=side;out.push(P1,P2)}}
    out.push(q);a=q}return out}
function pathLen(st,p,q){const r=route(st,p,q);if(!r.length)return len(sub(p,q))<.05?0:1e9;if(r.length===1&&!los(st.L.wg,p,q))return 1e9;let a=p,d=0;for(const x of r){d+=len(sub(x,a));a=x}return d}
/* 壁ぎわの重み（神宮さんの指示 2027-01-01）：歩ける所を25cmの升に分け、「壁や遮蔽物のそばは通りやすく、見通しのよい真ん中は通りにくい」重みを付けて、重み込みでいちばん楽な道を選ぶ。
   通路・部屋・野原の区別は使わず、壁の線からの距離だけで決めるので、どんな形の地図でも同じ決まりで動く。足す重みは3つ：
     角 … 出っ張った角のすぐそばは通りにくい（角の向こうの敵と鉢合わせしないよう、少し離れて回る）
     入口 … まだ確かめていない部屋の入口の前は通りにくい（中から撃たれる。行き先がその入口のときは除く）
     部屋 … まだ確かめていない部屋の中は、近道や壁があっても通り抜けない（今いる部屋・行き先の部屋は除く）
   遠回りになりすぎるとき・得が小さいとき・道が引けないときは null を返し、今までの道を使う */
const WW={cs:.25,hand:.8,far:2.2,k:2,body:.3,door:1.5,room:8,corner:2,cr:1.3,cut:1.25,plus:1,gain:.03,min:2.5};// hand＝壁に手が届く所（重み1）、far より離れると 1+k。body＝壁からこれより近くは通らない。cut・plus＝近道の何倍＋何mまで遠回りしてよいか。gain＝これより得が小さければ今までの道
const WP=k=>{const G=typeof global!=='undefined'&&global.WWP;return G&&G[k]!=null?G[k]:WW[k]};
function wallDist(L,p,max){const ws=L.wg,x0=Math.floor((p[0]-max)/GS),x1=Math.floor((p[0]+max)/GS),y0=Math.floor((p[1]-max)/GS),y1=Math.floor((p[1]+max)/GS),qq=++ws.q;let b=max*max;
  for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const a=ws.g.get(x*1000+y);if(a)for(const i of a){if(ws.stamp[i]===qq)continue;ws.stamp[i]=qq;const A=ws[i][0],B=ws[i][1],ex=B[0]-A[0],ey=B[1]-A[1],l2=ex*ex+ey*ey,t=l2?Math.max(0,Math.min(1,((p[0]-A[0])*ex+(p[1]-A[1])*ey)/l2)):0,dx=p[0]-A[0]-ex*t,dy=p[1]-A[1]-ey*t,d=dx*dx+dy*dy;if(d<b)b=d}}return Math.sqrt(b)}
/* 出っ張った角：壁の端のうち、そこから出る壁の向きのあいだが190°より広く空いている所。まっすぐな壁に仕切りが突き当たっているだけの所は角ではない。ドアの枠は入口の重みで見るので除く */
function wwCorners(L){const out=[],W=L.walls,J=Object.values(L.doors).flatMap(d=>[add(d.c,mul(d.l,-(d.gap||GAP))),add(d.c,mul(d.l,d.gap||GAP))]),seen=new Set();
  for(const w of W)for(const v of w){const k=Math.round(v[0]*5)+','+Math.round(v[1]*5);if(seen.has(k))continue;seen.add(k);if(J.some(j=>len(sub(j,v))<.15))continue;const A=[];
    for(const[a,b]of W){const e=sub(b,a),l=len(e);if(l<.15)continue;const t=Math.max(0,Math.min(l,dot(sub(v,a),e)/l));if(len(sub(v,add(a,mul(e,t/l))))>.1)continue;if(l-t>.1)A.push(ang(e));if(t>.1)A.push(ang(mul(e,-1)))}
    A.sort((x,y)=>x-y);let g=0;for(let i=0;i<A.length;i++)g=Math.max(g,i?A[i]-A[i-1]:A[0]+2*Math.PI-A[A.length-1]);if(g>190*D2R)out.push(v)}return out}
function wwGrid(L){if(L._ww)return L._ww;const cs=WW.cs,nx=Math.ceil(L.W/cs),ny=Math.ceil(L.H/cs),n=nx*ny,W={cs,nx,ny,d:new Float32Array(n).fill(-1),c:new Float32Array(n),g:new Float32Array(n),w:new Float32Array(n),from:new Int32Array(n),m:new Int32Array(n),n:new Uint8Array(n),shut:new Int32Array(n),run:0},R=WP('cr'),r=Math.ceil(R/cs);
  for(const v of wwCorners(L)){const i0=Math.floor(v[0]/cs),j0=Math.floor(v[1]/cs);for(let j=Math.max(0,j0-r);j<=Math.min(ny-1,j0+r);j++)for(let i=Math.max(0,i0-r);i<=Math.min(nx-1,i0+r);i++){const e=1-Math.hypot((i+.5)*cs-v[0],(j+.5)*cs-v[1])/R;if(e>W.c[j*nx+i])W.c[j*nx+i]=e}}
  /* 狭い通路は今までの決まりどおり、どちらかの壁沿いをまっすぐ（角と入口の重みは見ない。入口の前は通りながら中を警戒する） */
  for(const h of corridors(L))for(let j=Math.max(0,Math.floor(h[1]/cs));j<Math.min(ny,h[3]/cs);j++)for(let i=Math.max(0,Math.floor(h[0]/cs));i<Math.min(nx,h[2]/cs);i++){W.n[j*nx+i]=1}
  Object.defineProperty(L,'_ww',{value:W,enumerable:false,configurable:true});return W}
function wwDist(L,W,i,j){if(i<0||j<0||i>=W.nx||j>=W.ny)return 0;const k=j*W.nx+i;if(W.d[k]>=0)return W.d[k];const p=[(i+.5)*W.cs,(j+.5)*W.cs],ok=L.wk?wkAt(L,p):(L.halls||[]).some(h=>inRect(h,p,-.1))||Object.values(L.rooms).some(R=>inRect(R.r,p,-.1));return W.d[k]=ok&&!inObst(L,p,.1)?wallDist(L,p,3):0}
function wwDoors(st,p,q){const cl=st.cleared||{},out=[],rp=roomOf(st.L,p),rq=roomOf(st.L,q);out.rooms=Object.values(st.L.rooms).filter(R=>!R.open&&!cl[R.id]&&R.id!==rp&&R.id!==rq&&R.r&&Object.values(st.L.doors).some(d=>d.to===R.id)).map(R=>R.r);for(const d of Object.values(st.L.doors)){const R=st.L.rooms[d.to];if(cl[d.to]||R&&R.open||len(sub(q,d.c))<2.2)continue;out.push(d)}return out}
function wwAt(L,W,x,y,ds){const i=Math.floor(x/W.cs),j=Math.floor(y/W.cs),d=wwDist(L,W,i,j),a0=WP('hand');let w=d<=a0?1:1+WP('k')*Math.min(1,(d-a0)/(WP('far')-a0));if(!d)return w;for(const R of ds.rooms)if(x>R[0]&&x<R[2]&&y>R[1]&&y<R[3]){w+=WP('room');break}if(W.n[j*W.nx+i])return w;w+=WP('corner')*W.c[j*W.nx+i];
  for(const D of ds){const vx=x-D.c[0],vy=y-D.c[1],a=-(vx*D.n[0]+vy*D.n[1]);if(a<-.2||a>2)continue;if(Math.abs(vx*D.l[0]+vy*D.l[1])<.5+a*.4)w+=WP('door')*(1-a/2)}return w}
function wwLine(L,W,a,b,ds){const vx=b[0]-a[0],vy=b[1]-a[1],l=Math.hypot(vx,vy),n=Math.max(1,Math.ceil(l/W.cs));let s=0;for(let k=0;k<n;k++){const t=(k+.5)/n;s+=wwAt(L,W,a[0]+vx*t,a[1]+vy*t,ds)}return s/n*l}
function wallRoute(st,p,q,base){const L=st.L,G=wwGrid(L),{cs,nx,ny}=G;let a=p,S=0;for(const x of base){S+=len(sub(x,a));a=x}if(S<WP('min'))return null;
  const ds=wwDoors(st,p,q);let C0=0;a=p;for(const x of base){C0+=wwLine(L,G,a,x,ds);a=x}if(C0<S*1.03)return null;/* 今までの道がもう壁ぎわ */
  const body=WP('body'),at=(i,j)=>[(i+.5)*cs,(j+.5)*cs],free=(i,j)=>wwDist(L,G,i,j)>=body,ends=e=>{const o=[],i0=Math.floor(e[0]/cs),j0=Math.floor(e[1]/cs);for(let j=j0-2;j<=j0+2;j++)for(let i=i0-2;i<=i0+2;i++)if(free(i,j)&&los(L.wg,e,at(i,j)))o.push([j*nx+i,len(sub(e,at(i,j)))]);return o};
  const E=ends(q),T=ends(p);if(!E.length||!T.length)return null;
  /* 升の上の A*（重み込みの最短）。今までの道の重みを超えたら打ち切るので、探す範囲は2点のまわりだけになる */
  const run=++G.run,goal=new Set(E.map(e=>e[0])),H=[],h=(i,j)=>Math.hypot((i+.5)*cs-q[0],(j+.5)*cs-q[1]),push=(f,k)=>{let c=H.length;H.push(null);while(c){const u=c-1>>1;if(H[u][0]<=f)break;H[c]=H[u];c=u}H[c]=[f,k]},pop=()=>{const r=H[0],e=H.pop();if(H.length){let c=0;for(;;){let m=2*c+1;if(m>=H.length)break;if(m+1<H.length&&H[m+1][0]<H[m][0])m++;if(H[m][0]>=e[0])break;H[c]=H[m];c=m}H[c]=e}return r};
  const see=(k,g,from)=>{if(G.m[k]!==run){G.m[k]=run;const i=k%nx;G.w[k]=wwAt(L,G,(i+.5)*cs,((k-i)/nx+.5)*cs,ds)}else if(g>=G.g[k])return false;G.g[k]=g;G.from[k]=from;return true},lim=C0*1.06;
  for(const[k,d]of T){see(k,d,-1);push(d+h(k%nx,(k-k%nx)/nx),k)}
  let end=-1;while(H.length){const[f,k]=pop();if(f>lim)break;if(G.shut[k]===run)continue;G.shut[k]=run;if(goal.has(k)){end=k;break}const i=k%nx,j=(k-i)/nx,g0=G.g[k],w0=G.w[k];
    for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){if(!di&&!dj)continue;const u=i+di,v=j+dj;if(!free(u,v))continue;const kk=v*nx+u;if(G.shut[kk]===run)continue;if(G.m[kk]!==run)see(kk,1e9,-1);const c=g0+(di&&dj?1.4142:1)*cs*(w0+G.w[kk])/2;if(see(kk,c,k))push(c+h(u,v),kk)}}
  if(end<0)return null;const P=[q.slice()];for(let k=end;k>=0;k=G.from[k]){const i=k%nx;P.unshift(at(i,(k-i)/nx))}P.unshift(p.slice());
  /* 升のぎざぎざをほどく：まっすぐ歩いても重みがほとんど増えない所は1本にまとめる */
  const cum=[0];for(let i=1;i<P.length;i++)cum.push(cum[i-1]+wwLine(L,G,P[i-1],P[i],ds));const clear=(a,b)=>{if(!los(L.wg,a,b)||!wkOK(L,a,b))return false;const v=sub(b,a),l=len(v),n=Math.ceil(l/cs);for(let k=1;k<n;k++){const s=k/n*l;if(s<.5||l-s<.5)continue;const r=add(a,mul(v,k/n));if(!free(Math.floor(r[0]/cs),Math.floor(r[1]/cs)))return false}return true};
  const out=[];let i=0;while(i<P.length-1){let b=i+1,miss=0;for(let j=i+2;j<P.length&&miss<12;j++){if(wwLine(L,G,P[i],P[j],ds)<=cum[j]-cum[i]+.04*len(sub(P[j],P[i]))&&clear(P[i],P[j])){b=j;miss=0}else miss++}out.push(P[b]);i=b}
  let D=0,C1=0;a=p;for(const x of out){if(!los(L.wg,a,x))return null;D+=len(sub(x,a));C1+=wwLine(L,G,a,x,ds);a=x}
  if(D>S*WP('cut')+WP('plus')||C1>C0*(1-WP('gain')))return null;
  const F=st.flags;F.wwN=(F.wwN||0)+1;F.wwS=(F.wwS||0)+S;F.wwW=(F.wwW||0)+D;return out}
/* calm＝急がない移動（警戒しながら進む・持ち場へつく・帰り道）だけ壁ぎわを選ぶ。突入・手当て・引き継ぎ・撤退・負傷者・撃ち合いの最中は、今までどおり近道 */
function routeH(st,p,q,calm){const r=route(st,p,q);if(calm&&r.length&&!(typeof global!=='undefined'&&global.OLDWALLW)){const b=hug(st,p,r),w=wallRoute(st,p,q,b);if(w){const z=hug(st,p,w);z.wall=true;return z}return b}return hug(st,p,r)}
function cxCalm(st,o,sp){return sp>1&&sp<1.8&&o.hp>=2&&!o.tgt&&st.cxPhase!=='retreat'}
// 戸口を基準にした座標（a＝ドアの向き、b＝横）
const F=(d,a,b)=>add(d.c,add(mul(d.n,a),mul(d.l,b))),FV=(d,a,b)=>add(mul(d.n,a),mul(d.l,b));

// ---------- ゲームを始める ----------
function newGame(L,cfg,seedRnd){rnd=seedRnd||Math.random;if(typeof L.make==='function'&&!(cfg&&cfg.fixedMap)&&!(typeof global!=='undefined'&&global.FIXMAP)){const B=L;L=L.make(Math.floor(rnd()*2147483000)+1);Object.defineProperty(L,'base',{value:B,enumerable:false})}prep(L);
  const st={L,cfg,ev:{},evj:[{},{}],coach:[],t:0,open:{},logs:[],fx:[],bubbles:[],seen:new Uint8Array(L.cells.length),res:null,goT:null,bangs:[],flags:{sync:true,corners:0,cornersN:0,rooms:0,rear:false},tmax:L.tmax||45};
  for(const id in L.doors)st.open[id]=L.doors[id].leaf===false;st.ws=walls(st);
  st.ops=[];st.teams=L.teams.map((T,ti)=>{const tm={i:ti,plan:T.plan.map(x=>typeof x==='string'?{door:x}:Object.assign({},x)),k:0,phase:'move',ops:[],blk:T.blk||0,role:T.role||'clear',posts:T.posts};
    T.spawn.forEach((p,j)=>{/* 出発点が家具・残骸の中なら、いちばん近い空いた所へずらす（点検で見つけた：防衛訓練で墜落機の中から出ていた） */if(!(typeof global!=='undefined'&&global.OLDSPAWN)&&inObst(L,p,.25)){let q=null;for(let r=.3;r<4&&!q;r+=.3)for(let k=0;k<16;k++){const a=k/16*6.283,c=[p[0]+Math.cos(a)*r,p[1]+Math.sin(a)*r];if(!inObst(L,c,.3)&&c[0]>.3&&c[1]>.3&&c[0]<L.W-.3&&c[1]<L.H-.3){q=c;break}}if(q)p=q}const sk=L.drill?['rookie','vet','ace'][Math.floor(rnd()*3)]:cxWant(L,cfg)?(cfg.skill[0]||'vet'):(cfg.skill[(ti*2+j)%cfg.skill.length]||'vet');const G=(cfg.growth||{})[cxWant(L,cfg)?0:j]||{},S0=SKILL[sk],SS=Object.assign({},S0,{patience:Math.min(1,S0.patience+(G.pat||0)),stopShoot:Math.max(0,S0.stopShoot-(G.stop||0)),react:Math.max(.22,S0.react-(G.react||0)),doorSkip:Math.max(0,(sk==='rookie'?.35:0)-(G.door||0))});{const M=cfg.learn===false?null:(((cfg.exp||{}).m||{})[L.key]||{})[ti+':'+j];if(M&&typeof M==='object'){SS.patience=Math.max(0,Math.min(1,SS.patience+(M.pat||0)));SS.stopShoot=Math.max(0,Math.min(1,SS.stopShoot-(M.stop||0)));SS.latD=Math.max(-.25,Math.min(.25,M.lat||0));SS.resD=Math.max(-40,Math.min(40,M.res||0));SS.nadeD=Math.max(-3,Math.min(3,M.nr||0));SS.dlyD=Math.max(-.15,Math.min(.15,M.dly||0));SS.spD=Math.max(-.45,Math.min(.45,M.spd||0));/* 位置取りの個人技（夜間の微調整の課題 2026-12-23）：射界のしきい値・位置をずらす幅・背中の守りの重み */SS.foD=Math.max(-.15,Math.min(.15,M.fo||0));SS.mvD=Math.max(-.5,Math.min(.5,M.mv||0));SS.wbD=Math.max(-.1,Math.min(.1,M.wb||0))}
      /* 熟練度ごとの位置取り（持ち場の対戦で覚える、全ステージで使う） */const PP=cfg.learn===false?null:((cfg.exp||{}).pp||{})[sk];if(PP){SS.foD=Math.max(-.2,Math.min(.2,(SS.foD||0)+(PP.fo||0)));SS.mvD=Math.max(-.6,Math.min(.6,(SS.mvD||0)+(PP.mv||0)));SS.wbD=Math.max(-.15,Math.min(.15,(SS.wbD||0)+(PP.wb||0)))}}
    const o={i:st.ops.length,j,team:tm,hTeam:ti,hj:j,home:p.slice(),name:(T.names||['α','β'])[j],sk,S:SS,pos:p.slice(),face:-Math.PI/2,hp:2,alive:true,state:'move',path:[],tgt:null,react:0,cool:0,speed:0,trail:[],side:j===0?-1:1};st.ops.push(o);tm.ops.push(o)});
    tm.ops.forEach(o=>o.mate=tm.ops.find(x=>x!==o));return tm});
  st.teams.forEach(tm=>{if(cxWant(L,cfg))return;if(tm.role==='security')toPosts(st,tm);else nextItem(st,tm)});
  st.en=[];for(const E of L.enemies){if(E.p!=null&&rnd()>E.p)continue;st.en.push(mkEnemy(st,E))}
  st.en.forEach((e,i)=>Object.assign(e,{i,alive:true,alert:false,alertAt:1e9,apt:null,stun:0,tgt:null,react:0,cool:0,moving:false,seenBy:0}));
  st.reinfAll=(L.reinf||[]).concat(extraReinf(st));
  if(L.hz&&HZ)HZ.init(st,{los,grid,walkable,rnd:()=>rnd(),log,say,coach,conceal,DT});
  if(L.defense){for(const o of st.ops){o.ammo=L.ammo||280;o.nades=L.nades||2;o.ammo0=o.ammo}st.goT=0;st.box=L.box;st.nades=[];log(st,'墜落機の周りに展開。敵は途切れずに来る','info');return st}
  if(cxWant(L,cfg)){cxInit(st);if(!st.L.drill)log(st,st.cxs.length>1?st.ops.length+'人が4人1組のチェーン'+st.cxs.length+'本を組んで動き出す':st.ops.length+'人が1人1役のチェーンを組み、最初のドアへ向かう');return st}
  log(st,'隊員が廊下を進み、最初のドアへ向かう');return st}

// 敵の数（神宮さんの指示 2026-12-22）：敵は最初の配置と増援を合わせて、いつも味方の1.5倍（切り上げ）以上。足りない分は増援で合わせる。閉所では外から拠点へ帰ってくる敵として出る
function reinfSpot(st,R,k){const o=[(k%2)*.9,Math.floor(k/2)*.9],p=add(R.pos,o);if(typeof global!=='undefined'&&global.OLDSPAWN)return p;const r0=roomOf(st.L,R.pos),ok=q=>roomOf(st.L,q)===r0&&!inObst(st.L,q,.3)&&los(st.L.wg,R.pos,q);if(ok(p))return p;
  for(let j=1;j<=12;j++){const a=j*2.4,q=add(R.pos,[Math.cos(a)*.5*(1+j/4),Math.sin(a)*.5*(1+j/4)]);if(ok(q))return q}return R.pos.slice()}
function reinfOne(st,R,k){const X=(st.exDoors||[]).find(x=>x.id===R.door);let p=X.in.slice();for(let j=0;j<10&&st.en.some(e=>e.alive&&len(sub(e.pos,p))<.5);j++)p=add(X.in,add(mul(X.l,((j%3)-1)*.5),mul(X.n,.4*Math.floor(j/3))));
  st.en.push({kind:'patrol',label:'援軍',room:roomOf(st.L,p),pos:p,face:ang(X.n),loop:[p],flank:{door:null},flanking:true,huntAt:st.t+.3,reinf:true,path:[],i:st.en.length,alive:true,alert:true,alertAt:st.t,apt:null,stun:0,tgt:null,react:0,cool:0,moving:false,seenBy:0})}
function spawnReinf(st,R,ri){st.rdone[ri]=1;const X=R.door&&(st.exDoors||[]).find(x=>x.id===R.door);
  if(X){if(!st.open[X.id]){st.open[X.id]=true;log(st,'外扉'+X.id.slice(1)+'が開いた','bad')}st.reps=(st.reps||[]).filter(r=>st.t-r.t<4);st.reps.push({p:X.in.slice(),t:st.t,by:{pos:X.c,alive:true}});
    const nb=st.ops.filter(o=>o.alive&&len(sub(o.pos,X.c))<20).sort((a,b)=>len(sub(a.pos,X.c))-len(sub(b.pos,X.c)))[0];if(nb)say(st,nb,['外扉の音！','扉が開いた、来るぞ','後ろの扉だ！']);
    st.rq=(st.rq||[]);for(let k=0;k<R.n;k++)st.rq.push({t:st.t+.5+k*.7,R,k});log(st,'敵の援軍が'+R.from+'から入ってくる','bad');coach(st,'敵の援軍だ。予備と見張りは後方と側面を見ろ');return}
  for(let k=0;k<R.n;k++){const p=reinfSpot(st,R,k);const e={kind:'patrol',label:'援軍',room:roomOf(st.L,p),pos:p,face:ang(sub(R.toward||[st.L.W/2,st.L.H/2],p)),loop:[p],flank:{door:null},flanking:true,huntAt:st.t+.5,reinf:true,path:[],i:st.en.length,alive:true,alert:true,alertAt:st.t,apt:null,stun:0,tgt:null,react:0,cool:0,moving:false,seenBy:0};st.en.push(e)}
  log(st,'敵の援軍が'+(R.from||'地図の端')+'から現れた','bad');coach(st,'敵の援軍だ。予備と見張りは後方と側面を見ろ')}
/* 4人・8人の閉所：最外周の壁（通路の突き当たりなど）に外扉を設け、増援はそこから入ってくる（神宮さんの指示 2026-12-22） */
function exDoorsOf(st){const L=st.L;if(L.defense||L.hz||st.ops.length<4||st.ops.length>8||(typeof global!=='undefined'&&global.OLDDOOR))return[];
  const inAny=q=>(L.halls||[]).some(h=>inRect(h,q,-.05))||Object.values(L.rooms).some(R=>inRect(R.r,q,-.05));
  const onWall=m=>L.walls.some(([a,b])=>{const v=sub(b,a),t=Math.max(0,Math.min(1,((m[0]-a[0])*v[0]+(m[1]-a[1])*v[1])/((v[0]*v[0]+v[1]*v[1])||1)));return len(sub(add(a,mul(v,t)),m))<.12});
  const sp=st.ops.reduce((a,o)=>[a[0]+o.pos[0]/st.ops.length,a[1]+o.pos[1]/st.ops.length],[0,0]),C=[];
  for(const h of L.halls||[]){const E=[[[h[0],h[1]],[h[2],h[1]],[0,-1]],[[h[0],h[3]],[h[2],h[3]],[0,1]],[[h[0],h[1]],[h[0],h[3]],[-1,0]],[[h[2],h[1]],[h[2],h[3]],[1,0]]];
    for(const[a,b,n]of E){const v=sub(b,a),Lg=len(v),l=mul(v,1/Lg);for(let t=.9;t<=Lg-.9;t+=.5){const m=add(a,mul(l,t));if(!onWall(m)||inAny(add(m,mul(n,.6)))||!inAny(add(m,mul(n,-.6))))continue;if(Object.values(L.doors).some(D=>len(sub(D.c,m))<1.6))continue;if(inObst(L,add(m,mul(n,-.8)),.4))continue;C.push({c:m,l,n:mul(n,-1),d:len(sub(m,sp))})}}}
  if(!C.length)return[];C.sort((a,b)=>b.d-a.d);const out=[C[0]];if(st.ops.length>=8){const c2=C.find(c=>len(sub(c.c,C[0].c))>6&&c.d>C[0].d*.6);if(c2)out.push(c2)}
  return out.map((c,i)=>({id:'外'+(i+1),c:c.c,l:c.l,n:c.n,in:add(c.c,mul(c.n,.7)),ext:{'1':1,'-1':1},depth:1,ex:true}))}
function extraReinf(st){if(st.L.noReinf)return[];const L=st.L;if(L.defense||L.hz||(typeof global!=='undefined'&&global.OLDRATIO))return[];const hard=!!(st.cfg&&st.cfg.hard),ratio=(typeof global!=='undefined'&&global.RATIO)||hard&&(L.ratioHard||L.base&&L.base.ratioHard)||(L.ratio)||(L.base&&L.base.ratio)||1.5,want=Math.ceil(st.ops.length*ratio),have=st.en.length+(L.reinf||[]).reduce((a,R)=>a+R.n,0);let d=want-have;if(d<=0)return[];
  const sp=st.ops.reduce((a,o)=>[a[0]+o.pos[0]/st.ops.length,a[1]+o.pos[1]/st.ops.length],[0,0]),C=[];
  const areas=(L.halls||[]).concat(Object.values(L.rooms).filter(R=>R.open).map(R=>R.r));for(const r of areas)for(let x=r[0]+.7;x<r[2]-.6;x+=1)for(let y=r[1]+.7;y<r[3]-.6;y+=1){const p=[x,y];if(!inObst(L,p,.6)&&!Object.values(L.rooms).some(R=>!R.open&&inRect(R.r,p,-.4)))C.push({p,d:len(sub(p,sp))})}
  if(!C.length)return[];C.sort((a,b)=>b.d-a.d);const far=C.slice(0,Math.max(1,Math.ceil(C.length*(L.big?.15:.3))));
  const doors=Object.values(L.doors).filter(D=>L.rooms[D.to]&&!L.rooms[D.to].open&&(D.from==='hall'||L.rooms[D.from]&&L.rooms[D.from].open));
  const small=st.ops.length<=8,per=Math.max(small?2:4,Math.ceil(d/8)),out=[];let k=0;st.exDoors=exDoorsOf(st);const XD=st.exDoors;
  while(d>0){const n=Math.min(per,d);d-=n;const P=far[Math.floor(rnd()*far.length)].p,D=doors.length?doors[Math.floor(rnd()*doors.length)]:null;
    const X=XD.length?XD[k%XD.length]:null;out.push({at:(small?12:18)+k*(small?6:7)+Math.floor(rnd()*5),n,pos:X?X.in.slice():P,door:X?X.id:null,from:X?'外扉'+X.id.slice(1)+'（拠点へ帰ってきた敵）':small?'外（拠点へ帰ってきた敵）':'地図の端（足りない分の増援）',toward:D?F(D,-1.5,0):[L.W/2,L.H/2],extra:true});k++}
  return out}
function mkEnemy(st,E){const L=st.L;
  if(E.kind==='guard'){const d=L.doors[E.door],s=E.side==='rand'||E.side==null?(rnd()<.5?-1:1):E.side,ext=d.ext[s];
    const ga=E.a!=null?Math.min(E.a,d.depth-.5):.55;let s2=s,gp=F(d,ga,s*Math.min(ext-.45,3));if(inObst(L,gp,.3)){const q=F(d,ga,-s*Math.min(d.ext[-s]-.45,3));if(!inObst(L,q,.3)){gp=q;s2=-s}else for(let k=1;k<=6;k++){const q2=F(d,ga,s*Math.min(ext-.45,3)*(1-k/7));if(!inObst(L,q2,.3)){gp=q2;break}}}// 家具の中に立たない（ランダム配置で家具がドアの脇に来たとき）
    return{kind:'guard',label:E.label||'隅の立ち番',room:d.to,pos:gp,face:ang(FV(d,1,-s2*.6))+(rnd()-.5)*.5,path:[]}}
  if(E.kind==='cover'){const R=L.rooms[E.room].r;const a=E.area||[R[0]+1.5,R[1]+.8,R[2]-.8,R[3]-.8];let p;for(let g=0;g<40;g++){p=[span([a[0],a[2]]),span([a[1],a[3]])];if(!inObst(L,p,.5))break}
    let hide=E.hide;if(!hide){const ent=Object.values(L.doors).find(d=>d.to===E.room),C=[[R[0]+.5,R[1]+.5],[R[2]-.5,R[1]+.5],[R[2]-.5,R[3]-.5],[R[0]+.5,R[3]-.5]];hide=C.filter(c=>!inObst(L,c,.3)).reduce((b,c)=>!b||len(sub(c,ent.c))>len(sub(b,ent.c))?c:b,null)||[(R[0]+R[2])/2,(R[1]+R[3])/2]}
    return{kind:'cover',label:E.label||'隅へ下がる',room:E.room,pos:p,face:rnd()*6.28-3.14,hide,path:[]}}
  if(E.kind==='post')return{kind:'post',label:E.label||'歩哨',room:E.room,pos:E.pos.slice(),face:E.face!=null?E.face:rnd()*6.28,path:[]};
  if(E.kind==='patrol'){const k=rnd()*E.loop.length|0;return{kind:'patrol',label:E.label||'巡回',room:E.room,pos:E.loop[k].slice(),face:0,loop:E.loop,li:(k+1)%E.loop.length,flank:E.flank&&rnd()<(E.flank.p??.5)?E.flank:null,path:[]}}
  throw new Error('unknown enemy '+E.kind)}

function log(st,m,c){st.logs.push({t:st.t,m,c:c||''})}
// 相方へのひと言（危なかった場面のあとに、少し間をおいて言う）
const RANK={rookie:0,vet:1,ace:2};
// 監督が見ている出来事（隊員の型どおり／型から外れた場面）を数える
function ev(st,o,k){st.ev[k]=(st.ev[k]||0)+1;if(o)st.evj[o.j][k]=(st.evj[o.j][k]||0)+1}
function coach(st,text){st.coach.push({t:st.t,text});log(st,'監督「'+text+'」','coach')}
function advise(st,o,kind){ev(st,o,kind);const m=o.mate;if(!m||!m.alive||!o.alive)return;o.adv=o.adv||{};if(st.t-(o.adv[kind]||-99)<8)return;o.adv[kind]=st.t;
  const up=RANK[m.sk]>=RANK[o.sk],L={
    late:up?['遅れるな、すぐ後ろに付け','間が空くと先頭が一人になるぞ']:['すみません、遅れました'],
    early:up?['合図を待てって','一人で飛び込むな']:['先に出すぎました'],
    muzzle:up?['今の、銃口こっち向いてたぞ','射線に入ってた、気をつけろ']:['射線、すみません'],
    hitmove:up?['今のは危なかったぞ、足を止めて撃て','止まってから撃て']:['止まれば当たってた…'],
    door:up?['開いたドアは中を見ながら通れ','今のドア、見てなかったろ']:['ドア、見落としました'],
    flash:up?['光を見るな、顔を背けろ']:['光を見てしまった'],
    jam:up?['戸口で止まるな、流れろ']:['戸口で詰まりました'],
    bothMove:up?['2人とも動くな、俺が見に行く間はそこで援護しろ','援護を空けるな']:['援護、空けました'],
    missed:up?['まだ残ってたぞ、宣言が早い','死角を残したまま言うな']:['見落としてました']}[kind];
  if(!L)return;const by=up?m:o;st.advq=st.advq||[];st.advq.push({at:st.t+.9,from:by,to:by===m?o:m,text:pick(L),reply:up})}
function say(st,o,text){if(Array.isArray(text))text=pick(text);if(!o||!o.alive&&!/やられた/.test(text))return;st.bubbles.push({o,text,t:st.t})}
// 敵のいる向きを、隊員から見た言葉にする
function dirWord(o,p){const a=wrap(ang(sub(p,o.pos))-o.face),dd=len(sub(p,o.pos));const side=Math.abs(a)<.35?'正面':a<0?'左':'右';return side+(dd>5?'奥':dd<2?'すぐ':'')}

// 次のドアの両脇へ（αは左、βは右）
// 通路確保の組：通路の両端に立ち、ドアの並ぶ通路を見張り続ける
function toPosts(st,tm,posts){posts=posts||tm.posts;tm.phase='post';tm.ops.forEach((o,j)=>{if(!o.alive)return;const P=posts[j%posts.length];o.state='move';o.path=routeH(st,o.pos,P.p,true);o.holdLook=P.look});log(st,tm.ops[0].name.replace(/[αβ]/,'')+'組は'+(tm.role==='security'?'通路に残って安全を確保する':'見張り位置につく'),'info')}
// 作戦の次の一手：ドアから入る／開けた場所を交互前進で進む／見張り位置につく。after があれば、その場所の確保を待つ
function nextItem(st,tm){closeEp(st,tm);if(buddyCarry(st,tm))return;if(rotate(st,tm))return;const it=tm.plan[tm.k];
  if(it&&it.radio){tm.phase='radio';tm.raT=st.t+st.L.radio.dur;alv(tm).forEach(o=>{o.state='hold';o.path=[];o.holdLook=st.L.doors[st.L.radio.door].c});say(st,alv(tm)[0],['通信機だ、呼ぶぞ','無線をつなぐ、見ててくれ']);log(st,alv(tm)[0].name+'が通信機で応援を呼ぶ','info');return}if(!it){if(st.teams.length>1&&rallyOf(st,tm))goRally(st,tm);else{assignHold(st,tm);tm.phase='clear'}return}
  if(needsRelief(st,tm)){if(chainOn(st)&&chainSwap(st,tm))return;requestRelief(st,tm);return}
  if(it.after&&!(st.cleared||{})[it.after]){if(tm.phase!=='waitClear'){tm.phase='waitClear';for(const o of tm.ops)if(o.alive){o.state='hold';o.path=[];o.holdLook=it.door?st.L.doors[it.door].c:(it.look||add(o.pos,[Math.cos(o.face),Math.sin(o.face)]))}}return}
  if((it.door||it.bound)&&st.teams.length>1&&!st.L.defense&&!rootOK(st,tm)){if(tm.phase!=='waitRoot'){tm.phase='waitRoot';tm.wrT0=st.t;for(const o of alv(tm)){o.state='hold';o.path=[];o.holdLook=it.door?st.L.doors[it.door].c:(it.look||o.holdLook)}say(st,alv(tm)[0],['根元が崩れた、ここで止まる','後ろが押さえられていない、待て']);log(st,tm.ops[0].name.replace(/[αβ]/,'')+'組は根元（'+(rootOf(st,tm).ops?rootOf(st,tm).ops[0].name.replace(/[αβ]/,'')+'組':'')+'）が確保されていないので止まる','bad')}return}
  if(it.door)moveToDoor(st,tm);else if(it.bound)startBound(st,tm,it);else if(it.posts)toPosts(st,tm,it.posts)}
// ---------- 経験（回数で学ぶ） ----------
// ドクトリンの型はそのまま。その型の中で、ドアごとの並び方（片側か両側か）、入り方、閃光弾の使い方を、
// その扉を受け持った組の結果（倒れた・負傷した・時間）から少しずつ選び直す。型どおりの選び方を最初の基準にする。
// 隊員ごとにも回数の慣れ（反応と狙い）を持ち越す。
function expOn(st){return st.cfg.learn!==false&&!!st.cfg.exp}
function expTab(st,k){const E=st.cfg.exp,d=E.d=E.d||{},s=d[st.L.key]=d[st.L.key]||{};return s[k]||{}}
function pickArm(st,tm,k,arms,def){const T=expTab(st,k);let N=0;for(const a of arms)N+=(T[a]||{n:0}).n;let best=def,bv=-1e9;
  for(const a of arms){const x=T[a]||{n:0,s:0},n0=2,m0=a===def?0:-.35,m=(x.s+m0*n0)/(x.n+n0),v=m+(st.cfg.learn==='eval'?0:.3*Math.sqrt(Math.log(N+2)/(x.n+1)));if(v>bv){bv=v;best=a}}
  const a0=tm.ops.find(o=>o.alive);if(a0&&a0.sk==='rookie'&&rnd()<.15)best=arms[Math.floor(rnd()*arms.length)];return{arm:best,n:(T[best]||{n:0}).n,N}}
function openEp(st,tm,keys){tm.ep={keys,hp0:tm.ops.reduce((s,o)=>s+(o.alive?o.hp:0),0),t0:st.t}}
function closeEp(st,tm){const e=tm.ep;if(!e)return;tm.ep=null;const hp=tm.ops.reduce((s,o)=>s+(o.alive?o.hp:0),0),lost=e.hp0-hp,r=-lost-.012*Math.min(40,st.t-e.t0);(st.eps=st.eps||[]).push({keys:e.keys,r,lost})}
function learn(exp,st){if(!exp||!st)return;for(const tm of st.teams)closeEp(st,tm);const d=exp.d=exp.d||{},S=d[st.L.key]=d[st.L.key]||{};
  for(const e of st.eps||[])for(const [k,a] of e.keys){const T=S[k]=S[k]||{},x=T[a]=T[a]||{n:0,s:0};x.n++;x.s+=e.r;if(x.n>60){x.s*=60/x.n;x.n=60}}
  exp.rounds=exp.rounds||{};exp.rounds[st.L.key]=(exp.rounds[st.L.key]||0)+1}
function expSummary(exp,L){const S=((exp||{}).d||{})[L.key]||{},out=[];const nm={s:'片側',d:'両側',hook:'フック',cross:'クロス',single:'片側（先頭クロス）'};
  for(const k of Object.keys(S)){if(k.startsWith('side:'))continue;const T=S[k];let best=null,bm=-1e9,n=0;for(const a in T){n+=T[a].n;const m=T[a].s/T[a].n;if(T[a].n>=2&&m>bm){bm=m;best=a}}if(!best)continue;const [en,fl]=best.split('|');out.push({door:k.replace('!','（敵が気づいている）'),n,txt:(nm[en]||en)+'・'+(fl==='1'?'閃光弾':'静かに'),m:bm})}
  return{rounds:((exp||{}).rounds||{})[L.key]||0,doors:out}}
// ---------- 予備・交代 ----------
const alv=tm=>tm.ops.filter(o=>o.alive);
function rallyOf(st,tm){const R=st.L.rally;if(!R||!R.length)return null;if(geoOn(st)){const c=ctrOf(tm);if(c){let b=null,bd=1e9;for(const r of R){const d=pathLen(st,c,r.p);if(d<bd){bd=d;b=r}}if(b)return b}}return R.find(r=>r.blk===tm.blk)||R[0]}
// 担当を終えた組は集結地点へ合流して予備になる（1人は前、1人は後ろを見張る）
// 集結地点の並び位置：通路や通りの向きに沿って1組ずつ並べ、壁の外や家具の中には置かない
function rayLen(ws,p,a,R){const d=[Math.cos(a),Math.sin(a)];if(los(ws,p,add(p,mul(d,R))))return R;let lo=0,hi=R;for(let k=0;k<6;k++){const m=(lo+hi)/2;if(los(ws,p,add(p,mul(d,m))))lo=m;else hi=m}return lo}
/* 射界の効き：視野（±50°）の中で、壁と味方に遮られずに撃てる距離の平均（0〜1、14mで1） */
function fieldOf(st,o,p,a){const R=14,H=50*D2R,N=9;let s=0;/* 閉じたドアは敵が来る所なので、壁と違って先まで見通す扱い */const ws=typeof global!=='undefined'&&global.FACEDOOR?st.ws:(st.wsND||(st.wsND=grid(st.L.walls.slice())));const al=st.ops.filter(u=>u!==o&&u.alive&&len(sub(u.pos,p))<R);for(let i=0;i<N;i++){const b=a-H+2*H*i/(N-1),d=[Math.cos(b),Math.sin(b)];let L=rayLen(ws,p,b,R);for(const u of al){const v=sub(u.pos,p),t=v[0]*d[0]+v[1]*d[1];if(t>.3&&t<L&&Math.abs(v[0]*d[1]-v[1]*d[0])<.45)L=t}s+=L}return s/(N*R)}
/* 背中側（見ていない方向）に壁・家具があるか：0〜1。閉じたドアは盾にならない扱い */
function backCov(st,p,a){const ws=st.wsND||(st.wsND=grid(st.L.walls.slice()));let c=0;/* 見ていない方向＝視野（±50°）の外、左右90°から真後ろまで */for(let k=-3;k<=3;k++){const b=a+Math.PI+k*30*D2R;if(rayLen(ws,p,b,1.3)<1.3||inObst(st.L,add(p,[Math.cos(b)*.7,Math.sin(b)*.7]),.05))c++}return c/7}
/* 射界が狭い（壁や味方で詰まっている）ときに、受け持ちの向きから大きく外れない範囲で一番広く撃てる向きを探し、足りなければ1mまで位置をずらす。
   位置を選ぶときは、背中側に壁や遮蔽物がある所を優先する（神宮さんの指示 2026-12-22） */
function faceOpt(st,o,base){const G=typeof global!=='undefined'?global:{};if(G.OLDFACE)return base;if(o.rgW&&o.cxRole==='retreat_guard'&&!G.OLDRGW)return o.rgPk?base:ang(sub(o.rgW.look,o.pos));const F0=.4+(o.S.foD||0),WB=G.NOBACK||st.ops.length<=2&&!st.L.drill?0:Math.max(0,.15+(o.S.wbD||0)),RR=[.6,1].map(r=>r*(1+(o.S.mvD||0)));/* 2人では先端の見張りが持ち場を離れると突入の援護が薄くなるので、背中の守りでは動かない */
  if(o.fo&&st.t<o.fo.t)return o.fo.a;
  const f0=fieldOf(st,o,o.pos,base),b0=WB?backCov(st,o.pos,base):0;st.flags.faceChk=(st.flags.faceChk||0)+1;
  const narrow=f0<F0,open=WB&&b0<.4&&!o.foBackDone;
  if(!narrow&&!open){o.fo={t:st.t+.8,a:base};o.foQ=null;return base}
  let best={a:base,v:f0+WB*b0,f:f0,q:null};
  if(narrow)for(let k=-6;k<=6;k++){if(!k)continue;const a=base+k*15*D2R,f=fieldOf(st,o,o.pos,a),v=f*(.7+.3*Math.cos(k*15*D2R))+WB*(WB?backCov(st,o.pos,a):0);if(v>best.v)best={a,v,f,q:null}}
  if((best.f<F0||open)&&!G.NOFACEMOVE){for(const r of RR){for(let j=0;j<8;j++){const b=j*Math.PI/4,q=add(o.pos,[Math.cos(b)*r,Math.sin(b)*r]);if(!walkable(st,q)||!los(st.ws,o.pos,q)||st.ops.some(u=>u!==o&&u.alive&&len(sub(u.pos,q))<.7))continue;
    for(let k=-4;k<=4;k++){if(!narrow&&Math.abs(k)>1)continue;const a=base+k*20*D2R,f=fieldOf(st,o,q,a);if(!narrow&&f<f0-.05)continue;const v=f*(.7+.3*Math.cos(k*20*D2R))+WB*backCov(st,q,a)-.05*r;if(v>best.v+.06)best={a,v,f,q}}}}}
  if(open)o.foBackDone=1;
  if(best.a!==base)st.flags.faceTurn=(st.flags.faceTurn||0)+1;if(best.q){st.flags.faceMove=(st.flags.faceMove||0)+1;if(WB&&backCov(st,best.q,best.a)>b0)st.flags.faceBack=(st.flags.faceBack||0)+1}
  o.fo={t:st.t+1.2,a:best.a};o.foQ=best.q;return best.a}
/* 撃たれた隊員が、撃たれたことと方向を味方に知らせる（神宮さんの指示 2026-12-22） */
function attackRep(st,o,p){if(typeof global!=='undefined'&&global.NOREP)return;if(o.repT!=null&&st.t-o.repT<2)return;o.repT=st.t;st.reps=(st.reps||[]).filter(r=>st.t-r.t<4);st.reps.push({p:p.slice(),t:st.t,by:o});st.flags.reps=(st.flags.reps||0)+1;
  const rel=wrap(ang(sub(p,o.pos))-o.face),w=Math.abs(rel)<.8?'正面':Math.abs(rel)>2.3?'後ろ':rel>0?'右':'左';say(st,o,['撃たれた、'+w+'から！','被弾、'+w+'！','撃ってきた、'+w+'だ！'])}
/* 報告を受けた隊員：撃った敵の位置が見える所にいればそちらを、見えなければ撃たれた味方の先（撃たれた方向）を警戒する */
function repLook(st,o){if(!st.reps||!st.reps.length)return null;let b=null,bd=1e9;for(const r of st.reps){if(st.t-r.t>3||r.by===o||!r.by.alive&&st.t-r.t>1.5)continue;const L=len(sub(r.p,o.pos));if(L>25||L>=bd)continue;
    if(los(st.ws,o.pos,r.p)){b=r.p;bd=L;continue}const v=sub(r.p,r.by.pos),q=add(r.by.pos,mul(v,Math.min(2.5,len(v))/(len(v)||1)));if(len(sub(r.by.pos,o.pos))<15&&los(st.ws,o.pos,q)){b=q;bd=L+5}}return b}
function walkable(st,p){const L=st.L;if(inObst(L,p,.35))return false;if((L.halls||[]).some(h=>inRect(h,p,.3)))return true;return Object.values(L.rooms).some(R=>inRect(R.r,p,.35))}
function rallySlot(st,r,i){const dir=r.dir||[0,1.4],side=r.side||[.8,0];let k=0,n=0;for(;n<40;n++){const b=add(r.p,mul(dir,n)),pa=b,pb=add(b,side);if(walkable(st,pa)&&walkable(st,pb)&&los(st.L.wg,r.p,pa)&&los(st.L.wg,pa,pb)){if(k===i)return[pa,pb];k++}}return[r.p,add(r.p,side)]}
function goRally(st,tm){const r=rallyOf(st,tm);st.rallyN=st.rallyN||{};const rk=r.blk+'',slot=st.rallyN[rk]=(st.rallyN[rk]||0)+1,sp=rallySlot(st,r,slot-1),off=[0,0];tm.rsp=sp;tm.phase='torally';tm.door=tm.door||{id:'rally',to:'hall',c:r.p,n:[0,-1],l:[1,0],ext:{'-1':1,'1':1},depth:1};
  alv(tm).forEach((o,j)=>{o.state='move';o.path=routeH(st,o.pos,sp[j],true);o.holdLook=j===0?r.front:r.rear});say(st,alv(tm)[0],['担当終わり、予備に合流する','集結地点へ戻る']);log(st,tm.ops[0].name.replace(/[αβ]/,'')+'組が担当を終え、予備として集結地点へ','info')}
function pairUp(st){if(typeof global!=='undefined'&&global.NOPAIR)return;if(st.teams.length<2||st.t<(st.puNext||0))return;st.puNext=st.t+1;
  const okPh=['hold','rearsec','reserve','waitRelief','wait','torally','waitRoot','post','clear'];
  const busy=['stack','ready','opening','waitbang','entry','pod','cover','clearing'];const lone=st.teams.filter(t=>!t.escort&&!t.radio&&t.ops.length>=2&&alv(t).length===1&&alv(t)[0].hp===2&&!alv(t)[0].cvBusy&&okPh.includes(t.phase)&&!busy.includes(alv(t)[0].state));
  const used=new Set();for(const A of lone){if(used.has(A))continue;const a=alv(A)[0];let B=null,bd=16;for(const t of lone){if(t===A||used.has(t))continue;const d=pathLen(st,a.pos,alv(t)[0].pos);if(d<bd){bd=d;B=t}}if(!B)continue;
    let [P,Q]=B.role==='security'&&A.role!=='security'?[B,A]:[A,B];if(P.role!=='security'&&Q.role!=='security'&&(Q.plan.length-Q.k)>(P.plan.length-P.k))[P,Q]=[Q,P];
    used.add(A);used.add(B);const p=alv(P)[0],q=alv(Q)[0];
    // Q の残りの受け持ちは P の組が引き継ぐ。Q の隊員は P の組へ移る
    const restQ=Q.plan.slice(Q.k).filter(it=>it.door||it.bound);P.plan=P.plan.slice(P.k).concat(restQ);P.k=0;Q.plan=Q.plan.slice(0,Q.k);Q.relieved=true;
    Q.ops=Q.ops.filter(x=>x!==q);Q.phase='clear';q.team=P;q.j=1-p.j;q.side=-p.side;q.side0=q.side;P.ops=[p,q];p.mate=q;q.mate=p;P.relieved=false;P.fatigue=Math.max(P.fatigue||0,Q.fatigue||0);
    const nm=p.name+'と'+q.name;log(st,nm+'が、相棒を失った者どうしで組み直して新しい組になる','good');say(st,p,['相棒をやられた、組むぞ','俺と組め、立て直す']);say(st,q,['了解、組もう','頼む、背中は任せろ']);
    if(!st.flags.pairCoach){st.flags.pairCoach=1;coach(st,'1人になったら、近くの1人と組み直せ。2人1組に戻してから動け')}st.flags.pair=(st.flags.pair||0)+1;
    if(P.role==='security'&&P.posts){toPosts(st,P,P.posts)}else if(P.phase==='reserve'||P.phase==='torally'||P.k>=P.plan.length){q.state='move';q.path=routeH(st,q.pos,add(p.pos,[.8,0]))}else{P.phase='wait';P.waitT=st.t+1.5;q.state='move';q.path=routeH(st,q.pos,add(p.pos,[.8,0]))}}}
function fresh(t){const a=t.ops.filter(o=>o.alive);return a.reduce((s,o)=>s+o.hp,0)/(2*t.ops.length)*Math.max(0,1-.15*(t.fatigue||0))}
function rotate(st,tm){if(typeof global!=='undefined'&&global.NOROT)return false;if(st.teams.length<2||st.L.defense||tm.role==='security'||(tm.fatigue||0)<1&&alv(tm).every(o=>o.hp===2))return false;const rest=tm.plan.slice(tm.k).filter(it=>it.door||it.bound);if(!rest.length)return false;
  const a=alv(tm);if(!a.length)return false;let rv=null,bc=22;const myF=fresh(tm);for(const t of st.teams){const idle=t.phase==='reserve'||t.phase==='torally'||t.phase==='hold'&&t.role!=='security'&&t.k>=t.plan.length;if(t===tm||!idle||alv(t).length!==t.ops.length||!alv(t).every(o=>o.hp===2)||fresh(t)<myF+.1||t.radio)continue;const c=pathLen(st,alv(t)[0].pos,a[0].pos);if(c<bc){bc=c;rv=t}}
  // 近くに手の空いた組がいなければ、同じ棟で通路を押さえている元気な組と役を入れ替える
  if(!rv){for(const t of st.teams){if(t===tm||t.role!=='security'||t.blk!==tm.blk||t.phase!=='hold'||(tm.fatigue||0)<2||alv(t).length!==t.ops.length||!alv(t).every(o=>o.hp===2)||fresh(t)<myF+.1)continue;const c=pathLen(st,alv(t)[0].pos,a[0].pos);if(c>=bc)continue;
    const posts=t.posts;t.role='clear';t.posts=null;t.plan=tm.plan.slice(tm.k);t.k=0;tm.plan=tm.plan.slice(0,tm.k);tm.relieved=true;tm.role='security';tm.posts=posts;
    say(st,alv(t)[0],['先は俺たちが行く、通路を頼む','代わる、通路で息を整えろ']);say(st,a[0],['了解、通路を押さえる','助かる、通路は任せろ']);
    log(st,alv(t)[0].name.replace(/[αβ]/,'')+'組が通路の見張りから先端に出て、続けて部屋を受け持った'+tm.ops[0].name.replace(/[αβ]/,'')+'組が通路を押さえる','info');
    if(!st.flags.rotCoach){st.flags.rotCoach=1;coach(st,'先端はいつも元気な組に。くたびれた組は近くの組と入れ替えて根元側へ下げろ')}st.flags.rot=(st.flags.rot||0)+1;
    nextItem(st,t);toPosts(st,tm,posts);return true}}
  if(!rv)return false;rv.blk=tm.blk;rv.role='clear';rv.plan=tm.plan.slice(tm.k);rv.k=0;tm.plan=tm.plan.slice(0,tm.k);tm.relieved=true;
  say(st,alv(rv)[0],['先は俺たちが行く、休め','代わる、下がって息を整えろ']);say(st,a[0],['助かる、根元へ下がる','了解、下がる']);log(st,alv(rv)[0].name.replace(/[αβ]/,'')+'組が近くから先端を代わり、続けて部屋を受け持った'+tm.ops[0].name.replace(/[αβ]/,'')+'組は根元へ下がる','info');
  if(!st.flags.rotCoach){st.flags.rotCoach=1;coach(st,'先端はいつも元気な組に。くたびれた組は近くの組と入れ替えて根元へ下げろ')}st.flags.rot=(st.flags.rot||0)+1;
  nextItem(st,rv);if(rallyOf(st,tm)){goRally(st,tm)}else tm.phase='hold';return true}
// 1人ずつの補充（試し、st.cfg.chain で入る）：穴の空いたペアには手前（根元側）のペアから1人を送り、負傷者はそのペアへ下がる。1人抜けたペアには、さらに根元側から1人を送る
// ---------- 直列チェーン（1人1役のタクティカルリンク、神宮さんの仕様 2026-12-21） ----------
// 順番の小さい方が根元（上流の支え）、大きい方が先端の作業。人が足りなければ根元から剥がして先端へ回す。
// 部屋を取って奥に入口があれば、先端はその入口を見張る役として残り、上流の全員で次の部屋へ入る（リープフロッグ）。入ったらチェーンを組み直す
// 16人・32人では4人1組のチェーンを並べて同時に動かす（並列）。人が減ったチェーンは根元から剥がし、1人以下になったら近くのチェーンへ合流する
const CX_T={clear_room_4:[{order:1,role:'retreat_guard',label:'退路'},{order:2,role:'corridor_hold',label:'通路'},{order:3,role:'door_watch',label:'戸口'},{order:4,role:'doorway_watch',label:'先端'},{order:5,role:'room_clear',label:'突入'}],
  medic_3:[{order:1,role:'retreat_guard',label:'退路'},{order:2,role:'corridor_hold',label:'通路'},{order:3,role:'medic',label:'衛生兵'}],
  medic_2:[{order:1,role:'retreat_guard',label:'退路'},{order:2,role:'medic',label:'衛生兵'}]};
const CX_POL={leapfrog_detach_mode:'all_below_tip',task5_internal_mode:'flat_entry_group',allow_root_drift_on_shortage:true};
function cxWant(L,cfg){return !!L.chain||!!L.drill||!!(cfg&&cfg.cxSquad&&!L.defense&&L.key!=='chain4old'&&(L.teams.length>=8||!(typeof global!=='undefined'&&global.CXBIG)))}
function cxAvail(X){return X.units.filter(o=>o.alive&&!o.cxCas&&!o.cxLost)}
function cxTag(st,X){return st.cxs.length>1?X.name+'：':''}
function cxSetMode(st,m,why){if(st.cxMode===m)return;st.cxMode=m;st.cxModes.push(m);log(st,'リンク：'+({PARALLEL_MULTI:'並列（チェーン'+st.cxs.filter(x=>x.status==='ACTIVE').length+'本）',SERIAL_SINGLE:'直列1本',ROOT_DRIFT:'根元から剥離',RE_LINK_ADVANCE:'リープフロッグで前進'}[m])+(why?'（'+why+'）':''),'info')}
function cxFree(st,p){const L=st.L;if(!p||(typeof global!=='undefined'&&global.OLDFREE))return p;const G=typeof global!=='undefined'?global:{},inside=q=>(L.halls||[]).some(h=>inRect(h,q,G.OLDWALL?-.3:.3))||Object.values(L.rooms).some(R=>inRect(R.r,q,R.open?-.3:G.OLDWALL?.08:.3)),bad=q=>inObst(L,q,.35)||!wkAt(L,q)||(!!L.wk||!G.OLDWALL)&&!inside(q);if(!bad(p))return p;const r0=roomOf(L,p),ob=inObst(L,p,.35);for(const r of[.4,.7,1,1.4,2,3,4])for(let k=0;k<16;k++){const a=k/16*6.283,q=[p[0]+Math.cos(a)*r,p[1]+Math.sin(a)*r];if(!inObst(L,q,.45)&&wkAt(L,q)&&(!ob||roomOf(L,q)===r0)&&(G.OLDWALL||inside(q)))return q}return p}
/* 運ばれる負傷者は運ぶ隊員の後ろに置くが、そこが壁の向こうなら運ぶ隊員の位置に重ねる（世界側の決まり。点検で見つけた：防衛訓練で運ばれる負傷者が壁を越えていた） */
function carryPos(st,a,c,q){if(typeof global!=='undefined'&&global.OLDCARRYW)return q;if(los(st.L.wg,a.pos,q)&&los(st.L.wg,c.pos,q))return q;st.flags.carryW=(st.flags.carryW||0)+1;return los(st.L.wg,c.pos,a.pos)?a.pos.slice():c.pos.slice()}
/* 1人で動くしかない場面では、いちばん近い負傷者を1人、死角を埋める役に付ける（神宮さんの指示 2026-12-26：負傷者を守るのが第一だが、戦線から完全に離れるのも違う） */
function cxNearW(st,p,maxD,not){if(typeof global!=='undefined'&&global.OLDWFILL)return null;let b=null,bd=maxD;for(const w of st.ops){if(!w.alive||w.hp<1||w.hp>=2||w.carry||w.carried||(not||[]).includes(w)||w.inop&&st.t<w.inop.until||w.downT&&st.t<w.downT)continue;if((st.cxs||[]).some(X=>X.medicFor===w&&X.phase==='medic'))continue;if(!(typeof global!=='undefined'&&global.OLDCODEX41)&&(st.cxCare||[]).some(k=>k.c===w))continue;/* 別のチェーンの隊員から手当てを受けている負傷者は選ばない（自動レビューの指摘） */const d=len(sub(w.pos,p));if(d<bd&&(los(st.L.wg,w.pos,p)||route(st,w.pos,p).length)){bd=d;b=w}}return b}
function cxGo(o,p,look,sp,door,wall){p=cxFree(o._st,p);const prev=o.path;o.state='cx';o.cxDoor=door?door.slice():null;o.cxDest=p.slice();o.path=routeH(o._st,o.pos,p,cxCalm(o._st,o,wall?1.6:sp||1.6));o.cxLook=look?look.slice():null;o.cxSp=sp||1.6;cxLostGo(o._st,o,p,look,prev)}
/* 道が見つからないときは、タクティカルリンクを一旦抜けて来た道を戻り、途中で道が見つかれば入れるリンクに復帰する（神宮さんの指示 2026-12-23） */
function cxBackTrail(st,o){const T=(o.cxTrail||[]).slice().reverse().filter(q=>len(sub(q,o.pos))>.3),out=[];let a=o.pos;
  for(const q of T){if(los(st.ws,a,q)){out.push(q.slice());a=q;continue}const r=route(st,a,q);if(!r.length)break;out.push(...r.map(x=>x.slice()));a=q}return out}
function cxLostGo(st,o,p,look,prev){if(!st||!o.alive||typeof global!=='undefined'&&global.OLDLOST)return;
  if(o.path.length){if(o.cxLost)cxRejoin(st,o,'道が見つかったのでリンクに戻る');return}
  if(len(sub(p,o.pos))<=.6)return;
  if(o.cxLost){o.cxLost.dest=p.slice();o.cxLost.look=look?look.slice():null;o.path=prev||[];return}
  const X=st.cxs&&st.cxs.find(x=>x.units.includes(o));o.cxLost={t:st.t,dest:p.slice(),look:look?look.slice():null,X,chk:0};o.path=cxBackTrail(st,o);o.cxSp=1.4;
  if(X)X.relinkNeed=1;st.flags.lost=(st.flags.lost||0)+1;log(st,o.name+'は道が見つからないので、リンクを一旦抜けて来た道を戻る','info')}
function cxRejoin(st,o,why){o.cxLost=null;st.flags.rejoin=(st.flags.rejoin||0)+1;const X=st.cxs.find(x=>x.units.includes(o));if(X)X.relinkNeed=1;log(st,o.name+'は'+why,'info')}
function cxLostStep(st){if(typeof global!=='undefined'&&global.OLDLOST)return;
  for(const o of st.ops){if(!o.alive)continue;const tr=o.cxTrail||(o.cxTrail=[]);if(!o.cxLost&&(!tr.length||len(sub(o.pos,tr[tr.length-1]))>.8)){tr.push(o.pos.slice());if(tr.length>40)tr.shift()}
    const Lo=o.cxLost;if(!Lo||st.t<Lo.chk)continue;Lo.chk=st.t+.5;
    const r=routeH(st,o.pos,Lo.dest,cxCalm(st,o,1.6));if(r.length){o.path=r;o.cxDest=Lo.dest.slice();o.cxLook=Lo.look;o.cxSp=1.6;cxRejoin(st,o,'戻る途中で道が見つかったのでリンクに戻る');continue}
    if(o.path.length)continue;
    /* 来た道を戻り切っても元の持ち場へ行けないときは、道の通じるほかのリンクに入る */
    let best=null;for(const Y of st.cxs){const U=cxAvail(Y);if(!U.length)continue;for(const u of U){const d=pathLen(st,o.pos,u.pos);if(d<1e9&&(!best||d<best.d))best={Y,u,d}}}
    if(best){const X=st.cxs.find(x=>x.units.includes(o));if(X&&X!==best.Y){X.units=X.units.filter(u=>u!==o);best.Y.units.push(o);o.cxRole='reserve'}const q=add(best.u.pos,[.8,0]);o.cxLost=null;cxGo(o,q,best.u.cxLook||best.u.pos,1.6);if(!o.cxLost)cxRejoin(st,o,(X&&X!==best.Y?best.Y.name+'に入る（道の通じるリンク）':'元のリンクのそばへ戻る'));continue}
    if(st.t-Lo.t>40){o.cxLost=null;log(st,o.name+'は戻れる道が見つからず、その場で待つ','info')}}}

function cxSafe(st,d,side,extra){if(!extra)return safeSpot(st,d,side);const L=st.L,idx=L.byRoom[d.to]||[],lat=stackLat(st,d)+extra,fr=L.rooms[d.from];let best=null,bc=1e9;
  for(let a=-.32;a>=-1.4;a-=.155)for(const b of[lat,lat+.2,lat+.4]){const p=F(d,a,side*b);if(roomOf(L,p)===d.to)continue;if(fr&&!inRect(fr.r,p,.25))continue;let c=0;for(const i of idx){const q=L.cells[i].p;if(los(L.wg,q,p))c++}const sc=c*10+len(sub(p,F(d,-.32,side*lat)));if(sc<bc){bc=sc;best=p}}
  if(!best&&fr&&!(typeof global!=='undefined'&&global.OLDSAFE)){const t=F(d,-.5,side*lat);for(let a=-.4;a>=-3;a-=.3)for(const b of[lat,lat*.7,lat*.4,0,-lat*.4]){const p=F(d,a,side*b);if(!inRect(fr.r,p,.3)||inObst(L,p,.4))continue;let c=0;for(const i of idx){const q=L.cells[i].p;if(los(L.wg,q,p))c++}const sc=c*10+len(sub(p,t));if(sc<bc){bc=sc;best=p}}}
  return best||F(d,-.5,side*lat)}
function cxRoomIdx(X){let n=0;for(let i=0;i<X.ti;i++)if(X.tasks[i].type==='room')n++;return n}
// 退路役：入ってきた側の廊下の角（来た道の最初の曲がり角、なければ5m戻った所）に立ち、入ってきた側を見る（神宮さんの指摘 2026-12-22）
function cxPos(st){const P=st.cfg&&st.cfg.learn!==false&&st.cfg.exp&&st.cfg.exp.p||{};return{rgBack:Math.max(2,Math.min(9,P.rgBack??5)),rgMax:Math.max(4,Math.min(14,P.rgMax??9)),chOut:Math.max(.8,Math.min(3,P.chOut??1.3))}}// 退路役・通路役の立ち位置（神宮さんの指示 2026-12-22）：夜間の微調整で、来た道をどれだけ戻るか・通路役がドアからどれだけ離れるかを直していく
function cxRetreatPost(st,X,D){if(typeof global!=='undefined'&&global.OLDRG2)return null;const K=cxPos(st);const out=F(D,-.9,0),home=X.lastSafe&&len(sub(X.lastSafe,out))>2.5?X.lastSafe:X.start;if(!home||len(sub(home,out))<2)return null;const P=route(st,out,home);if(!P||!P.length)return null;
  let acc=0,prev=out;for(let i=0;i<P.length;i++){const q=P[i],seg=sub(q,prev),sl=len(seg);if(acc+sl>=2.2){let p,nx;if(acc+sl<=K.rgMax){p=q;nx=P[i+1]||home}else{const t=Math.max(0,Math.min(1,(K.rgBack-acc)/(sl||1)));p=add(prev,mul(seg,t));nx=q}let lk=len(sub(nx,p))>.6?nx:home;if(len(sub(lk,p))<.6){const dv=sub(p,prev),dl=len(dv)||1;lk=add(p,mul(dv,4/dl))}return{p:inObst(st.L,p,.35)?prev:p,look:lk}}acc+=sl;prev=q}return null}
/* 4人・8人の退路役（神宮さんの指示 2026-12-23）：背中に壁を置き、増援の入口が見える位置に立って増援を止める。
   ときどき背中の壁の角から逆側をのぞいて、そちらも見る */
function cxRgWall(st,X,base){const G=typeof global!=='undefined'?global:{};if(G.OLDRGW||!st.exDoors||!st.exDoors.length||st.ops.length<4||st.ops.length>(G.RGW8?8:5)||!base)return null;
  const key=base.p.map(v=>v.toFixed(1)).join(',');X.rgw=X.rgw||{};if(X.rgw[key]!==undefined)return X.rgw[key];
  const L=st.L,wsW=st.wsND||(st.wsND=grid(L.walls.slice())),inAny=q=>(L.halls||[]).some(h=>inRect(h,q,-.3))||Object.values(L.rooms).some(R=>inRect(R.r,q,-.3));
  const ex=st.exDoors.map(d=>d.in);let best=null;
  for(let r=0;r<=6;r+=.5)for(let k=0;k<(r?16:1);k++){const t=k*Math.PI/8,p=add(base.p,[Math.cos(t)*r,Math.sin(t)*r]);if(!inAny(p)||inObst(L,p,.35))continue;
    const tg=ex.filter(q=>len(sub(q,p))<30&&los(wsW,p,q));if(!tg.length)continue;const q0=tg.reduce((a,b)=>len(sub(b,p))<len(sub(a,p))?b:a),a=ang(sub(q0,p));
    const bk=rayLen(wsW,p,a+Math.PI,1.2),bc=backCov(st,p,a),pl=pathLen(st,p,base.p);if(pl>9)continue;
    const sc=(bk<.9?1.2:0)+bc*1.5+(los(wsW,p,base.look)?.4:0)-pl*.06;if(!best||sc>best.sc)best={p,a,sc,bk}}
  let out=null;if(best&&best.bk<.9){/* のぞく所：背中の壁に沿って1.2mまで動き、壁の向こう（背中側）が4m以上見通せる所 */let pk=null;
    for(const sg of[1,-1])for(let d=.4;d<=2.2;d+=.2){const sd=best.a+sg*Math.PI/2,q=add(best.p,[Math.cos(sd)*d,Math.sin(sd)*d]);if(!inAny(q)||inObst(L,q,.3)||!los(wsW,best.p,q))continue;if(rayLen(wsW,q,best.a+Math.PI,6)>=4){pk={q,look:add(q,[Math.cos(best.a+Math.PI)*5,Math.sin(best.a+Math.PI)*5])};break}}
    out={p:best.p,look:add(best.p,[Math.cos(best.a)*5,Math.sin(best.a)*5]),peek:pk,wall:true}}
  X.rgw[key]=out;return out}
/* 世界側の決まり（デモ）：隊員はときどき止まる。短い止まり（2秒前後）と長い止まり（5〜10秒）。理由は決めず、起きた隊員が長さに合う理由を付けて申告する（神宮さんの指示 2026-12-23）。
   撃ち合いの最中とドアを通るときに起きやすく、新人ほど起きやすい。外のゲームでは rules.stops を切り、同じ申告を session.disable で渡す */
/* デモページだけの言い回し（神宮さんの指示 2026-12-23）。外のゲームから申告されたときは、渡された理由だけを使い、ここからは喋らない */
const STOP_WHY={short:["リロード！", "足を取られた", "待て、引っかかった", "スリングが絡んだ", "くしゃみ出る", "目にゴミが入った", "ヘルメットがずれた", "マガジン落とした", "靴ひもがほどけた", "しゃっくり止まらん", "あ、鼻水", "手袋脱げそう", "眼鏡が曇った", "汗が目に入った", "ストラップ締め直す", "ちょっと待て、肩が攣りそう", "咳が出る", "耳がかゆい", "今の音なんだ？", "足が滑った", "段差でつまずいた", "ポーチが開いた", "ライトが消えた、点け直す", "無線が鳴った", "肘ぶつけた", "ちょっと息を整える", "口に虫が入った", "ベルトが落ちる", "ニーパッドがずれた", "蚊がいる", "指を挟んだ", "おっと、床が濡れてる", "銃のスリングに腕が", "グリップが汗で滑る", "靴に小石", "帽子が落ちた", "水を一口", "瞬きが止まらん", "ドアの取っ手に袖が", "肩のパッチがはがれた", "あくびが出た", "腹が鳴った", "鼻がむずむずする", "髪が目にかかった", "腕時計が引っかかった", "ゴーグルを拭く", "喉がいがらっぽい", "弾倉の向きを直す", "指が冷えた", "ちょっと待て、気のせいか", "足の指をぶつけた", "服が壁に引っかかった", "照準がずれた、直す", "ケーブルを踏んだ", "思わずのけぞった", "ガムを落とした", "靴下がずれた", "ポケットの中身が出た", "くしゃみ二連発", "よろけた","背中かゆい","今なんか踏んだ","目薬さしたい","うわ、蜘蛛の巣","ポケットに何か入ってる"],long:["弾詰まり、処置する！", "装備が引っかかった、外す", "足をひねった、少し待て", "無線を直す、待て", "足がつった！", "鼻血が出た、止める", "レンズにひびが入った、交換する", "ブーツのひもが切れた", "腹が痛い、ちょっと待て", "マガジンが抜けない", "銃のボルトが戻らない", "ベストのバックルが壊れた", "目にしみる、洗う", "吐き気がする、少し待て", "ふくらはぎがつった", "ライトが壊れた、予備に替える", "ヘッドセットの線が切れた", "手首をひねった", "転んだ、すぐ立つ", "グローブの中にガラス片", "眼鏡を落とした、探す", "ホルスターが外れた", "喉に何か詰まった", "ひざを打った、痛い", "スリングの金具が壊れた", "弾をばらまいた、拾う", "耳鳴りがひどい", "めまいがする", "指を切った、巻く", "背中がつった", "サイトが外れた、付け直す", "マガジンポーチごと落ちた", "足首が抜けない、何かに挟まった", "汗で手が滑って銃を落とした", "鼻が詰まって息がしにくい", "水筒が漏れてる", "服のファスナーが噛んだ", "くしゃみが止まらない", "ブーツに水が入った", "肩が外れそう、少し待て"]};
function stopStep(st){/* 入っているステージ（デモ）は既定で起きる。防衛訓練と持ち場の対戦は除く。World v1 の地図は rules.stops を書いたときだけ */const R=st.L.rules?st.L.rules.stops:(st.L.defense||st.L.drill||st.L.hz?null:{});if(!R||st.goT==null||st.res||st.cxPhase==='home'||(typeof global!=='undefined'&&global.OLDSTOP))return;
  for(const o of st.ops){if(!o.alive||o.escort||o.inop&&st.t<o.inop.until)continue;const sk={rookie:1.5,vet:1,ace:.6}[o.sk]||1,door=Object.values(st.L.doors).some(d=>len(sub(o.pos,d.c))<1.5);
    const rate=((R.base||1/300)+(o.tgt?(R.fight||1/40):0)+(door&&o.path&&o.path.length?(R.door||1/60):0))*sk;if(rnd()>=rate*DT)continue;
    const long=rnd()<(R.longP||.25),sec=long?5+rnd()*5:1.6+rnd()*.8,why=st.L.rules?null:(()=>{const A=long?STOP_WHY.long:STOP_WHY.short;return A[Math.floor(rnd()*A.length)]})()/* 外のゲームの地図（World v1）では喋らない */;stopOp(st,o,sec,['fire','move','look'],why)}}
function stopOp(st,o,sec,what,why){o.inop={until:st.t+sec,fire:what.includes('fire'),move:what.includes('move'),look:what.includes('look'),why:why||null,sec};o.coveredBy=null;st.flags.stops=(st.flags.stops||0)+1;if(sec>=4)st.flags.longStops=(st.flags.longStops||0)+1;
  if(why)say(st,o,why);log(st,o.name+'が止まる（'+Math.round(sec*10)/10+'秒）'+(why?'：「'+why+'」':''),'bad')}
/* 止まった隊員がいるときの周りの決まり（神宮さんの方針 2026-12-23）：代わりの位置に着くまでの時間より止まる時間が長いときだけ役を引き継ぎ、戻ったら交代する。
   短ければ動かず、近くの仲間がその向きを見る（突入の直前の2人なら相方はそのまま待つ）。知らせが来なければ何も起きない */
const TAKE_ROLES=['room_clear','doorway_watch','door_watch','corridor_hold','retreat_guard','watch','forward_threat_watch'];
/* 役を引き継いだら、チェーンの持ち場（ノード）も入れ替える（自動レビューの指摘）。戻ったら入れ替え直す */
function cxMoveNodes(st,from,to){if(typeof global!=='undefined'&&global.OLDNODESWAP)return[];const out=[];for(const X of st.cxs||[]){const N=X.chain&&X.chain.nodes;if(!N)continue;for(const n of N)if(n.unit===from){n.unit=to;out.push(n)}}return out}
function cxBackNodes(T){for(const n of T.nodes||[])if(n.unit===T.u)n.unit=T.o;for(const n of T.unodes||[])if(n.unit===T.o)n.unit=T.u}
function cxCoverInop(st){if(typeof global!=='undefined'&&global.NOCOVERINOP)return;
  for(const u of st.ops){if(u.coverFor&&(st.t>=u.coverFor.until||!u.coverFor.o.alive))u.coverFor=null;
    const T=u.takeFor;if(T&&(!T.o.alive||!(T.o.inop&&st.t<T.o.inop.until)||!u.alive)){u.takeFor=null;if(T.o.alive&&u.alive&&u.cxRole===T.role){T.o.cxRole=T.role;u.cxRole=T.myRole;cxBackNodes(Object.assign({u},T));if(T.myDest)cxGo(u,T.myDest,T.myLook||T.myDest,1.6);log(st,T.o.name+'が戻ったので、'+u.name+'は'+(ROLE_JA_E[T.role]||T.role)+'を返して元の'+(ROLE_JA_E[T.myRole]||'持ち場')+'へ戻る','info')}else if(T.o.alive&&!u.alive){T.o.cxRole=T.role;cxBackNodes(Object.assign({u},T))}}}
  for(const o of st.ops){if(!o.alive||!o.inop||st.t>=o.inop.until){if(o.inop&&st.t>=o.inop.until){o.inop=null;o.coveredBy=null}continue}/* 代わりをしている隊員自身が止まったら、先にその代わりを解いて元の役に戻す（入れ子の代わりで役が入れ替わったまま残らないように。自動レビューの指摘） */if(o.takeFor&&!(typeof global!=='undefined'&&global.OLDNESTED)){const T=o.takeFor;o.takeFor=null;if(T.o.alive&&o.cxRole===T.role){T.o.cxRole=T.role;o.cxRole=T.myRole;cxBackNodes(Object.assign({u:o},T));T.o.coveredBy=null;/* 行き先と見る向きも自分の持ち場へ戻す（止まっている間は動かず、戻ったら自分の持ち場へ向かう。自動レビューの指摘） */if(T.myDest&&!(typeof global!=='undefined'&&global.OLDNESTDEST))cxGo(o,T.myDest,T.myLook||T.myDest,1.6);log(st,o.name+'も止まったので、'+T.o.name+'の'+(ROLE_JA_E[T.role]||'役')+'の代わりをいったん解く','info')}}if(o.coveredBy&&o.coveredBy.alive&&(o.coveredBy.coverFor&&o.coveredBy.coverFor.o===o||o.coveredBy.takeFor&&o.coveredBy.takeFor.o===o))continue;
    const X=(st.cxs||[]).find(x=>x.units.includes(o)),pool=(X?X.units:st.ops).filter(u=>u!==o&&u.alive&&!(u.inop&&st.t<u.inop.until)&&!u.tgt&&!u.coverFor&&!u.takeFor&&!u.cxIn&&u.cxRole!=='wounded');if(!pool.length)continue;
    let why0=null;const left=o.inop.until-st.t,post=o.path&&o.path.length?o.path[o.path.length-1]:o.pos,look=o.cxLook||add(o.pos,[Math.cos(o.face)*6,Math.sin(o.face)*6]);
    /* 引き継ぐか：代わりの隊員が持ち場に着くまでの時間より、止まる時間が長いときだけ */
    if(!TAKE_ROLES.includes(o.cxRole))why0='持ち場の役ではないので動かず';else if(!(typeof global!=='undefined'&&global.NOTAKE)){const ord=u=>(u.cxRole==='reserve'?0:1);let best=null;for(const u of pool){const tt=pathLen(st,u.pos,post)/1.6+.5;if(!best||ord(u)<ord(best.u)||ord(u)===ord(best.u)&&tt<best.tt)best={u,tt}}why0=best?'代わりが着く（'+Math.round(best.tt)+'秒）より早く戻れるので動かず':'代わりにつける人がいないので動かず';
      if(best&&left>best.tt+1){const u=best.u,q=inObst(st.L,add(post,[.6,0]),.3)?post:add(post,[.6,0]);u.takeFor={o,role:o.cxRole,myRole:u.cxRole,myDest:u.path&&u.path.length?u.path[u.path.length-1].slice():u.pos.slice(),myLook:u.cxLook};u.cxRole=o.cxRole;/* 代わりの隊員がすでに持ち場を持っていたら、止まった隊員と持ち場を入れ替える（1人が2つの持ち場を持たない。自動レビューの指摘） */{const un=typeof global!=='undefined'&&global.OLDNODEDUP?[]:(st.cxs||[]).flatMap(X=>X.chain&&X.chain.nodes?X.chain.nodes.filter(n=>n.unit===u):[]);u.takeFor.nodes=cxMoveNodes(st,o,u);for(const n of un)n.unit=o;u.takeFor.unodes=un;if(un.length)o.cxRole=un[0].role}cxGo(u,q,look,1.8);o.coveredBy=u;st.flags.takeover=(st.flags.takeover||0)+1;
        log(st,u.name+'が'+o.name+'の'+(ROLE_JA_E[o.cxRole]||'役')+'を引き継ぐ（'+o.name+'は'+Math.round(left)+'秒止まる、'+u.name+'は'+Math.round(best.tt)+'秒で着く）','info');continue}}
    const pair={room_clear:'doorway_watch',doorway_watch:'room_clear',entry_member:'entry_member'}[o.cxRole];const b=pool.find(u=>pair&&u.cxRole===pair)||pool.reduce((a,u)=>len(sub(u.pos,o.pos))<len(sub(a.pos,o.pos))?u:a);
    if(len(sub(b.pos,o.pos))>8)continue;b.coverFor={o,until:o.inop.until,look:add(o.pos,[Math.cos(o.face)*6,Math.sin(o.face)*6])};o.coveredBy=b;st.flags.coverInop=(st.flags.coverInop||0)+1;
    if(pair&&b.cxRole===pair&&!o.cxIn&&X&&X.phase==='stack'){b.cxPause=Math.max(b.cxPause||0,o.inop.until);log(st,o.name+'が止まった。'+(left<4?'短いので':(why0||'')+'、')+b.name+'はそのまま待ち、'+o.name+'の向きを見る','info')}
    else log(st,o.name+'が止まった。'+(left<4||!why0?'短いので動かず':why0)+'、'+b.name+'が代わりに'+o.name+'の受け持ちの向きを見る','info')}}
const ROLE_JA_E={room_clear:'突入',doorway_watch:'先端',door_watch:'戸口',corridor_hold:'通路',retreat_guard:'退路',reserve:'予備',watch:'見張り',forward_threat_watch:'見張り',entry_member:'突入'};
function cxRgPeek(st){if(typeof global!=='undefined'&&(global.OLDRGW||global.NORGPEEK))return;for(const o of st.ops){const W=o.rgW;if(!o.alive||o.cxRole!=='retreat_guard'||!W||!W.peek){if(o.rgPk)o.rgPk=null;continue}
  if(o.tgt||threatNear(st,o.pos)){if(o.rgPk){o.rgPk=null;cxGo(o,W.p,W.look,1.4)}continue}
  if(o.rgPk){if(st.t>=o.rgPk.until){o.rgPk=null;W.next=st.t+6+((o.i*37)%30)/10;cxGo(o,W.p,W.look,1.4)}continue}
  if(!o.path.length&&len(sub(o.pos,W.p))<.4&&st.t>=(W.next||(W.next=st.t+4))){o.rgPk={until:st.t+1.8};st.flags.rgPeek=(st.flags.rgPeek||0)+1;cxGo(o,W.peek.q,W.peek.look,1.4)}}}
function cxPost(st,X,role,D){if(role==='retreat_guard'){const b=cxPostRaw(st,X,role,D),w=cxRgWall(st,X,b);return w||b}return cxPostRaw(st,X,role,D)}
function cxPostRaw(st,X,role,D){if(!X.contactPt&&!st.L.chain&&!(typeof global!=='undefined'&&global.NOFWD)&&(role==='retreat_guard'||role==='corridor_hold')){if(role==='retreat_guard'){const q=cxRetreatPost(st,X,D);if(q)return q}return{p:cxSafe(st,D,role==='retreat_guard'?-1:1,role==='retreat_guard'?1.6:cxPos(st).chOut),look:F(D,-.6,role==='retreat_guard'?-6:6)}}const P=st.L.chain&&st.L.chain.posts?(st.L.chain.posts[cxRoomIdx(X)]||{}):{};
  if(!P.corridor&&X.secPosts&&X.secPosts.length&&!(typeof global!=='undefined'&&global.NOSECP)){const c=X.secPosts.map(q=>({q,d:pathLen(st,q.p,D.c)})).filter(z=>z.d<((typeof global!=='undefined'&&global.OLDRG)?35:18)).sort((a,b)=>a.d-b.d);const rg=X.chain&&X.chain.nodes.some(n=>n.role==='retreat_guard'&&n.state!=='VACATED_DRIFTED');if(typeof global!=='undefined'&&global.OLDSEC){const c2=c.filter(z=>z.d<18);if(c2[0]){if(role==='corridor_hold')return{p:c2[0].q.p,look:c2[0].q.look};if(role==='retreat_guard'&&c2[1])return{p:c2[1].q.p,look:c2[1].q.look}}}else if(role==='retreat_guard'&&c[0]){const q=cxRetreatPost(st,X,D);return q||{p:c[0].q.p,look:c[0].q.look}}if(role==='corridor_hold'&&!(typeof global!=='undefined'&&global.OLDSEC)){const z=rg?c[1]:c[0];if(z&&z.d<18)return{p:z.q.p,look:z.q.look}}}
  if(role==='retreat_guard')return P.retreat||cxRetreatPost(st,X,D)||{p:X.lastSafe,look:D.c};if(role==='corridor_hold')return P.corridor||{p:cxSafe(st,D,1,cxPos(st).chOut),look:F(D,-.6,6)};
  if(role==='doorway_watch')return{p:cxSafe(st,D,1),look:D.c};if(role==='door_watch')return{p:cxSafe(st,D,-1,1.1),look:D.c};return{p:cxSafe(st,D,-1),look:D.c}}
// 作戦目標ごとのモデル（multi_model_tactical_link v2.0.0）：部屋を受け持つチェーンを目標の近さで束ねる。見張りだけのチェーンは近いモデルの予備
function cxObj(st,X){const P=X.tasks.filter(t=>t.type==='room').map(t=>st.L.doors[t.door].c);if(!P.length)return null;return[P.reduce((a,p)=>a+p[0],0)/P.length,P.reduce((a,p)=>a+p[1],0)/P.length]}
function cxModels(st){const W=st.cxs.map(X=>({X,o:cxObj(st,X)})),R=W.filter(w=>w.o);if(R.length<2)return;const k=Math.max(2,Math.min(4,Math.round(st.cxs.length/3)));
  const C=[R[0].o.slice()];while(C.length<k){let b=null,bd=-1;for(const w of R){const d=Math.min(...C.map(c=>len(sub(c,w.o))));if(d>bd){bd=d;b=w}}C.push(b.o.slice())}
  for(let it=0;it<8;it++){const g=C.map(()=>[]);for(const w of R){let j=0;C.forEach((c,i)=>{if(len(sub(c,w.o))<len(sub(C[j],w.o)))j=i});g[j].push(w.o);w.j=j}g.forEach((a,i)=>{if(a.length)C[i]=[a.reduce((s,p)=>s+p[0],0)/a.length,a.reduce((s,p)=>s+p[1],0)/a.length]})}
  st.cxModels=C.map((c,i)=>({id:'M'+(i+1),c,r:4,chains:[]}));
  for(const w of W){let j=w.j;if(j==null){const p=cxAvail(w.X)[0].pos;j=0;C.forEach((c,i)=>{if(len(sub(c,p))<len(sub(C[j],p)))j=i})}const M=st.cxModels[j];w.X.model=M;M.chains.push(w.X);w.X.reserve=!w.o}
  for(const M of st.cxModels){for(const X of M.chains)for(const t of X.tasks)if(t.type==='room')M.r=Math.max(M.r,len(sub(st.L.doors[t.door].c,M.c))+3);M.nb=st.cxModels.filter(N=>N!==M).sort((a,b)=>len(sub(a.c,M.c))-len(sub(b.c,M.c)))}
  log(st,'作戦目標を'+k+'つのモデルに分ける：'+st.cxModels.map(M=>M.id+'＝'+M.chains.map(X=>X.name.replace('チェーン','')+(X.reserve?'(予備)':'')).join('・')).join('、'),'info')}
function cxTask(X){return X.tasks[X.ti]}
/* 槍の形（神宮さんの指示 2026-12-23）：1本のタクティカルリンクは、リンクの中から先頭4人（突入・先端・戸口・通路）を選んで穂先にして進む。
   柄（退路と予備）は穂先のすぐ後ろで支え、負傷者は遠くの回収地点まで下げず、槍の最後尾（石づき）に置く */
const SPEAR=()=>!(typeof global!=='undefined'&&global.OLDSPEAR);
function cxShaftPt(st,X,D,dist){if(!D)return null;const out=F(D,-.9,0),home=X.lastSafe&&len(sub(X.lastSafe,out))>2.5?X.lastSafe:X.start;if(!home)return null;const P=route(st,out,home);if(!P||!P.length)return null;
  let acc=0,prev=out;for(const q of P){const v=sub(q,prev),l=len(v);if(acc+l>=dist){const p=add(prev,mul(v,(dist-acc)/(l||1)));return inObst(st.L,p,.4)?prev:p}acc+=l;prev=q}return prev}
function cxButt(st,X){if(!SPEAR()||typeof global!=='undefined'&&global.NOBUTT)return null;const tk=cxTask(X),D=tk&&tk.door?st.L.doors[tk.door]:null;if(!D)return null;/* 片づけた安全な所が槍の届く範囲（8m）にあれば、そこを石づきにする */const sf=X.contactPt||X.lastSafe;if(sf&&pathLen(st,sf,D.c)<=8)return sf;const rg=cxNode(X,'retreat_guard');
  if(rg){const q=rg.unit.path&&rg.unit.path.length?rg.unit.path[rg.unit.path.length-1]:rg.unit.pos,v=sub(q,D.c),l=len(v)||1;const p=add(q,mul(v,1.2/l));if(!inObst(st.L,p,.35)&&los(st.wsND||(st.wsND=grid(st.L.walls.slice())),q,p)&&pathLen(st,p,D.c)<14)return p;return q}
  return cxShaftPt(st,X,D,5)}
function cxLink(st,X,tpl,why){const T=CX_T[tpl],U=cxAvail(X);if(!U.length)return;/* 組み直したら、止まった隊員の代わりの引き継ぎは終わり（新しい割り振りが優先。古い役へ戻すと持ち場と食い違う、点検で見つけた） */if(!(typeof global!=='undefined'&&global.OLDRELINKTAKE))for(const u of X.units){if(u.takeFor){u.takeFor.o.coveredBy=null;u.takeFor=null}}const tk=cxTask(X),D=tk&&tk.door?st.L.doors[tk.door]:null;
  let nodes=T.map(n=>Object.assign({},n,{unit:null,state:'HOLDING'}));X.drift=0;
  if(U.length<nodes.length&&CX_POL.allow_root_drift_on_shortage){const drop=nodes.length-U.length;const KEEP=['room_clear','doorway_watch','medic','retreat_guard','door_watch','corridor_hold'];const ord=nodes.slice().sort((a,b)=>KEEP.indexOf(b.role)-KEEP.indexOf(a.role));for(let i=0;i<drop;i++)ord[i].state='VACATED_DRIFTED';X.drift=drop;log(st,cxTag(st,X)+'人が'+U.length+'人なので根元から'+drop+'役を外す','info')}
  const tgt=tpl==='clear_room_4'?(D?D.c:U[0].pos):(X.medicFor?X.medicFor.pos:U[0].pos);/* 長く止まっている隊員は先頭の役に選ばない（外すと根元側の役か予備になる） */const stopP=u=>!(typeof global!=='undefined'&&global.OLDNODESWAP)&&u.inop&&u.inop.until-st.t>3?500:0;const pool=U.slice().sort((a,b)=>stopP(a)-stopP(b)+(b.hp-a.hp)*6+pathLen(st,a.pos,tgt)-pathLen(st,b.pos,tgt));
  for(let i=nodes.length-1;i>=0;i--){if(nodes[i].state==='VACATED_DRIFTED')continue;const u=pool.shift();if(!u){nodes[i].state='VACATED_DRIFTED';continue}nodes[i].unit=u;u.cxRole=nodes[i].role;u.cxOrder=nodes[i].order}
  X.chain={template:tpl,status:'ACTIVE',nodes};X.task5=null;X.relinkNeed=0;
  if(SPEAR()&&D&&!(typeof global!=='undefined'&&global.NOBUTT)){const bt=cxButt(st,X);if(bt)for(const w of X.units)if(w.alive&&w.cxRole==='wounded'&&w!==X.medicFor&&!w.cxBusy&&!(st.cxCare||[]).some(k=>k.c===w)&&pathLen(st,w.pos,bt)>3)cxGo(w,bt,D.c,.9)}
  {const rp=SPEAR()&&D&&cxShaftPt(st,X,D,3.2)||X.contactPt||X.lastSafe||X.start;pool.forEach((u,i)=>{u.cxRole='reserve';u.cxOrder=9;const q=add(rp,[((i%2)?1:-1)*1.1,(i>>1)*1.1-.5]);cxGo(u,inObst(st.L,q,.4)?rp:q,cxOut(st,q,D?D.c:q,X.model),1.6)})}
  for(const n of nodes){if(!n.unit)continue;const u=n.unit;u.cxDelay=0;u.cxEnt=null;u.cxPeri=false;if(n.role==='medic'){cxGo(u,X.medicFor.pos,X.medicFor.pos,1.8);continue}if(!D){cxGo(u,u.pos,X.medicFor?X.medicFor.pos:u.pos,1.5);continue}const P=cxPost(st,X,n.role,D),dr=n.role==='room_clear'||n.role==='doorway_watch';if(n.role==='retreat_guard'&&X.contactPt&&!st.L.chain&&!P.wall)P.look=cxAxis(st,P.p)||cxOut(st,P.p,P.look,X.model);cxGo(u,P.p,P.look,dr?1.6:1.5,dr?D.c:null);u.rgW=n.role==='retreat_guard'&&P.wall?P:null;if(u.rgW&&!st.flags.rgWall){st.flags.rgWall=1;log(st,u.name+'（退路）は背中に壁を置き、増援の入口が見える所に立つ','info')}if(dr&&!(typeof global!=='undefined'&&global.NOSTAG)&&nodes.some(m=>m.role==='corridor_hold'&&m.unit)&&pathLen(st,u.pos,P.p)>5)u.cxPause=st.t+99}
  X.phase=tpl==='clear_room_4'?'stack':'medic';X.pt=st.t;if(X.phase==='medic')X.mStart=st.t;
  log(st,cxTag(st,X)+'チェーン：'+nodes.filter(n=>n.unit).map(n=>n.order+'.'+n.label+'='+n.unit.name).join(' → ')+(why?'（'+why+'）':''),'info')}
function cxNode(X,role){const c=X.chain;return c&&c.nodes.find(n=>n.role===role&&n.unit&&n.unit.alive)}
function cxArrived(o){return o.alive&&(!o.path||!o.path.length)}
function cxUnseen(st,room){const C=st.L.cells,un=[],inn=!(typeof global!=='undefined'&&global.OLDLOOK)&&st.L.rooms[room]&&!st.L.rooms[room].open,S=inn?(st.seenIn||st.seen):st.seen;for(let i=0;i<C.length;i++)if(!S[i]&&C[i].room===room)un.push(C[i].p);return un}// 戸口から右・左を見ただけでは足りない。部屋に入って中から見た場所だけを確かめたことにする（神宮さんの指摘 2026-12-22）
function cxOpen(st,D){if(st.open[D.id])return;st.open[D.id]=true;st.ws=walls(st);for(const e of st.en)if(e.room===D.to)alertOne(st,e,D.c,.45+rnd()*.5)}
// 建物の形の認識（神宮さんの指示 2026-12-22）：部屋を「種類・広さ・ドアが角に寄っているか・家具・ドアの数」でまとめ、形ごとに入り方（2人目の間・入る速さ・確認にかける時間）を覚える。ステージや配置が変わっても同じ形なら同じ学びを使う
function shapeSig(L,D){if(!D)return null;const R=L.rooms[D.to];if(!R||R.open)return null;const[x0,y0,x1,y1]=R.r,A=(x1-x0)*(y1-y0),hz=Math.abs(D.n[1])>.5,u=hz?D.c[0]:D.c[1],a=hz?x0:y0,b=hz?x1:y1,cor=Math.min(u-a,b-u)<1.7;
  const nd=Object.values(L.doors).filter(d=>d.to===D.to||d.from===D.to).length,fu=(L.obst||[]).some(o=>{const c=[(o[0]+o[2])/2,(o[1]+o[3])/2];return c[0]>x0&&c[0]<x1&&c[1]>y0&&c[1]<y1});
  return(R.kind==='trench'?'T':R.kind==='bunker'?'B':'R')+(A<26?'S':A<55?'M':'L')+(cor?'c':'m')+(fu?'f':'-')+(nd>1?'2':'1')}
function cxShape(st,D){const z={dly:0,spd:0,sr:0};if(!D||(typeof global!=='undefined'&&global.NOSHAPE)||!st.cfg||st.cfg.learn===false||!st.cfg.exp||!st.cfg.exp.s)return z;const k=shapeSig(st.L,D),v=k&&st.cfg.exp.s[k];if(!v)return z;
  return{dly:Math.max(-.15,Math.min(.15,v.dly||0)),spd:Math.max(-.45,Math.min(.45,v.spd||0)),sr:Math.max(-6,Math.min(6,v.sr||0))}}
function cxSearch(st,units,room,t0){const sh=cxShape(st,st.cxEntDoor&&st.cxEntDoor[room]);const un=cxUnseen(st,room);if(!un.length)return true;const tot=st.L.cells.filter(c=>c.room===room).length;if(!(typeof global!=='undefined'&&global.NOSEARCHCAP)&&(typeof global!=='undefined'&&global.OLDSEARCH?(un.length<=Math.max(2,tot*.06)||t0!=null&&st.t-t0>Math.min(20,6+tot*.05)):(un.length<=Math.max(1,tot*.02)||t0!=null&&st.t-t0>Math.min(30,9+tot*.08)+sh.sr))&&!st.en.some(e=>e.alive&&e.room===room))return true;if(!(typeof global!=='undefined'&&global.OLDSEARCH)&&t0!=null&&st.t-t0>45&&!st.en.some(e=>e.alive&&roomOf(st.L,e.pos)===room))return true;/* 見えない隅が残っても45秒で切り上げる */for(const u of units){if(!u.alive)continue;if(u.state==='cx'&&u.path.length)continue;if(u.state!=='clearing'&&st.t>=(u.cxGl||0)){u.cxGl=st.t+.7;const c=un.reduce((b,p)=>!b||len(sub(p,u.pos))<len(sub(b,u.pos))?p:b,null);if(!(typeof global!=='undefined'&&global.NOWALKS)&&len(sub(c,u.pos))>5){const q=add(u.pos,mul(norm(sub(c,u.pos)),len(sub(c,u.pos))-3));u.cxWalk={from:u.pos.slice(),to:c.slice()};cxGo(u,inObst(st.L,q,.4)?c:q,c,1.2)}else goLook(st,u,un.slice())}}return false}
function cxBang(st,X,D,u){if(st.cfg&&st.cfg.flash===false||typeof global!=='undefined'&&global.NOCXFLASH||D.depth<(typeof global!=='undefined'&&global.BDEP||2.0)||D.leaf===false&&((typeof global!=='undefined'&&global.NOLEAFBANG)||D.depth>4))return false;st.cxBg=st.cxBg||{};const b=st.cxBg[D.id];
  if(!b){const nb={p:F(D,Math.min(2.3,D.depth-.8),0),at:st.t+.9,det:false};st.bangs.push(nb);st.cxBg[D.id]=nb;if(!st.open[D.id]){st.open[D.id]=true;st.ws=walls(st);for(const e of st.en)if(e.room===D.to)alertOne(st,e,D.c,.25)}log(st,u.name+'が'+D.id+'ドアを開けて閃光弾を投げ込む','info');say(st,u,'閃光弾！');return true}
  return !b.det}
function cxRoomDone(st,X,D,who){st.cleared=st.cleared||{};st.cleared[D.to]=true;st.flags.rooms++;st.clearT=st.t;log(st,cxTag(st,X)+st.L.rooms[D.to].name+'の確認が終わった。'+who+'がクリア宣言','good');X.lastSafe=cxSafe(st,D,-1)}
// 次の仕事へ：部屋ならチェーンを組み、前進なら4人でまとまって進み、持ち場なら押さえる
function cxNext(st,X,why){const U=cxAvail(X);if(!U.length){if(!st.cxs||st.cxs.length<2)X.status='COLLAPSED';return}
  while(X.ti<X.tasks.length){const t=X.tasks[X.ti];if(t.type==='room'&&st.cleared&&st.cleared[st.L.doors[t.door].to]){X.ti++;continue}if(t.type==='bound'&&X.bounded&&X.bounded[t.region]){X.ti++;continue}break}
  const t=cxTask(X);if(!t){X.phase='held';X.status='DONE';return}
  if(t.after&&!(st.cleared&&st.cleared[t.after])){X.phase='waitAfter';X.wa=st.t;if(X.model){X.phase='waitAfter';}X.wa=st.t;for(const u of U){u.state='cx';u.path=[];u.cxLook=t.door?st.L.doors[t.door].c:(t.look||u.cxLook)}return}
  if(t.type==='room'){cxLink(st,X,'clear_room_4',why);return}
  if(t.type==='bound'){const P=t.pts[t.pts.length-1],offs=[[0,0],[1.1,0],[0,1.1],[1.1,1.1],[-1.1,0],[0,-1.1]];X.bt=[];U.forEach((u,i)=>{let q=P;for(let k=i;k<offs.length;k++){const c=add(P,offs[k]);if(!inObst(st.L,c,.35)){q=c;break}}u.cxRole='entry_member';cxGo(u,q,t.look,1.9,null,true);X.bt.push(q)});X.phase='bound';X.btT=st.t;log(st,cxTag(st,X)+'4人まとまって開けた場所を前進する','info');return}
  if(t.type==='hold'){U.forEach((u,i)=>{const P=t.posts[i%t.posts.length];let p=i<t.posts.length?P.p:add(P.p,mul(norm(sub(P.p,P.look)),1.0)),lk=P.look;const cu=cxCloseUp(st,p,lk);if(cu){p=i<t.posts.length?cu.p:add(cu.p,mul(norm(sub(cu.p,cu.look)),1.0));lk=cxAxis(st,p)||cu.look}else lk=i>=t.posts.length?(cxAxis(st,p)||cxOut(st,p,lk,X.model)):cxOut(st,p,lk,X.model);u.cxRole=i<2?'corridor_hold':'retreat_guard';p=cxCover(st,p,lk);cxGo(u,p,lk,1.6);u.cxPeri=true});X.phase='hold';X.status='DONE';log(st,cxTag(st,X)+'持ち場を押さえる','info');return}}
// 別の作戦への従事（神宮さんの指示 2026-12-22）：手の空いたチェーンは、動いているチェーンのまだ手をつけていない部屋を後ろから半分引き受ける。手前の部屋が片づくまでは待つ
function cxTake(st,Y,srcs,why){const cl=st.cleared||{},L=st.L,U=cxAvail(Y);if(U.length<2)return false;const p0=U[0].pos,ok=D=>D.from==='hall'||L.rooms[D.from]&&(L.rooms[D.from].open||cl[D.from]);let best=null;
  for(const X of srcs){if(X===Y||X.status!=='ACTIVE'||X.watch)continue;const rest=[];for(let i=X.ti+1;i<X.tasks.length;i++){const t=X.tasks[i];if(t.type==='room'&&!cl[L.doors[t.door].to]&&ok(L.doors[t.door]))rest.push(i)}if(!rest.length)continue;
    const d=Math.min(...rest.map(i=>len(sub(L.doors[X.tasks[i].door].c,p0))));if(d>40)continue;if(!best||d<best.d)best={X,rest,d}}
  if(!best)return false;const k=Math.ceil(best.rest.length/2),idx=best.rest.slice(-k),taken=idx.map(i=>best.X.tasks[i]);best.X.tasks=best.X.tasks.filter((t,i)=>!idx.includes(i));
  const hold=Y.tasks.filter(t=>t.type==='hold').slice(-1).map(h=>Object.assign({},h));Y.tasks=Y.tasks.slice(0,Y.ti).concat(taken.map(t=>Object.assign({},t,{after:null})),hold);
  Y.status='ACTIVE';Y.phase='stack';Y.reserve=false;st.flags.take=(st.flags.take||0)+1;log(st,Y.name+'は'+best.X.name+'の残り'+taken.length+'部屋（'+taken.map(t=>L.rooms[L.doors[t.door].to].name).join('・')+'）を引き受ける','info');cxNext(st,Y,why||'別の作戦に加わる');return true}
// 静止して通路を押さえる組は、増援の出てくる口が射程（約18m）の外なら、届く所まで詰める
function cxCloseUp(st,p,look){if((typeof global!=='undefined'&&global.NOCLOSE)||!st.L.reinf)return null;const fwd=norm(sub(look,p));let best=null;
  for(const R of st.L.reinf){const r=route(st,p,R.pos),d=pathLen(st,p,R.pos);if(d<=20||d>45)continue;const dir=norm(sub(r[0]||R.pos,p));if(dir[0]*fwd[0]+dir[1]*fwd[1]<.2)continue;if(!best||d<best.d)best={R,r,d}}
  if(!best)return null;let q=p.slice(),left=best.d-16;for(const w of best.r){const v=sub(w,q),L=len(v);if(L>=left){q=add(q,mul(v,left/L));left=0;break}left-=L;q=w.slice()}
  if(inObst(st.L,q,.4))return null;return{p:q,look:best.R.pos.slice()}}
// 隊全体の真ん中から外向き（増援への備え）。目の前の目標への対応は内向きのまま
function cxOut(st,p,look,M){if((typeof global!=='undefined'&&global.NOOUT))return look;const A=st.ops.filter(o=>o.alive&&!o.escort);if(A.length<6)return look;const c=M&&M.c?M.c:[A.reduce((a,o)=>a+o.pos[0],0)/A.length,A.reduce((a,o)=>a+o.pos[1],0)/A.length];const out=norm(sub(p,c)),cur=norm(sub(look,p));if(len(sub(p,c))<2)return look;if(out[0]*cur[0]+out[1]*cur[1]>=0)return look;
  const q=add(p,mul(out,6));return los(st.ws,p,q)?q:look}
// 増援が来るなら、その来る道（最初の曲がり角）へ向く。外向きの中でも増援の来る筋を見る
function cxAxis(st,p){if((typeof global!=='undefined'&&global.NOAXIS)||!st.L.reinf)return null;let best=null;for(const R of st.L.reinf){const d=pathLen(st,p,R.pos);if(d>50)continue;const r=route(st,p,R.pos);let q=r.find(w=>len(sub(w,p))>1.5)||R.pos;if(!best||d<best.d)best={d,q}}return best&&best.q.slice()}
// 警戒方向へ撃てて、脇か斜め前にバリケードや戸口の枠がある場所（4m以内）を探す
function cxCover(st,p,look){if((typeof global!=='undefined'&&global.NOCOVER))return p;const L=st.L,dir=norm(sub(look,p));const near=q=>L.obst.some(([x0,y0,x1,y1])=>{const cx=Math.max(x0,Math.min(q[0],x1)),cy=Math.max(y0,Math.min(q[1],y1));return Math.hypot(q[0]-cx,q[1]-cy)<.9});
  let best=null;for(const r of[0,.6,1.2,2,3,4])for(let k=0;k<(r?12:1);k++){const a=k/12*6.283,q=[p[0]+Math.cos(a)*r,p[1]+Math.sin(a)*r];if(inObst(L,q,.45))continue;const lp=add(q,mul(dir,8));if(!los(st.ws,q,lp))continue;if(r&&!los(st.ws,p,q))continue;if(near(q)){best=q;break}}
  return best||cxFree(st,p)}
function norm(v){const L=len(v)||1;return[v[0]/L,v[1]/L]}
// 8人のバディ組で負傷者が出たら、本隊の予備（いなければ根元の通路役）と入れ替える。負傷者は本隊へ下がって手当てを受け、後方に回る
function cxBuddySwap(st,X){const A=X.buddyOf;if(!A||!['ACTIVE','DONE'].includes(A.status))return;
  for(const o of X.units){if(!(o.alive&&o.hp<2&&!o.cxCas&&!o.treated&&!o.bsw))continue;
    const AU=cxAvail(A).filter(u=>u.hp===2&&!u.cxBusy&&!u.cxIn);let r=AU.find(u=>u.cxRole==='reserve');if(!r&&AU.length>=4)r=AU.find(u=>u.cxRole==='corridor_hold');if(!r)r=A.status==='DONE'?AU[0]:null;if(!r)continue;
    if(len(sub(r.pos,o.pos))>45)continue;
    A.units=A.units.filter(u=>u!==r);X.units.push(r);r.cxRole=null;r.cxKeep=0;r.cxPeri=false;
    X.units=X.units.filter(u=>u!==o);A.units.push(o);o.bsw=1;o.cxKeep=0;o.cxCas=1;o.cxRole='wounded';A.medicQ=A.medicQ||[];A.medicQ.push(o);
    const back=cxButt(st,A)||A.contactPt||A.lastSafe||A.start;if(back&&len(sub(back,o.pos))>2)cxGo(o,back,o.pos,.9);
    const tip=cxAvail(X).find(u=>u!==r)||r;cxGo(r,X.lastSafe&&len(sub(X.lastSafe,tip.pos))<20?X.lastSafe:tip.pos,tip.pos,1.6);
    X.relinkNeed=1;st.flags.bswap=(st.flags.bswap||0)+1;log(st,cxTag(st,X)+o.name+'が負傷。'+A.name+'の'+r.name+'と入れ替わり、'+o.name+'は'+A.name+'へ下がって手当てを受ける','info');return}}
function cxStepChain(st,X){for(const u of X.units)if(u.cxIn&&(!u.path.length||!u.alive))u.cxIn=false;const U=cxAvail(X);if(X.status!=='ACTIVE')return;if(!U.length){if(st.cxs.length<2)X.status='COLLAPSED';return}
  if(!X.contactPt&&!(typeof global!=='undefined'&&global.NOFWD)&&(U.some(u=>u.tgt)||X.units.some(u=>u.hp<2))){const tip=cxNode(X,'room_clear');const D0=cxTask(X)&&cxTask(X).door?st.L.doors[cxTask(X).door]:null;X.contactPt=D0?cxSafe(st,D0,1,1.3):(tip?tip.unit.pos.slice():U[0].pos.slice());X.lastSafe=X.contactPt.slice();log(st,cxTag(st,X)+'接敵。ここを中間の支え（補給・バックアップ）にする','info')}
  if(X.buddyOf&&!(typeof global!=='undefined'&&global.NOBSWAP))cxBuddySwap(st,X);
  for(const o of X.units){if(o.alive&&o.hp<2&&!o.cxCas&&!o.cxKeep&&!(typeof global!=='undefined'&&global.NOKEEPW)&&(X.units.filter(u=>u.alive).length<=2&&X.units.some(u=>u!==o&&u.alive&&u.hp===2)||st.cxs.length<2&&!X.units.some(u=>u!==o&&u.alive&&!u.cxCas))){o.cxKeep=1;X.relinkNeed=1;const h=X.units.find(u=>u!==o&&u.alive&&u.hp===2);log(st,cxTag(st,X)+o.name+(h?'は負傷したので先端に回り、'+h.name+'が突入する':'は負傷したが、1人で続ける'),'info');continue}if(o.cxKeep&&o.alive)continue;
  if((!o.alive||o.hp<2)&&!o.cxCas){o.cxCas=1;o.cxRole='wounded';if(o.alive||cxRev(st,o)){X.medicQ.push(o);if(o.alive&&!(typeof global!=='undefined'&&global.NOWDRAW)){const back=cxButt(st,X)||X.contactPt||X.lastSafe||X.start;if(back&&len(sub(back,o.pos))>2)cxGo(o,back,o.pos,.9)}}log(st,cxTag(st,X)+o.name+(o.alive?'が負傷。チェーンから外れる':'が倒れた。チェーンから外れる'),'bad');X.relinkNeed=1}}
  X.medicQ=X.medicQ.filter(o=>(o.alive||cxRev(st,o))&&!(o.alive&&o.treated));if(X.medicFor&&!X.medicFor.alive&&!cxRev(st,X.medicFor)){X.medicFor=null;if(X.phase==='medic'){cxNext(st,X,'手当ての相手が倒れた');return}}
  const tk=cxTask(X);const D=tk&&tk.door?st.L.doors[tk.door]:null;const pri=st.L.chain&&st.L.chain.medic||'after_room';
  if(X.medicQ.length&&!['medic','task5','clear','open'].includes(X.phase)&&(pri==='immediate'||['stack','waitAfter','bound','hold'].includes(X.phase))&&U.length>=2&&!(X.phase==='hold'&&U.length<3)){const c=X.medicQ[0];X.medicFor=c;X.resume=X.phase==='hold';cxLink(st,X,U.length>=3?'medic_3':'medic_2','負傷者'+c.name+'の手当て');return}
  if(X.phase==='waitAfter'){let other=false;if(tk.after&&X.model&&!(typeof global!=='undefined'&&global.NOOWNT)){const own=st.cxs.find(Y=>Y!==X&&Y.tasks.some(t=>t.type==='room'&&st.L.doors[t.door].to===tk.after||t.type==='bound'&&t.region===tk.after));const D=tk.door?st.L.doors[tk.door]:null;other=own&&own.model!==X.model&&(!D||(st.cleared||{})[D.from]||!st.L.rooms[D.from]||D.from===tk.after)}
    if(other){log(st,cxTag(st,X)+'隣の作戦（'+tk.after+'）を待たずに進む','info');st.flags.noWait=(st.flags.noWait||0)+1}
    const gone=tk.after&&!(typeof global!=='undefined'&&global.OLDJOIN)&&!st.cxs.some(Y=>Y!==X&&Y.status==='ACTIVE'&&Y.tasks.slice(Y.ti).some(t=>t.type==='room'&&st.L.doors[t.door].to===tk.after||t.type==='bound'&&t.region===tk.after));
    if(!tk.after||other||gone||st.cleared&&st.cleared[tk.after]||st.t-X.wa>90){tk.after=null;cxNext(st,X)}return}
  if(X.phase==='bound'&&!(typeof global!=='undefined'&&global.NOBOUND)){const k=Math.floor((st.t-X.btT)/2.2)%2;U.forEach((u,i)=>{u.cxPause=(i%2===k&&U.length>1&&len(sub(u.pos,u.cxDest))>1.5)?st.t+.05:0})}
  if(X.phase==='bound'){const ok=U.every((u,i)=>!u.path.length||len(sub(u.pos,u.cxDest))<1.5);if(!ok&&st.t-X.btT<45)return;X.bounded=X.bounded||{};X.bounded[tk.region]=1;st.cleared=st.cleared||{};st.cleared[tk.region]=true;X.lastSafe=tk.pts[tk.pts.length-1];X.ti++;cxNext(st,X);return}
  if(X.phase==='hold'||X.phase==='held')return;
  if(X.relinkNeed&&X.phase==='stack'){X.relinkNeed=0;cxNext(st,X,'人が減ったので組み直す');return}
  if(X.rejoinNeed&&X.phase==='stack'&&!(typeof global!=='undefined'&&global.OLDSPLIT)){X.rejoinNeed=0;cxNext(st,X,'分かれていた隊員がまた会ったので、近い者同士でリンクを組み直す');return}
  if(X.phase==='medic'){const mn=cxNode(X,'medic'),m=mn&&mn.unit,c=X.medicFor;if(c&&(c.alive&&c.treated||st.t-(X.mStart||st.t)>20&&!(typeof global!=='undefined'&&global.NOMTO))){X.medicQ=X.medicQ.filter(o=>o!==c);X.medicFor=null;X.mt=null;cxNext(st,X,c.treated?'手当てが済んでいた':'手当てに届かないので先へ進む（近くの隊員に任せる）');return}if(!m||!c){X.medicQ.shift();X.medicFor=null;cxNext(st,X,'手当てを打ち切る');return}
    if(len(sub(m.pos,c.pos))<1.2){m.path=[];m.cxLook=c.pos;X.mt=X.mt||st.t;if(st.t-X.mt>(c.alive?6:CAS_T.down)){if(!c.alive)revive(st,c);c.treated=true;X.medicQ.shift();X.medicFor=null;X.mt=null;cxRearSwap(st,X,c);log(st,cxTag(st,X)+m.name+'が'+c.name+'の手当てを終えた（その場で待機）','good');cxNext(st,X,'手当てが済んだので次の作業へ')}}
    else if(!m.path.length)cxGo(m,c.pos,c.pos,1.8);return}
  if(X.phase==='stack'){const cl=cxNode(X,'room_clear');if(!cl){cxNext(st,X);return}
    {const ch=cxNode(X,'corridor_hold');if(!ch||cxArrived(ch.unit)||len(sub(ch.unit.pos,ch.unit.cxDest))<3||st.t-X.pt>7)for(const n of X.chain.nodes)if(n.unit&&n.unit.cxPause>st.t+50)n.unit.cxPause=0}
    const front=X.chain.nodes.filter(n=>n.unit&&n.unit.alive&&!n.unit.cxIn).length>=2;const ok=X.chain.nodes.every(n=>!n.unit||!n.unit.alive||cxArrived(n.unit)||n.unit.cxIn&&front&&!(typeof global!=='undefined'&&global.NOWAITIN)||(n.role==='retreat_guard'||n.role==='corridor_hold')&&st.t-X.pt>3&&len(sub(n.unit.pos,n.unit.cxDest))>12&&!(typeof global!=='undefined'&&global.NOLATE));if(!ok&&st.t-X.pt<25)return;
    if(st.goT==null){X.ready=true;return}
    X.phase='open';X.ot=st.t;cl.unit.cxLook=D.c;return}
  if(X.phase==='open'){const cl=cxNode(X,'room_clear');if(!cl){X.phase='stack';X.relinkNeed=1;return}if(st.t-X.ot<.5)return;const u=cl.unit;if(cxBang(st,X,D,u))return;cxOpen(st,D);const dw=cxNode(X,'doorway_watch'),NEARC=!(typeof global!=='undefined'&&global.OLDENTFAR),near=o=>len(sub(o.pos,F(D,-.6,0)))<2.6&&los(st.L.wg,o.pos,F(D,-.25,0))/* 突入は戸口の前に並んでからにする（点検で見つけた：並ぶのを待ちきれずに開けたとき、戸口から5〜26m離れた隊員が壁を抜けてまっすぐ戸口へ向かっていた） */;
    if(NEARC&&!near(u)){X.entBack=X.entBack||{};if((X.entBack[D.id]||0)<2){X.entBack[D.id]=(X.entBack[D.id]||0)+1;cxGo(u,F(D,-.9,-.5),D.c,1.9);X.phase='stack';X.pt=st.t;st.flags.entBack=(st.flags.entBack||0)+1;log(st,cxTag(st,X)+u.name+'は'+D.id+'ドアから離れているので、先に戸口の前まで来てから入る','info');return}}
    const two=dw&&!(typeof global!=='undefined'&&global.CXSOLO)&&!(NEARC&&!near(dw.unit));
    if(!two){const w=cxNearW(st,D.c,15,[u]);if(w){cxGo(w,F(D,-.55,.6),F(D,3,-.6),1.2);w.cxFill=D.id;st.flags.wFill=(st.flags.wFill||0)+1;log(st,cxTag(st,X)+w.name+'（負傷）がいちばん近いので、'+D.id+'ドアの戸口に付いて死角を見る','info');say(st,w,['戸口は見てる','死角はこっちで見る'])}else if(!(typeof global!=='undefined'&&global.OLDWFILL)){u.cxSolo=st.t+25;st.flags.solo2=(st.flags.solo2||0)+1;log(st,cxTag(st,X)+u.name+'は近くに負傷者もいないので、1人で二役を持ち、死角をこまめに見ながら入る','info')}}if(!(typeof global!=='undefined'&&global.OLDENT)&&!(D.leaf===false&&!(typeof global!=='undefined'&&global.LEAFENT))){const sh=cxShape(st,D);st.cxEntDoor=st.cxEntDoor||{};st.cxEntDoor[D.to]=D;const go=(o,side)=>{o.side=side;o.cxEntD=D;o.cxEntry=two?'cross':'hook';o.sp=2.7+(o.S.spD||0)+sh.spd;o.cornerDone=0;startEntry(st,o)};go(u,-1);if(two){const v=dw.unit;v.cxDelay=st.t+Math.max(.1,.25+(v.S.dlyD||0)+sh.dly);v.cxEnt='pair'}}else{cxGo(u,F(D,1.1,two?-1.0:0),F(D,2.6,two?-1.8:-.8),1.9);if(two){const v=dw.unit;v.cxDelay=st.t+.25;v.cxEnt=[F(D,1.1,1.0),F(D,2.6,1.8)]}}
    log(st,cxTag(st,X)+u.name+(two?'と'+dw.unit.name+'が'+D.id+'ドアからほぼ同時に'+st.L.rooms[D.to].name+'へ入る':'が'+D.id+'ドアを開けて1人で'+st.L.rooms[D.to].name+'へ入る（'+(dw?dw.unit.name+'は戸口から離れている':'戸口の役がいない')+'）'),'info');X.phase='clear';X.ct=st.t;return}
  if(X.phase==='clear'){const cl=cxNode(X,'room_clear');if(!cl){X.phase='stack';X.relinkNeed=1;return}if(cl.unit.cxCas&&!(typeof global!=='undefined'&&global.OLDNODE)){const dn=cxNode(X,'doorway_watch');if(dn&&!dn.unit.cxCas&&!dn.unit.cxEnt){const w=cl.unit;cl.unit=dn.unit;dn.unit=w;cl.unit.cxRole='room_clear';log(st,cxTag(st,X)+cl.unit.name+'が負傷した'+w.name+'に代わって部屋の確認を引き継ぐ','info')}}const u=cl.unit;
    const dw=cxNode(X,'doorway_watch'),two=dw&&dw.unit.cxEnt;if(two&&st.t>=dw.unit.cxDelay){const v=dw.unit;if(v.cxEnt==='pair'){v.side=1;v.cxEntD=D;v.cxEntry='cross';v.sp=2.7+(v.S.spD||0)+cxShape(st,D).spd;v.cornerDone=0;startEntry(st,v)}else cxGo(v,v.cxEnt[0],v.cxEnt[1],1.9);v.cxEnt=null}
    if(['entry','pod'].includes(u.state)||dw&&['entry','pod'].includes(dw.unit.state))return;
    const v2=dw&&!dw.unit.cxEnt&&dw.unit.cxDelay?dw.unit:null;
    if(v2&&u.cxWalk&&!(typeof global!=='undefined'&&global.NOFOLLOW)){const W=u.cxWalk;u.cxWalk=null;if(len(sub(W.from,v2.pos))>2)cxGo(v2,W.from,W.to,1.3);else{v2.state='cx';v2.path=[];v2.cxLook=W.to}}if(u.path.length&&u.state==='cx'||v2&&v2.path.length&&v2.state==='cx')return;
    if(v2&&st.t>=(v2.cvT||0)){v2.cvT=st.t+.4;const un=cxUnseen(st,D.to).filter(p=>!u.lookAt||len(sub(p,u.lookAt))>2.5);if(un.length){const c=un.reduce((b,p)=>!b||len(sub(p,v2.pos))<len(sub(b,v2.pos))?p:b,null);v2.state='cx';v2.path=[];v2.cxLook=c}}
    const done=cxSearch(st,[u],D.to,X.ct);if(!done||st.t-X.ct<1.2)return;cl.state='COMPLETED';cxRoomDone(st,X,D,u.name);say(st,u,['クリア！','部屋クリア']);X.ti++;
    const nt=cxTask(X);if(nt&&nt.type==='room'&&!(nt.after&&!(st.cleared||{})[nt.after])&&st.L.doors[nt.door].from===D.to&&!st.cleared[st.L.doors[nt.door].to]){cxLeap(st,X,u);return}cxNext(st,X);return}
  if(X.phase==='task5'){const T5=X.task5,N=st.L.doors[tk.door];const G=T5.units.filter(u=>u.alive&&!u.cxCas);if(!G.length){X.phase='stack';cxNext(st,X);return}
    if(T5.step==='stack'){const G2=G.filter(u=>!u.cxIn);const ok=(G2.length>=2&&!(typeof global!=='undefined'&&global.NOWAITIN)?G2:G).every(cxArrived);if(!ok&&st.t-T5.t<20)return;T5.step='open';T5.t=st.t;return}
    if(T5.step==='open'){if(st.t-T5.t<.5)return;if(cxBang(st,X,N,G[0]))return;cxOpen(st,N);const pts=[[1.0,-1.2],[1.0,1.2],[1.9,0]];G.forEach((u,i)=>{const q=pts[i%3];if(i<2)cxGo(u,F(N,q[0],q[1]),F(N,q[0]+2,q[1]*1.6),1.9);else{u.cxDelay=st.t+.4;u.cxEnt=[F(N,q[0],q[1]),F(N,q[0]+2.5,0)]}});log(st,cxTag(st,X)+G.map(u=>u.name).join('・')+'が'+N.id+'ドアから'+st.L.rooms[N.to].name+'へ入る（新たなタスク5、2人がほぼ同時、3人目が続く）','info');T5.step='in';T5.t=st.t;return}
    if(T5.step==='in'){for(const u of G)if(u.cxEnt&&st.t>=u.cxDelay){cxGo(u,u.cxEnt[0],u.cxEnt[1],1.9);u.cxEnt=null}if(G.some(u=>u.cxEnt||u.state==='cx'&&u.path.length)&&st.t-T5.t<6)return;const done=cxSearch(st,G,N.to,typeof global!=='undefined'&&global.OLDSEARCH?null:T5.t);if(!done||st.t-T5.t<1.2)return;
      cxRoomDone(st,X,N,'一斉に入った組');X.ti++;st.flags.relink=(st.flags.relink||0)+1;cxNext(st,X,'タスク5が終わったので組み直す');return}}}
function cxLeap(st,X,tip){const N=st.L.doors[cxTask(X).door];if(tip.cxCas&&!(typeof global!=='undefined'&&global.OLDNODE)){const h=X.chain.nodes.map(n=>n.unit).filter(u=>u&&u!==tip&&u.alive&&!u.cxCas);if(!h.length){cxNext(st,X,'奥を見張れる元気な隊員がいない');return}tip=h.reduce((b,u)=>!b||len(sub(u.pos,N.c))<len(sub(b.pos,N.c))?u:b,null)}cxSetMode(st,'RE_LINK_ADVANCE',cxTag(st,X)+'奥に'+N.id+'がある');
  tip.cxRole='forward_threat_watch';tip.cxOrder=0;cxGo(tip,cxSafe(st,N,1,1.2),N.c,1.3);
  const up=X.chain.nodes.filter(n=>n.unit&&n.unit!==tip&&n.unit.alive&&!n.unit.cxCas).map(n=>{n.state='DETACHED_FOR_TASK5';return n.unit});X.chain.status='DISBANDED_FORWARD';const tn=X.chain.nodes.find(n=>n.unit===tip);if(tn)tn.state='PINNED_WATCH';
  /* 槍：増援の入口がある所では、退路役は根元に残し、2人で次の部屋へ入る（退路を空けない） */let keep=null;if(SPEAR()&&!(typeof global!=='undefined'&&global.OLDLEAPRG)&&(st.exDoors||[]).length&&up.length>=3){const rn=X.chain.nodes.find(n=>n.role==='retreat_guard'&&n.unit&&up.includes(n.unit));if(rn){keep=rn.unit;up.splice(up.indexOf(keep),1);rn.state='HOLDING';keep.cxRole='retreat_guard'}}
  st.flags.leap=(st.flags.leap||0)+1;if(!up.length){cxNext(st,X,'上流がいないので先端だけで続ける');return}
  X.task5={units:up,step:'stack',t:st.t,anchor:tip};const sp=[cxSafe(st,N,-1),cxSafe(st,N,1),cxSafe(st,N,-1,.8)];up.forEach((u,i)=>{u.cxRole='entry_member';u.cxDelay=0;u.cxEnt=null;cxGo(u,sp[i%3],N.c,1.6,N.c)});
  log(st,cxTag(st,X)+tip.name+'が'+N.id+'を見張る役として残り、'+up.map(u=>u.name).join('・')+'が'+(keep?'次の部屋へ向かう（'+keep.name+'は退路に残る）':'根元を空けて次の部屋へ向かう（退路は空く）'),'info');say(st,tip,['奥は見てる、行け','ここは押さえる']);X.phase='task5'}
// 1人以下になったチェーンは近くのチェーンへ合流し、残りの仕事を渡す
function cxCollapse(st){for(const X of st.cxs){if(X.status!=='ACTIVE'&&X.status!=='DONE')continue;const U=cxAvail(X);if(U.length>1||st.cxs.length<2)continue;if(X.status==='DONE'&&U.length)continue;
    const others=st.cxs.filter(Y=>Y!==X&&Y.status==='ACTIVE'&&cxAvail(Y).length>=1);const rest=X.status==='ACTIVE'?X.tasks.slice(X.ti).filter(t=>t.type==='room'):[];
    const c=U.length?U[0].pos:(X.units[0]||{pos:[0,0]}).pos;
    // 部屋が残っていれば、担当を終えて持ち場にいるチェーン（部屋を片づけた組）に回して動かし直す
    const idle=rest.length&&!(typeof global!=='undefined'&&global.NOIDLE)?st.cxs.filter(Y=>Y!==X&&Y.status==='DONE'&&cxAvail(Y).length>=3&&Y.tasks.some(t=>t.type==='room')):[];
    if(idle.length){const Y=idle.reduce((b,Y)=>!b||len(sub(cxAvail(Y)[0].pos,c))<len(sub(cxAvail(b)[0].pos,c))?Y:b,null);const hold=Y.tasks.filter(t=>t.type==='hold').slice(-1);Y.tasks=Y.tasks.slice(0,Y.ti).concat(rest,hold.map(h=>Object.assign({},h)));Y.status='ACTIVE';Y.phase='stack';
      for(const u of U){X.units=X.units.filter(o=>o!==u);Y.units.push(u);cxGo(u,Y.lastSafe||c,c,1.6)}X.status='COLLAPSED';st.flags.collapse=(st.flags.collapse||0)+1;st.flags.reassign=(st.flags.reassign||0)+1;log(st,X.name+'が'+(U.length?'1人になった':'全員動けない')+'ので崩し、残りの部屋'+rest.length+'つを持ち場にいた'+Y.name+'が引き継ぐ','bad');cxNext(st,Y,'残りの部屋を引き継いだ');continue}
    if(!others.length){if(!U.length)X.status='COLLAPSED';continue}const Y=others.reduce((b,Y)=>!b||len(sub(cxAvail(Y)[0].pos,c))<len(sub(cxAvail(b)[0].pos,c))?Y:b,null);
    for(const u of U){X.units=X.units.filter(o=>o!==u);Y.units.push(u);u.cxRole='retreat_guard';cxGo(u,Y.lastSafe,cxAvail(Y)[0].pos,1.6)}
    const hi=Y.tasks.findIndex((t,i)=>i>=Y.ti&&t.type==='hold');if(rest.length){if(hi>=0)Y.tasks.splice(hi,0,...rest);else Y.tasks.push(...rest)}
    X.status='COLLAPSED';st.flags.collapse=(st.flags.collapse||0)+1;log(st,X.name+'が'+(U.length?'1人になった':'全員動けない')+'ので崩し、'+(U.length?U.map(u=>u.name).join('・')+'と':'')+'残りの部屋'+rest.length+'つを'+Y.name+'へ回す','bad');if(Y.phase==='stack'||Y.phase==='waitAfter')Y.relinkNeed=1}}
// 手の空いたチェーンが、まだ部屋の残るチェーンから、入口側が片づいた最後の部屋を引き受ける
function cxFill(st){if((typeof global!=='undefined'&&global.NOFILL))return;if(st.t<(st.cxFillT||0))return;st.cxFillT=st.t+1;
  for(const X of st.cxs){if(X.status!=='ACTIVE'||st.t<(X.fillT||0))continue;const U=cxAvail(X);if(!U.length)continue;
    const need=['stack','waitAfter','bound'].includes(X.phase)&&(U.length<=2||X.medicQ.length&&U.length<=3)||X.phase==='task5'&&X.task5&&X.task5.units.filter(u=>u.alive&&!u.cxCas).length<3&&X.task5.step==='stack';if(!need)continue;
    const c=X.contactPt||U[0].pos,M=X.model,cand=[];const add1=(Y,pri,hop,keep)=>{const V=cxAvail(Y);if(V.length<keep)return;for(const v of V){if(v.cxRear||v.cxBusy)continue;const d=pathLen(st,v.pos,c);if(d<(hop?50:28))cand.push({Y,v,d,pri,hop})}};
    for(const Y of st.cxs){if(Y===X)continue;const same=!M||Y.model===M;const nb=M&&M.nb&&M.nb[0]===Y.model;if(!same&&!nb)continue;const hop=same?0:1;
      if(Y.status==='DONE')add1(Y,0,hop,3);else if(Y.status==='ACTIVE'&&hop&&!(typeof global!=='undefined'&&global.NOPARL))add1(Y,1,hop,5)}
    if(!cand.length)continue;cand.sort((a,b)=>a.hop-b.hop||a.pri-b.pri||a.d-b.d);const{Y,v,d,hop,pri}=cand[0];
    Y.units=Y.units.filter(o=>o!==v);X.units.push(v);v.cxIn=true;v.cxPeri=false;v.cxRole=X.phase==='task5'?'entry_member':'retreat_guard';X.fillT=st.t+8;st.flags.cxFill=(st.flags.cxFill||0)+1;if(hop)st.flags.cxLend=(st.flags.cxLend||0)+1;
    if(X.phase==='task5'){X.task5.units.push(v);cxGo(v,X.task5.anchor.pos,st.L.doors[cxTask(X).door].c,1.8)}else cxGo(v,c,c,1.8);
    if(Y.status==='ACTIVE'&&(Y.phase==='stack'||Y.phase==='waitAfter'))Y.relinkNeed=1;
    log(st,cxTag(st,X)+(hop?'隣の'+Y.model.id+'の':'')+Y.name+(pri?'（並列チェーン）':'（予備）')+'から'+v.name+'が来る（'+Math.round(d)+'m）','info')}}
// 作戦目標を終えたモデルは、周辺警戒を2人残して、近くの作業中のモデルへ予備として加わる
function cxModelDone(st){if((typeof global!=='undefined'&&global.NOJOIN)||!st.cxModels)return;for(const M of st.cxModels){if(M.done)continue;const rc=M.chains.filter(X=>!X.reserve&&!X.watch);if(!rc.length||rc.some(X=>X.status==='ACTIVE'))continue;
    const T=(M.nb||[]).find(N=>!N.done&&N.chains.some(X=>X.status==='ACTIVE'));if(!T)continue;M.done=true;
    const pool=[];for(const X of M.chains)if(X.status==='DONE'&&!X.watch)for(const u of (typeof global!=='undefined'&&global.OLDJOIN)?cxAvail(X):X.units.filter(o=>o.alive&&!o.carried))pool.push({u,X});if(!pool.length)continue;const hurt=o=>(typeof global!=='undefined'&&global.OLDJOIN)?0:(o.cxCas||o.hp<2?1:0);
    const out=p=>{const a=cxAxis(st,p);return a?0:1};pool.sort((a,b)=>hurt(b.u)-hurt(a.u)||(b.u.cxRear?1:0)-(a.u.cxRear?1:0)||out(a.u.pos)-out(b.u.pos)||len(sub(b.u.pos,M.c))-len(sub(a.u.pos,M.c)));
    const keep=pool.slice(0,Math.min(2,pool.length)).map(z=>z.u);const W={name:M.id+'周辺警戒',units:keep,tasks:[],ti:0,status:'DONE',phase:'held',watch:true,model:M,medicQ:[],lastSafe:M.c.slice(),start:M.c.slice()};
    for(const u of keep){for(const X of M.chains)X.units=X.units.filter(o=>o!==u);u.cxCas=false;u.cxRole='watch';u.cxWatch=true;u.cxPeri=true;const lk=u.cxLook||M.c;const q=cxCover(st,u.pos,lk);if(len(sub(q,u.pos))>.3)cxGo(u,q,lk,1.4);u.cxPost=q.slice()}st.cxs.push(W);M.chains.push(W);
    const act=T.chains.filter(X=>X.status==='ACTIVE');const dest=(act[0]&&(act[0].contactPt||act[0].lastSafe))||T.c;let n=0;
    for(const X of M.chains){if(X.watch||X.status!=='DONE'||!cxAvail(X).length)continue;X.model=T;T.chains.push(X);X.reserve=false;X.lastSafe=dest.slice();X.start=dest.slice();X.phase='held';cxAvail(X).forEach((u,i)=>{n++;const q=add(dest,[((i%2)?1:-1)*1.2,(i>>1)*1.2-.6]);const lk=cxOut(st,q,T.c,T);const q2=cxCover(st,inObst(st.L,q,.4)?dest:q,lk);cxGo(u,q2,lk,1.8);u.cxPeri=true})}
    M.chains=M.chains.filter(X=>X.watch||X.model===M);st.flags.join=(st.flags.join||0)+1;if(!(typeof global!=='undefined'&&global.OLDJOIN))for(const X of T.chains)if(X.status==='DONE'&&!X.watch&&cxAvail(X).length>=2)cxTake(st,X,T.chains.concat(st.cxs),'合流してすぐ部屋を受け持つ');log(st,M.id+'の作戦目標が片づいた。'+keep.map(u=>u.name).join('・')+'が周辺警戒に残り、'+n+'人が'+T.id+'へ加わる','good')}}
// 周辺警戒は持ち場を死守しない：敵を見たら応援を呼び、少し下がって知らせ続ける。近くの予備から2人が来る
function cxWatchHelp(st){if((typeof global!=='undefined'&&global.NOHELP))return;for(const W of st.cxs){if(!W.watch)continue;for(const u of cxAvail(W)){const thr=u.tgt&&u.tgt.alive?u.tgt.pos:null;if(!thr||st.t<(u.helpT||0))continue;u.helpT=st.t+12;st.flags.help=(st.flags.help||0)+1;
      const R=[];for(const X of st.cxs){if(X.watch||X.status!=='DONE')continue;for(const v of cxAvail(X)){if(v.path.length||v.cxBusy)continue;const d=pathLen(st,v.pos,u.pos);if(d<50)R.push({v,d})}}R.sort((a,b)=>a.d-b.d);const go=R.slice(0,2);
      const back=go.length?go[0].v.pos:W.model.c;const r=route(st,u.pos,back);let q=u.pos.slice(),left=5;for(const w of r){const v=sub(w,q),L=len(v);if(L>=left){q=add(q,mul(v,left/L));left=0;break}left-=L;q=w.slice()}cxGo(u,q,thr,1.4);
      go.forEach((z,i)=>{const p=add(q,mul(norm(sub(back,q)),1.2+i));cxGo(z.v,inObst(st.L,p,.4)?q:p,thr,1.9);z.v.cxPeri=true});say(st,u,['敵だ、応援頼む！','こっちに敵、手を貸してくれ']);log(st,W.name+'：'+u.name+'が敵を見て応援を呼ぶ（'+go.length+'人が向かう）','info')}}}
// 処置を受けた隊員は後方支援（周辺警戒・持ち場）へ。そこにいた元気な隊員がかわりに前へ出る
/* 戦闘不能者は、倒れてから2分以内に処置を受ければ負傷者として戻る（神宮さんの指示 2026-12-22）。1回だけ */
function cxRev(st,o){if(o.alive||o.revived||(typeof global!=='undefined'&&global.OLDREVIVE))return false;if(o.downT==null)o.downT=st.t;return st.t-o.downT<120}
function revive(st,c,how){c.alive=true;c.hp=1;c.revived=true;c.treated=true;c.tgt=null;c.path=[];c.speed=0;st.flags.revived=(st.flags.revived||0)+1;
  if(st.cxOn){c.state='cx';c.cxCas=1;c.cxRole='wounded';c.cxLook=c.cxLook||add(c.pos,[Math.cos(c.face),Math.sin(c.face)])}else{c.state='hold';c.holdLook=how||add(c.pos,[Math.cos(c.face),Math.sin(c.face)])}
  log(st,c.name+'は処置で持ち直した（負傷者として戻る）','good')}
function cxRearSwap(st,X,c){if((typeof global!=='undefined'&&global.NOREAR)||!c.alive||st.cxs.length<2)return;let best=null;
  for(const Y of st.cxs){if(Y===X||Y.status!=='DONE')continue;for(const v of cxAvail(Y)){if(v.cxRear||v.path.length||v.hp<2)continue;const d=pathLen(st,v.pos,c.pos);if(d<45&&(!best||d<best.d))best={Y,v,d}}}
  if(!best)return;const{Y,v}=best;const post=v.pos.slice(),look=v.cxLook||add(post,[1,0]);Y.units=Y.units.filter(o=>o!==v);Y.units.push(c);X.units=X.units.filter(o=>o!==c);X.units.push(v);/* 入れ替えた2人の持ち場も入れ替える（点検で見つけた：元のチェーンの持ち場が下がった隊員のままだった） */if(!(typeof global!=='undefined'&&global.OLDREARNODE)){{const NX=X.chain&&X.chain.nodes,NY=Y.chain&&Y.chain.nodes;if(NX)for(const n of NX)if(n.unit===c)n.unit=null;if(NY)for(const n of NY)if(n.unit===v)n.unit=c}}
  c.cxCas=0;c.cxRear=true;c.cxRole=v.cxWatch?'watch':(v.cxRole==='wounded'?'retreat_guard':v.cxRole||'retreat_guard');if(v.cxWatch){c.cxWatch=true;v.cxWatch=false}cxGo(c,post,look,.9);c.cxPeri=true;v.cxPeri=false;
  v.cxRole='retreat_guard';v.cxIn=true;const dest=X.contactPt||X.lastSafe||c.pos;cxGo(v,dest,dest,1.9);X.fillT=st.t+4;st.flags.rear=(st.flags.rear||0)+1;
  log(st,cxTag(st,X)+c.name+'は処置を受けたので'+Y.name+'の持ち場（後方支援）へ下がり、'+v.name+'が前へ出る','good')}
// 持ち場・崩れたチェーンの負傷者は、近くで止まっている元気な隊員が手当てに行く（作業中チェーンの衛生兵を待たない）
function cxCare(st){if((typeof global!=='undefined'&&global.NOCARE)||st.cxs.length<2)return;st.cxCare=st.cxCare||[];
  for(const k of st.cxCare.slice()){const{m,c}=k;if(!m.alive||m.hp<2||!c.alive&&!cxRev(st,c)||c.alive&&c.treated){m.cxBusy=false;st.cxCare.splice(st.cxCare.indexOf(k),1);if(m.alive&&k.post){cxGo(m,k.post,k.look,1.6);m.cxPeri=true}continue}
    if(len(sub(m.pos,c.pos))<1.2){m.path=[];m.cxLook=c.pos;k.t1=k.t1||st.t;if(st.t-k.t1>(c.alive?6:CAS_T.down)){if(!c.alive)revive(st,c);c.treated=true;st.flags.care=(st.flags.care||0)+1;log(st,m.name+'が'+c.name+'の手当てを終えた','good');const X=st.cxs.find(x=>x.units.includes(c));if(X)X.medicQ=X.medicQ.filter(o=>o!==c);if(X&&X.status==='ACTIVE')cxRearSwap(st,X,c)}}
    else if(!m.path.length)cxGo(m,c.pos,c.pos,1.9)}
  if(st.t<(st.cxCareT||0))return;st.cxCareT=st.t+1;
  for(const X of st.cxs){for(const c of X.units){if(!c.alive&&!cxRev(st,c)||c.alive&&c.hp>=2||c.alive&&c.treated||X.medicFor===c||st.cxCare.some(k=>k.c===c))continue;c.cxWoundT=c.cxWoundT||st.t;
      const own=X.status==='ACTIVE'&&cxAvail(X).length>=2&&st.t-c.cxWoundT<8;if(own)continue;let best=null;
      for(const Y of st.cxs){if(Y.status==='ACTIVE'&&Y!==X)continue;for(const v of cxAvail(Y)){if(v.cxBusy||v.cxWatch&&cxAvail(Y).length<2||v.hp<2||v.path.length&&Y.status==='DONE')continue;const d=pathLen(st,v.pos,c.pos);if(d<45&&(!best||d<best.d))best={v,d}}}
      if(!best)continue;const v=best.v;v.cxBusy=true;v.cxPeri=false;st.cxCare.push({m:v,c,post:v.pos.slice(),look:v.cxLook||c.pos});cxGo(v,c.pos,c.pos,1.9);log(st,v.name+'が'+c.name+'の手当てに向かう（'+Math.round(best.d)+'m）','info')}}}
function cxSteal(st){if(typeof global!=='undefined'&&global.NOIDLE)return;if(st.t<(st.cxStealT||0))return;st.cxStealT=st.t+1;const cl=st.cleared||{};
  for(const Y of st.cxs){if(Y.status!=='DONE'||Y.watch||cxAvail(Y).length<(Y.buddyOf||!(typeof global!=='undefined'&&global.OLDJOIN)?2:3)||!Y.tasks.some(t=>t.type==='room'))continue;if(!(typeof global!=='undefined'&&global.OLDJOIN)){if(cxTake(st,Y,st.cxs,'手が空いたので引き受けた'))continue;else continue}let best=null;
    for(const X of st.cxs){if(X===Y||X.status!=='ACTIVE')continue;for(let i=X.ti+1;i<X.tasks.length;i++){const t=X.tasks[i];if(t.type!=='room'||t.after&&!cl[t.after])continue;const D=st.L.doors[t.door];if(cl[D.to]||!cl[D.from])continue;const d=pathLen(st,cxAvail(Y)[0].pos,D.c);if(!best||d<best.d)best={X,i,t,d}}}
    if(!best)continue;best.X.tasks.splice(best.i,1);const hold=Y.tasks.filter(t=>t.type==='hold').slice(-1);Y.tasks=Y.tasks.slice(0,Y.ti).concat([best.t],hold.map(h=>Object.assign({},h)));Y.status='ACTIVE';Y.phase='stack';st.flags.reassign=(st.flags.reassign||0)+1;
    log(st,Y.name+'は持ち場から出て、'+best.X.name+'の残りの'+st.L.rooms[st.L.doors[best.t.door].to].name+'を引き受ける','info');cxNext(st,Y,'手が空いたので引き受けた')}}
function cxStep(st){for(const o of st.ops)o._st=st;if(st.L.drill)return drillStep(st);cxLostStep(st);cxRgPeek(st);stopStep(st);cxCoverInop(st);if(st.cxPhase==='home')return cxHome(st);if(st.cxPhase==='retreat'||cxRetreatChk(st))return cxRetreat(st);cxModelDone(st);cxSteal(st);cxFill(st);cxWatchHelp(st);cxCare(st);cxLinkCut(st);cxSplit(st);
  for(const X of st.cxs){const tk=cxTask(X);const D=tk&&tk.door?st.L.doors[tk.door]:null;for(const o of X.units)if(D)o.team.door=D;cxStepChain(st,X)}cxCollapse(st);
  const act=st.cxs.filter(X=>X.status==='ACTIVE');if(st.cxs.length>1){if(act.some(X=>X.drift))cxSetMode(st,'ROOT_DRIFT');else if(act.length>=2)cxSetMode(st,'PARALLEL_MULTI');else if(act.length===1)cxSetMode(st,'SERIAL_SINGLE','動けるチェーンが1本')}
  else{const X=st.cxs[0];if(X&&X.drift)cxSetMode(st,'ROOT_DRIFT');else if(X&&X.phase!=='task5')cxSetMode(st,'SERIAL_SINGLE')}
  if(!act.length&&st.reinfAll&&!(typeof global!=='undefined'&&global.OLDRATIO)){let any=false;st.rdone=st.rdone||{};st.reinfAll.forEach((R,ri)=>{if(R.extra&&!st.rdone[ri]&&R.at>st.t){R.at=st.t;any=true;if(!(typeof global!=='undefined'&&global.OLDSPAWN))spawnReinf(st,R,ri)}});if(any)log(st,'拠点を片づけ終える頃、外に出ていた敵が戻ってくる','bad')}
  if(!act.length&&cxFinal(st)){st.cxIdle=null;return}
  if(!act.length){const enLeft=st.en.some(e=>e.alive)||!!(st.rq&&st.rq.length);if(!enLeft||st.t-(st.cxIdle=st.cxIdle||st.t)>15){log(st,'全部終わった。チェーンを畳んでスタート地点へ戻る','good');cxHome(st)}}else st.cxIdle=null}
// 小目標の達成を厳しくする（神宮さんの指示 2026-12-22）：全部終わったと言う前に、入っていない部屋と、見つけたのに倒していない敵・援軍を確かめに行く
function cxFinal(st){if(typeof global!=='undefined'&&global.OLDFINAL)return false;const L=st.L,cl=st.cleared||{};
  const left=Object.keys(L.rooms).filter(k=>!L.rooms[k].open&&!cl[k]);
  st.cxFinAtt=st.cxFinAtt||{};if(left.length&&(typeof global!=='undefined'&&global.OLDFINTRY?(st.cxFinTry||0)<left.length*2:true)){const C=st.cxs.filter(X=>X.status!=='ACTIVE'&&cxAvail(X).length>=2).sort((a,b)=>cxAvail(b).length-cxAvail(a).length);
    const D=Object.keys(L.doors).filter(id=>{const d=L.doors[id];return left.includes(d.to)&&(st.cxFinAtt[d.to]||0)<2&&(d.from==='hall'||L.rooms[d.from]&&(L.rooms[d.from].open||cl[d.from]))});
    if(C.length&&D.length){const X=C[0],p=cxAvail(X)[0].pos;D.sort((a,b)=>len(sub(L.doors[a].c,p))-len(sub(L.doors[b].c,p)));X.tasks=X.tasks.slice(0,X.ti).concat([{type:'room',door:D[0]}]);X.status='ACTIVE';X.phase='stack';X.drift=false;st.cxFinTry=(st.cxFinTry||0)+1;st.cxFinAtt[L.doors[D[0]].to]=(st.cxFinAtt[L.doors[D[0]].to]||0)+1;st.flags.finRoom=(st.flags.finRoom||0)+1;
      log(st,cxTag(st,X)+'まだ入っていない'+L.rooms[L.doors[D[0]].to].name+'を確かめに行く','info');cxNext(st,X,'入っていない部屋を確かめる');return true}}
  const known=st.en.filter(e=>e.alive&&!e.kpLost&&(e.seenBy||e.reinf));if(!known.length)return false;
  const U0=st.ops.filter(o=>o.alive&&!o.cxCas&&o.hp===2&&!o.carry&&!o.carried);const W1=U0.length===1?cxNearW(st,U0[0].pos,20,U0):null;if(W1)U0.push(W1);/* 確かめに行ける元気な隊員が2人いなければ、待たずに次へ進む（点検で見つけた：2人のうち1人が倒れ、負傷した1人だけが残ると、行けない確かめを30秒待ち続け、だれも動かなかった） */if(U0.length<(!(typeof global!=='undefined'&&global.OLDWFILL)?1:2)&&!(typeof global!=='undefined'&&global.OLDSWEEPWAIT)){if(!st.cxSwNo){st.cxSwNo=1;log(st,'確かめに行ける元気な隊員がいないので、確かめはやめる','info')}return false}
  if(st.cxSweep==null){st.cxSweep=st.t;st.flags.sweep=(st.flags.sweep||0)+1;log(st,'見つけた敵が残っている。手の空いた者で最後に見た場所を確かめに行く','info')}
  if(st.t-st.cxSweep>(st.cxs.length>1?60:30))return false;
  if(st.t<(st.cxSwT||0))return true;st.cxSwT=st.t+1.5;
  const U=st.ops.filter(o=>o.alive&&!o.cxCas&&o.hp===2&&!o.carry&&!o.carried);if(U.length===1){const w=cxNearW(st,U[0].pos,20,U);if(w){U.push(w);if(!st.cxSwW){st.cxSwW=1;log(st,U[0].name+'1人では死角が残るので、いちばん近い負傷者の'+w.name+'が付いて死角を見る','info')}}}const one=U.length===1&&!(typeof global!=='undefined'&&global.OLDWFILL);if(one){U[0].cxSolo=st.t+3;if(!st.cxSw1){st.cxSw1=1;log(st,U[0].name+'は近くに負傷者もいないので、1人で二役を持ち、死角をこまめに見ながら確かめに行く','info')}}if(U.length<2&&!one)return false;const used=new Set();
  for(const e of known){const kp=e.kp||(e.reinf&&e.toward)||e.pos;if(st.ops.some(o=>o.alive&&len(sub(o.pos,e.pos))<30&&los(L.wg,o.pos,e.pos))){e.kp=e.pos.slice()}
    const grp=U.filter(o=>!used.has(o)).sort((a,b)=>len(sub(a.pos,kp))-len(sub(b.pos,kp))).slice(0,4);if(grp.length<(one?1:2))break;grp.forEach(o=>used.add(o));
    if(grp.filter(o=>!!(typeof global!=='undefined'&&global.OLDCODEX41)||o.hp>=2).every(o=>len(sub(o.pos,kp))<3.2)/* 一歩後ろで止まる負傷者は数えない（自動レビューの指摘） */&&!st.ops.some(o=>o.alive&&los(L.wg,o.pos,e.pos)&&len(sub(o.pos,e.pos))<30)){e.kpLost=true;continue}
    grp.forEach((o,i)=>{const dv=sub(kp,o.pos),dl=len(dv)||1,hurt=o.hp<2,q=dl>(hurt?4:2.6)?add(o.pos,mul(dv,(dl-(hurt?4:2.4))/dl)):o.pos;if(!hurt)o.cxRole=i<2?'entry_member':'retreat_guard';cxGo(o,add(q,[(i%2?.6:-.6),(i>1?.6:0)]),kp,hurt?1.2:1.5)})/* 負傷者は役を持ったまま、一歩後ろから死角を見る */}
  return true}
/* 作戦後の帰り道（神宮さんの指示 2026-12-23）：帰る隊員をスタートに近い順に1本のタクティカルリンクでつなぐ。
   先頭は進む向き、間の隊員は左右を交互に見て、しんがりは後ろ向きに歩いて来た方を見る。前の味方に近づきすぎたら待ち、後ろの味方と8m以上（15m未満）離れたら待つ。着いた隊員は来た方を向いて待つ */
/* 撤退・帰り道のリンクで見る向き（神宮さんの指示 2026-12-23）：根元（スタートに近い先頭）は前方。
   二番手から先は、側方→その先に味方がいれば逆の側方→そこにも味方がいれば後方、と、まだ誰も見ていない向きを順に取る。
   しんがりは、後方を見ている仲間がいれば前を向いて走って戻る。いなければ後ろ向きで歩いて後方を見る */
function lookSectors(st,L,rearCovered){if(typeof global!=='undefined'&&global.OLDSECT)return;const n=L.length;if(!n)return;
  const dirOf=o=>o.path&&o.path[0]?ang(sub(o.path[0],o.pos)):ang(sub(o.home,o.pos)),OFF={front:0,left:-Math.PI/2,right:Math.PI/2,rear:Math.PI};
  const friendIn=(o,a)=>st.ops.some(u=>u!==o&&u.alive&&!u.escort&&len(sub(u.pos,o.pos))<12&&len(sub(u.pos,o.pos))>.5&&Math.abs(wrap(ang(sub(u.pos,o.pos))-a))<Math.PI/4);
  const taken=new Set(rearCovered?['rear']:[]);L.forEach((o,i)=>{const pd=dirOf(o);let sec;
    if(i===0)sec='front';
    else if(i===n-1&&n>1)sec=taken.has('rear')?'run':'rear';
    else{const first=i%2?'left':'right',other=first==='left'?'right':'left';sec=null;for(const c of[first,other]){if(!taken.has(c)&&!friendIn(o,pd+OFF[c])){sec=c;break}}if(!sec)sec='rear'}
    o.lookSec=sec;if(sec!=='run')taken.add(sec);o.cxSp=sec==='rear'&&i===n-1?1.4:sec==='run'?1.9:1.6})}
function homeLink(st){if(typeof global!=='undefined'&&global.OLDHOME)return;
  for(const o of st.ops){if(!o.alive||o.escort)continue;if(len(sub(o.pos,o.home))<1.6&&!o.homeSet){o.homeSet=1;o.path=[];o.cxRole='home_set';const tr=o.cxTrail||[],q=tr.length>3?tr[tr.length-4]:null;o.cxLook=q&&len(sub(q,o.pos))>.5?q.slice():add(o.pos,[Math.cos(o.face)*5,Math.sin(o.face)*5])}}
  if(st.t>=(st.hlT||0)){st.hlT=st.t+.5;const U=st.ops.filter(o=>o.alive&&!o.escort&&!o.homeSet);const dist=o=>{const r=route(st,o.pos,o.home);if(!r.length)return len(sub(o.pos,o.home));let a=o.pos,d=0;for(const x of r){d+=len(sub(x,a));a=x}return d};
    /* 人数の多いときは、チェーンごとに1本ずつつなぐ */const G0=[],seen=new Set();for(const X of st.cxs||[]){const g=X.units.filter(o=>U.includes(o)&&!seen.has(o));g.forEach(o=>seen.add(o));if(g.length)G0.push(g)}const rest=U.filter(o=>!seen.has(o));if(rest.length)G0.push(rest);st.homeLink=[];
    for(const g of G0){const S=g.map(o=>({o,d:dist(o)-(SPEAR()&&o.hp<2?3:0)})).sort((a,b)=>a.d-b.d);/* 負傷者は先頭で戻る（神宮さんの指示 2026-12-23） */st.homeLink.push(...S.map(z=>z.o));
    S.forEach((z,i)=>{const o=z.o,role=i===0?'home_lead':i===S.length-1&&S.length>1?'home_rear':'home_mid';o.cxRole=role;o.cxSp=role==='home_rear'?1.4:1.6;o.homeAhead=i?S[i-1].o:null;o.homeBehind=S[i+1]?S[i+1].o:null;if(!o.path.length&&len(sub(o.pos,o.home))>=1.6)cxGo(o,o.home,null,o.cxSp);o.cxRole=role});lookSectors(st,S.map(z=>z.o))}}
  for(const o of st.homeLink||[]){if(!o.alive||o.homeSet)continue;const A=o.homeAhead,B=o.homeBehind;if(A&&A.alive&&!A.homeSet&&len(sub(o.pos,A.pos))<1.6||B&&B.alive&&!B.homeSet&&len(sub(o.pos,B.pos))>8&&len(sub(o.pos,B.pos))<15)o.cxPause=st.t+.1}}/* 15m以上離れた後ろは別の組として待たない */
function cxHome(st){if(st.cxPhase!=='home'){st.cxPhase='home';st.cxHt=st.t;for(const o of st.ops)if(o.alive)cxGo(o,o.home,null,1.6);st.flags.homeLink=1}homeLink(st);
  const back=st.ops.filter(o=>o.alive).every(o=>len(sub(o.pos,o.home))<1.6||o.homeSet);if(back||st.t-st.cxHt>(st.cxs.length>1?90:40))finish(st,st.en.some(e=>e.alive)?'missed':'clear')}
/* 撤退（神宮さんの指示 2026-12-23）：味方の6割が倒れたら、スタート時の逆の手順で下がる。
   後ろ（スタートに近い）組がその場で火力を確保し、前の組がその後ろまで下がって火力を確保する。これを繰り返してスタートラインへ戻る */
function cxRetreatChk(st){if(typeof global!=='undefined'&&global.OLDRETREAT)return false;if(st.cxPhase||st.ops.length<4||st.res)return false;
  const d=st.ops.filter(o=>!o.alive).length;if(d<Math.ceil(st.ops.length*.6)||!st.ops.some(o=>o.alive))return false;
  st.cxPhase='retreat';st.rt={t:st.t,k:0,cover:null,move:null,ph:0};st.flags.retreat=(st.flags.retreat||0)+1;for(const o of st.ops){if(o.alive){o.cxLost=null;o.cxBusy=false;o.cxPeri=false;o.cxPause=0}}
  log(st,'味方の6割（'+d+'人）が倒れた。撤退する（スタート時の逆の手順で下がる）','bad');coach(st,'撤退だ。後ろの組が援護、前の組から順に下がれ');return true}
function cxRetreat(st){const R=st.rt,U=st.ops.filter(o=>o.alive);if(!U.length)return;if(R.move&&st.t>=(R.secT||0)){R.secT=st.t+.5;const M=R.move.filter(o=>o.alive&&o.path.length).map(o=>({o,d:len(sub(o.pos,o.home))})).sort((a,b)=>a.d-b.d).map(z=>z.o);lookSectors(st,M,(R.cover||[]).some(o=>o.alive&&o.cxRole==='retreat_cover'));for(const o of M)if(o.lookSec)o.cxSp=o.lookSec==='rear'?1.6:o.cxSp}/* 援護の組が後ろを見ていれば、下がる組のしんがりは走る */
  if(U.every(o=>len(sub(o.pos,o.home))<1.6)){finish(st,'retreat');return}
  if(st.t-R.t>150){finish(st,'fail');return}
  const moving=R.move&&R.move.filter(o=>o.alive);if(moving&&moving.length&&moving.some(o=>o.path.length)&&st.t-R.ph<20)return;
  const dist=o=>{const r=route(st,o.pos,o.home);if(!r.length)return len(sub(o.pos,o.home));let a=o.pos,d=0;for(const x of r){d+=len(sub(x,a));a=x}return d};
  /* 撤退では負傷者が先頭でまっすぐ戻る（神宮さんの指示 2026-12-23）。援護と後退の入れ替えは元気な隊員だけで回す */
  const WD=SPEAR()&&!(typeof global!=='undefined'&&global.NOWLEAD)&&U.some(o=>o.hp>=2)?U.filter(o=>o.hp<2):[];for(const o of WD){if(!o.rtLead){o.rtLead=1;o.path=routeH(st,o.pos,o.home);o.state='cx';o.cxRole='retreat_move';o.cxDest=o.home.slice();o.cxSp=1.5;o.lookSec='front';log(st,o.name+'（負傷）は先頭で戻る','info')}}const UU=U.filter(o=>!WD.includes(o));
  let cover,move;if(!R.cover){const S0=UU.map(o=>({o,d:dist(o)})).sort((a,b)=>a.d-b.d);const h=UU.length===1?0:Math.ceil(UU.length/2);cover=S0.slice(0,h).map(z=>z.o);move=S0.slice(h).map(z=>z.o)}
  else{cover=(R.move||[]).filter(o=>o.alive&&!WD.includes(o));move=(R.cover||[]).filter(o=>o.alive&&!WD.includes(o));for(const o of UU)if(!cover.includes(o)&&!move.includes(o))move.push(o);if(!cover.length){cover=[];move=UU.slice()}}
  const cd=cover.length?Math.min(...cover.map(dist)):0,target=Math.max(0,cd-3);
  for(const o of cover){const r=route(st,o.pos,o.home),nx=r[0]||o.home,v=sub(o.pos,nx),L=len(v)||1;o.path=[];o.state='cx';o.cxRole='retreat_cover';o.cxDest=o.pos.slice();o.cxLook=add(o.pos,mul(v,5/L));o.fo=null}
  for(const o of move){const r=routeH(st,o.pos,o.home),dd=dist(o);let s0=Math.max(0,dd-target);const cut=[];let a=o.pos;for(const x of r){const l=len(sub(x,a));if(s0>=l){cut.push(x);s0-=l;a=x}else{if(s0>.3)cut.push(add(a,mul(sub(x,a),s0/l)));break}}
    o.path=cut;o.state='cx';o.cxRole='retreat_move';o.cxDest=(cut[cut.length-1]||o.pos).slice();o.cxSp=1.9;const nx=cut[0]||o.home,v=sub(o.pos,nx),L=len(v)||1;o.cxLook=add(o.pos,mul(v,5/L))}
  R.cover=cover;R.move=move;R.ph=st.t;R.k++;
  if(move.length)log(st,'撤退'+R.k+'：'+(cover.length?cover.map(o=>o.name).join('・')+'が援護、':'')+move.map(o=>o.name).join('・')+'が下がる','info')}
/* 持ち場の対戦（毎晩の位置取りの課題 2026-12-23）：守る2人が部屋の中の持ち場に立ち、通路から来る敵2人を迎える。
   持ち場と敵の出る場所は毎回ランダム。敵を倒すか時間いっぱい持てば守り切り、2人とも倒れれば負け */
function drillInit(st){const L=st.L;for(const id in L.doors)st.open[id]=true;st.ws=walls(st);
  const rk=Object.keys(L.rooms).filter(k=>!L.rooms[k].open),R=L.rooms[rk[Math.floor(rnd()*rk.length)]],[x0,y0,x1,y1]=R.r,posts=[];
  for(let k=0;k<200&&posts.length<st.ops.length;k++){const p=[x0+.7+rnd()*(x1-x0-1.4),y0+.7+rnd()*(y1-y0-1.4)];if(inObst(L,p,.5)||posts.some(q=>len(sub(q,p))<1.3))continue;posts.push(p)}
  const ds=Object.values(L.doors).filter(d=>L.rooms[d.to]===R||L.rooms[d.from]===R);
  st.ops.forEach((o,i)=>{const p=posts[i]||[x0+1+i,y0+1];const d=ds.length?ds.reduce((a,b)=>len(sub(a.c,p))<len(sub(b.c,p))?a:b):null;o.pos=p.slice();o.home=p.slice();o.state='cx';o.cxRole='watch';o.cxWatch=true;o.path=[];o.cxDest=p.slice();o.cxLook=d?d.c.slice():[L.W/2,L.H/2];o.face=ang(sub(o.cxLook,p))});
  const C=[];for(const h of L.halls||[])for(let x=h[0]+.6;x<h[2]-.5;x+=.8)for(let y=h[1]+.6;y<h[3]-.5;y+=.8){const q=[x,y];if(!inObst(L,q,.5)&&posts.every(p=>len(sub(p,q))>6))C.push(q)}
  st.en=[];const n=L.drillEn||2;for(let k=0;k<n&&C.length;k++){const q=C.splice(Math.floor(rnd()*C.length),1)[0];st.en.push({kind:'patrol',label:'敵',room:roomOf(L,q),pos:q,face:rnd()*6.28,loop:[q],flank:{door:null},flanking:true,huntAt:st.t+.5+rnd()*3,reinf:true,path:[],i:st.en.length,alive:true,alert:true,alertAt:st.t,apt:null,stun:0,tgt:null,react:0,cool:0,moving:false,seenBy:0})}
  st.reinfAll=[];st.goT=0;st.drillT=L.tmax||30;log(st,'持ち場の対戦：'+st.ops.map(o=>o.name+'（'+({rookie:'新人',vet:'中堅',ace:'エース'}[o.sk]||o.sk)+'）').join('と')+'が持ち場に立つ。敵'+st.en.length+'人が探しに来る','info')}
function drillStep(st){if(!st.en.some(e=>e.alive)){finish(st,'clear');return}if(st.t>=st.drillT&&st.ops.some(o=>o.alive)){finish(st,'clear');st.res.held=true}}
function cxEnd(st){const opLeft=st.ops.filter(o=>o.alive).length,enLeft=st.en.filter(e=>e.alive).length+(st.rq?st.rq.length:0);if(opLeft===0)finish(st,'fail');else if(st.goT!=null&&st.t-st.goT>st.tmax+(st.cxs.length>1||SPEAR()&&st.cxs.length===1&&st.cxs[0].units.length>=7?120:0)&&enLeft>0&&st.cxPhase!=='home'&&st.cxPhase!=='retreat')finish(st,'timeout')}
// チェーンを作る：小さいステージは1本、16人・32人は2人組2つずつを1本にまとめ、それぞれの担当（部屋・前進・持ち場）を順に並べる
function cxInit(st){const L=st.L;st.cxOn=true;st.cxs=[];st.cxModes=[];st.cxMode=null;for(const tm of st.teams)tm.phase='cx';for(const o of st.ops)o._st=st;if(L.drill)return drillInit(st);
  const item=x=>typeof x==='string'?{type:'room',door:x}:x.door?{type:'room',door:x.door,after:x.after}:x.bound?{type:'bound',region:x.bound,pts:x.pts,look:x.look,after:x.after}:x.posts?{type:'hold',posts:x.posts,after:x.after}:null;
  if(L.chain){st.cxs.push({name:'チェーン1',units:st.ops.slice(),tasks:L.chain.doors.map(d=>({type:'room',door:d})),ti:0,status:'ACTIVE',phase:'stack',medicQ:[],lastSafe:L.chain.start,start:L.chain.start})}
  else{const T=st.teams,small=st.ops.length<=8&&!(typeof global!=='undefined'&&global.OLDGROUP),step=small?T.length:2;for(let i=0;i<T.length;i+=step){const A=T[i],B=T[i+1],grp=small?T.slice(i,i+step):[A,B].filter(Boolean),tasks=[];for(const t of grp)if(t)for(const x of L.teams[t.i].plan){const it=item(x);if(it)tasks.push(it)}
      const hs=tasks.filter(t=>t.type==='hold');const body=tasks.filter(t=>t.type!=='hold');if(hs.length)body.push(hs[hs.length-1]);
      const units=small?[].concat(...grp.map(t=>t.ops)):[...A.ops,...(B?B.ops:[])],c0=units[0].pos,R=(L.rally||[]).reduce((b,r)=>!b||len(sub(r.p,c0))<len(sub(b.p,c0))?r:b,null);
      st.cxs.push({secPosts:[].concat(...hs.map(h=>h.posts)),name:'チェーン'+(st.cxs.length+1),units,tasks:body,ti:0,status:'ACTIVE',phase:'stack',medicQ:[],lastSafe:R?R.p:c0,start:R?R.p:c0})}
    if(st.cxs.length===1&&st.cxs[0].units.length>=7&&typeof global!=='undefined'&&global.OLDSPEAR&&!global.NOBUDDY){const A=st.cxs[0],rooms=A.tasks.filter(t=>t.type==='room');if(rooms.length>=2){
      const k=Math.ceil(rooms.length/2),bt=rooms.slice(k),U=A.units,two=U.slice(-2);A.units=U.slice(0,-2);A.tasks=A.tasks.filter(t=>!bt.includes(t));
      st.cxs.push({name:'チェーン2',units:two,tasks:bt,ti:0,status:'ACTIVE',phase:'stack',medicQ:[],lastSafe:A.lastSafe.slice(),start:A.start.slice(),buddyOf:A});A.name='チェーン1';st.cxSmall=true;
      log(st,'予備の'+two.map(u=>u.name).join('と')+'が、もう一組の突入・先端として'+bt.length+'部屋を並行して受け持つ（根元はチェーン1と共有）','info')}}
    st.goT=0}
  if(!L.chain&&!st.cxSmall&&!(typeof global!=='undefined'&&global.NOMODEL))cxModels(st);
  st.cxRooms=st.cxs.reduce((a,X)=>a+X.tasks.filter(t=>t.type==='room').length,0);
  for(const X of st.cxs)cxNext(st,X,'人数分そろった');cxSetMode(st,st.cxs.length>1?'PARALLEL_MULTI':'SERIAL_SINGLE','人数分そろった')}
function cxNN(A,U){if(typeof global!=='undefined'&&global.OLDNN)return U;const r=[],L=U.slice();let p=A;while(L.length){let k=0;for(let i=1;i<L.length;i++)if(len(sub(L[i].pos,p))<len(sub(L[k].pos,p)))k=i;const u=L.splice(k,1)[0];r.push(u);p=u.pos}return r}
function cxAnchor(X){return (typeof global!=='undefined'&&global.OLDANCHOR)?X.start:(X.contactPt||X.start)}
function cxTree(st){const out=[];/* 分断したリンクは、どの段階でも切れた線として描く（自動レビューの指摘） */const spl=(e,u,r)=>{if(!(typeof global!=='undefined'&&(global.OLDCODEX41||global.OLDSPLIT))&&u.lsp&&u.lsp.on&&r.up&&u.lsp.up===r.up){e.ok=false;e.start=true;e.trunk=false;e.cut=true}return e};if(!st.cxs)return out;if(st.cxPhase==='home'&&st.homeLink&&!(typeof global!=='undefined'&&global.OLDHOME)){for(const o of st.homeLink){if(!o.alive||o.homeSet)continue;const A=o.homeAhead&&o.homeAhead.alive&&!o.homeAhead.homeSet?o.homeAhead:null;out.push({from:o.pos,to:A?A.pos:o.home,ok:true,start:!A,trunk:!A})}return out}
  for(const X of st.cxs){const st0=cxAnchor(X);if(X.status==='COLLAPSED')continue;
    if(X.phase==='task5'&&X.task5){const A=X.task5.anchor;for(const u of X.task5.units)if(u.alive){const r=cxUp(st,u,A.alive?A:null,A.alive?A.pos:st0);out.push(spl({from:u.pos,to:r.p,ok:r.re||A.alive,start:!A.alive&&!r.re,re:r.re},u,r))}if(A.alive){const r=cxUp(st,A,null,st0);out.push(spl({from:A.pos,to:r.p,ok:!!r.re,start:!r.re,trunk:!r.re,re:r.re},A,r))}continue}
    const c=X.chain;if(!c||['bound','hold','held','waitAfter'].includes(X.phase)){const U=cxNN(st0,cxAvail(X));U.forEach((u,i)=>{const r=cxUp(st,u,i?U[i-1]:null,i?U[i-1].pos:st0);out.push(spl({from:u.pos,to:r.p,ok:true,start:!i&&!r.re,trunk:!i&&!r.re,re:r.re},u,r))});continue}
    const ns=c.nodes.filter(n=>n.unit&&n.unit.alive).sort((a,b)=>a.order-b.order);ns.forEach((n,i)=>{const r=cxUp(st,n.unit,i?ns[i-1].unit:null,i?ns[i-1].unit.pos:st0);const sp=n.unit.lsp&&n.unit.lsp.on&&n.unit.lsp.up===r.up;out.push({from:n.unit.pos,to:r.p,ok:sp?false:r.re?true:i===0?true:cxArrived(ns[i-1].unit),start:i===0&&!r.re||sp,trunk:n.order<=2&&!r.re&&!sp,re:r.re,cut:sp})})}
  return out.concat(st.cxs.length>1?coEdges(st):[])}

function chainOn(st){return !!(st.cfg&&st.cfg.chain)||typeof global!=='undefined'&&!!global.CHAIN}
function chainSwap(st,G){if(st.L.defense||G.escort||G.radio||G.ops.length!==2||st.t<(G.chainT||0))return false;
  const w=G.ops.find(o=>!o.alive||o.hp<2),g=G.ops.find(o=>o!==w&&o.alive&&o.hp===2&&!o.cvBusy);if(!w||!g||w.cvBusy||w.cvBy&&w.alive)return false;
  const rootOnly=(w.chainMoves||0)>=1;const idle=rootOnly?['reserve','torally','rearsec']:['hold','post','reserve','torally','rearsec','waitRoot','lock','clear'];const R=rootOf(st,G);let best=null,bc=30;
  for(const D of st.teams){if(D===G||D.escort||D.radio||D.ops.length!==2||!idle.includes(D.phase)||D.phase==='hold'&&D.role!=='security'&&D.k<D.plan.length)continue;if(!D.ops.every(o=>o.alive&&o.hp===2&&!o.cvBusy&&st.t>=(o.chainT||0)))continue;
    for(const d of D.ops){const c=pathLen(st,d.pos,g.pos)*(D===R?.6:D.phase==='reserve'||D.phase==='torally'?.8:1);if(c<bc){bc=c;best=[D,d]}}}
  if(!best)return false;const [D,d]=best,m=D.ops.find(o=>o!==d);
  // 入れ替え：d は G へ、w は D へ
  const dj=d.j;G.ops=G.ops.map(o=>o===w?d:o);D.ops=D.ops.map(o=>o===d?w:o);d.team=G;w.team=D;d.j=w.j;w.j=dj;const ds=d.side;d.side=w.side;d.side0=d.side;w.side=ds;w.side0=ds;
  g.mate=d;d.mate=g;m.mate=w;w.mate=m;w.chainMoves=(w.chainMoves||0)+1;d.chainT=st.t+8;G.chainT=st.t+3;G.relieved=false;st.flags.chain=(st.flags.chain||0)+1;
  if(G.phase==='waitRelief'||G.phase==='wait'||G.phase==='waitRoot'||G.phase==='stacked'){G.phase='wait';G.waitT=st.t+.5;d.state='move';d.path=routeH(st,d.pos,add(g.pos,mul([Math.cos(g.face+Math.PI),Math.sin(g.face+Math.PI)],.9)))}
  else if(G.posts){toPosts(st,G,G.posts)}else{d.state='move';d.path=routeH(st,d.pos,add(g.pos,[.8,0]));d.holdLook=g.holdLook}
  if(w.alive){if(D.posts&&(D.phase==='hold'||D.phase==='post'))toPosts(st,D,D.posts);else{w.state='move';w.path=routeH(st,w.pos,add(m.pos,[.8,0]));w.holdLook=m.holdLook}}
  say(st,d,['穴は俺が埋める','前に出る、代わるぞ']);if(w.alive)say(st,w,['頼む、下がる','すまん、後ろへ回る']);
  log(st,d.name+'が手前から前へ出て'+g.name+'と組み直す'+(w.alive?'。負傷した'+w.name+'は'+m.name+'の組へ下がる':'。倒れた'+w.name+'は後ろの組が受け持つ'),'info');
  if(!st.flags.chainCoach){st.flags.chainCoach=1;coach(st,'穴は手前から1人ずつ埋めろ。1人抜けた組には、さらに後ろから1人だ')}return true}
// 再編成（試し、st.cfg.reorg）：集結地点で周りが静かになったら点呼をとり、スタート時の分隊（所属）に組み直す。乱戦中はタクティカルリンク、落ち着いたら所属リンク
function reorgOn(st){return geoOn(st)&&(st.cfg&&st.cfg.reorg!==false)&&!(typeof global!=='undefined'&&global.NOREORG)}
function reorg(st){if(!reorgOn(st)||st.affMode||!st.wd||st.t<(st.roNext||0))return;st.roNext=st.t+1;
  // 作戦の区切り（全部クリアして引き上げに入った所）で、回収や手当ての最中の者がいなくなったら、全員をスタート時の分隊に戻す
  if(st.teams.some(t=>!t.escort&&['casevac','cvback','carry'].includes(t.phase))||st.ops.some(o=>o.alive&&o.cvBusy))return;
  const T=st.teams.filter(t=>!t.escort);let moved=0;for(const t of T){const orig=st.ops.filter(o=>o.hTeam===t.i).sort((x,y)=>x.hj-y.hj);if(orig.some(o=>o.team!==t))moved++;}
  st.affMode=true;if(moved){for(const t of T){const orig=st.ops.filter(o=>o.hTeam===t.i).sort((x,y)=>x.hj-y.hj);if(!orig.length)continue;
      const before=t.ops;t.ops=orig;for(const o of orig){if(o.team!==t){o.team=t;if(o.alive&&t.phase==='home'&&t.homeP){o.state='cmove';o.csp=1.6;o.path=routeH(st,o.pos,o.home);o.clook=null}}o.j=o.hj;o.side=o.side0=o.hj?1:-1;o.chainMoves=0}
      if(orig.length===2){orig[0].mate=orig[1];orig[1].mate=orig[0]}}}
  const n=st.ops.filter(o=>!o.escort&&o.alive).length,hurt=st.ops.filter(o=>!o.escort&&o.alive&&o.hp<2).length,dn=st.ops.filter(o=>!o.escort&&!o.alive).length;st.flags.reorg=(st.flags.reorg||0)+1;st.flags.reorgMoved=moved;
  log(st,'点呼：'+(moved?moved+'組を所属の分隊に組み直して':'所属のまま')+'引き上げる（いる者'+n+'人、うち負傷'+hurt+'人、倒れた者'+dn+'人）','good');
  if(!st.flags.reorgCoach){st.flags.reorgCoach=1;coach(st,'乱戦が終わったら所属へ戻せ。点呼をとって、誰がどこにいるかをはっきりさせろ')}}
function chainFill(st){if(!chainOn(st)||st.L.defense||st.teams.length<2||st.t<(st.chNext||0))return;st.chNext=st.t+.5;
  for(const G of st.teams){if(G.escort||['reserve','torally','casevac','cvback','home','board','carry'].includes(G.phase))continue;const rest=G.plan.slice(G.k).some(it=>it.door||it.bound);if(!(rest||G.role==='security'))continue;if(!['waitRelief','hold','post','wait','waitRoot','stacked','lock'].includes(G.phase))continue;chainSwap(st,G)}}
function needsRelief(st,tm){if(st.teams.length<2||tm.role==='security'||tm.relieved)return false;const a=alv(tm);if(!a.length)return false;
  if(!(a.length<tm.ops.length||a.some(o=>o.hp<2)))return false;return tm.plan.slice(tm.k).some(it=>it.door||it.bound)}
// ---------- 負傷者の回収と処置 ----------
// 予備の組が負傷者を回収する。1人が運び（処置し）、もう1人は警戒を続ける。
// その場が安全（撃った敵が倒れていて、見えている敵がいない）ならその場で処置、危ないなら集結地点の後ろまで引きずってから処置する。
// 倒れた隊員は処置で容体が安定する（戦線には戻らない）。歩ける負傷者は処置のあと後方警戒に戻る。
const CAS_T={down:9,hurt:5};const global_NOCAS=()=>typeof global!=='undefined'&&global.NOCAS;
function casOK(st,o){if(o.cvDone||o.cvBy)return false;if(o.alive){if(o.hp>=2)return false;return['rearsec','hold','reserve'].includes(o.team.phase)&&o.team.role!=='security'||o.team.phase==='hold'}
  const rm=roomOf(st.L,o.pos),R=st.L.rooms[rm];return rm==='hall'||R&&R.open||!!(st.cleared&&st.cleared[rm])}
function threatNear(st,p){for(const e of st.en){if(!e.alive)continue;const d=len(sub(e.pos,p));if(d<25&&(e.seenBy||d<8)&&los(st.L.wg,p,e.pos))return e}return null}
function casSafe(st,o){if(typeof global!=='undefined'&&global.FORCEDRAG)return false;if(o.hitBy&&o.hitBy.alive)return false;return!threatNear(st,o.pos)}
function threatLook(st,p){const e=threatNear(st,p)||st.en.find(e=>e.alive&&e.seenBy&&len(sub(e.pos,p))<30);if(e)return e.pos.slice();let best=null,bd=12;
  for(const d of Object.values(st.L.doors)){const dd=len(sub(d.c,p));if(dd<bd&&!(st.cleared&&st.cleared[d.to]&&(st.cleared[d.from]||d.from==='hall'))){bd=dd;best=d.c}}return best?best.slice():null}
function casCCP(st,o){const R=st.L.rally||[];if(!R.length)return null;let r=R.find(r=>r.blk===o.team.blk)||R[0],bd=1e9;for(const q of R){const d=len(sub(q.p,o.pos));if(d<bd&&q.blk===o.team.blk){bd=d;r=q}}
  // 処置場所は集結地点の脇。何人も運ぶときは横に並べる
  st.ccpN=st.ccpN||{};const k=st.ccpN[r.blk]=(st.ccpN[r.blk]||0)+1,sd=r.side||[.8,0],dr=r.dir||[0,1.4];for(let i=k;i<k+8;i++){const p=add(add(r.p,mul(sd,-1.1-(i%3)*.7)),mul(dr,Math.floor(i/3)*.6));if(walkable(st,p)&&los(st.L.wg,r.p,p))return p}return r.p.slice()}
function lineSecure(st,tm){const d=tm.door;if(d&&!d.pseudo&&!(st.cleared&&st.cleared[d.to]))return false;const sec=st.teams.filter(t=>t.role==='security'&&t.blk===tm.blk);if(sec.length&&!sec.some(t=>t.phase==='hold'&&alv(t).length))return false;return true}
function buddyCarry(st,tm){if(st.teams.length<2||tm.role==='security')return false;const a=alv(tm);if(a.length!==1||a[0].hp<2)return false;const c=tm.ops.find(o=>!o.alive&&!o.cvBy&&!o.cvDone);if(!c||!lineSecure(st,tm)||threatNear(st,c.pos))return false;
  // 残りの受け持ちは、元気な予備に回す（予備がいなければ、ふつうの交代の流れに任せる）
  const rest=tm.plan.slice(tm.k);let rv=null,bc=1e9;if(rest.length){for(const t of st.teams){if(t===tm||t.phase!=='reserve'||alv(t).length!==t.ops.length||!alv(t).every(o=>o.hp===2))continue;const k=pathLen(st,t.ops[0].pos,a[0].pos);if(k<bc&&k<1e8){bc=k;rv=t}}
    // 予備がまだいなければ、残りの受け持ちは手の空いた組が引き継ぐ（入れ替えは飛ばす）
    if(!rv){if(!st.teams.some(t=>t!==tm&&t.role!=='security'&&t.blk===tm.blk&&alv(t).length===t.ops.length&&alv(t).every(o=>o.hp===2)))return false;tm.handoff=rest.filter(it=>it.door);tm.plan=tm.plan.slice(0,tm.k)}}
  if(rv){rv.blk=tm.blk;rv.role='clear';rv.plan=rest;rv.k=0;rv.relief=tm;tm.plan=tm.plan.slice(0,tm.k);say(st,alv(rv)[0],['先は引き継ぐ','残りは俺たちが行く']);log(st,alv(rv)[0].name.replace(/[αβ]/,'')+'組が残りの受け持ちを引き継ぐ','info');nextItem(st,rv)}
  tm.relieved=true;tm.k=tm.plan.length;say(st,a[0],['前は確保してある、'+c.name+'を担いで戻る','相棒を連れて下がる']);log(st,'前線と次のラインが確保できているので、'+a[0].name+'が入れ替えを待たずに'+c.name+'を担いで戻る','info');
  if(!st.flags.buddyCoach){st.flags.buddyCoach=1;coach(st,'相棒を担いで戻るのはまずバディの仕事だ。前が確保できているなら迷わず行け')}
  tm.phase='rearsec';startCas(st,tm,c,a[0],null);return true}
function fallBack(st){if(st.t<(st.fbNext||0))return;st.fbNext=st.t+1;
  for(const tm of st.teams){if(tm.role!=='security'||tm.phase!=='hold')continue;const a=alv(tm);if(!a.length||a.length===tm.ops.length&&a.every(o=>o.hp===2))continue;
    let best=null,bc=1e9;for(const t of st.teams){if(t===tm||t.blk!==tm.blk||t.phase!=='reserve'||alv(t).length!==t.ops.length||!alv(t).every(o=>o.hp===2))continue;const c=pathLen(st,t.ops[0].pos,a[0].pos);if(c<bc&&c<1e8){bc=c;best=t}}
    if(!best)continue;const posts=tm.posts;best.role='security';best.posts=posts;tm.role='clear';tm.posts=null;
    say(st,alv(best)[0],['通路を代わる、下がれ','ここは俺たちが押さえる']);say(st,a[0],['助かる、後ろへ下がる','了解、下がる']);
    log(st,alv(best)[0].name.replace(/[αβ]/,'')+'組が通路の守りを代わり、'+tm.ops[0].name.replace(/[αβ]/,'')+'組は1段後ろの集結地点へ下がる','info');
    toPosts(st,best,posts);const r=rallyOf(st,tm);if(r){goRally(st,tm);tm.phase='torally';tm.fb=1}else{tm.phase='rearsec'}}}
// ---------- 墜落機の防衛：敵の波、弾薬、手榴弾 ----------
function waves(st){const W=st.L.waves;if(!W||st.t<W.start||st.t<(st.wvNext||0))return;st.wvNext=st.t+W.every;const alive=st.en.filter(e=>e.alive).length;if(alive>=W.max)return;
  if(st.rescueOn)return;const n=Math.min(W.max-alive,Math.floor(W.base+st.t*W.grow));const L=st.L,side=rnd()*4|0,a0=side*Math.PI/2+(rnd()-.5)*1.2;st.wave=(st.wave||0)+1;
  for(let k=0;k<n;k++){let p;for(let g=0;g<20;g++){const a=a0+(rnd()-.5)*.5,rr=(W.ring||28)+rnd()*4,q=W.ring?[Math.max(.6,Math.min(L.W-.6,L.box[0]+Math.cos(a)*rr)),Math.max(.6,Math.min(L.H-.6,L.box[1]+Math.sin(a)*rr))]:side===0?[rnd()*L.W,.6]:side===1?[L.W-.6,rnd()*L.H]:side===2?[rnd()*L.W,L.H-.6]:[.6,rnd()*L.H];if(!inObst(L,q,.5)&&!st.ops.some(x=>x.alive&&len(sub(x.pos,q))<18)){p=q;break}}if(!p)continue;
    st.en.push({kind:'patrol',label:'敵',room:roomOf(L,p),pos:p,face:ang(sub(L.box,p)),loop:[p],flank:{door:null},flanking:true,huntAt:st.t+.3+rnd(),reinf:true,path:[],i:st.en.length,alive:true,alert:true,alertAt:st.t,apt:null,stun:0,tgt:null,react:0,cool:0,moving:false,seenBy:0})}
  if(st.wave%6===1)log(st,'敵の'+['東','南','西','北'][side]+'側から'+n+'人。第'+st.wave+'波','bad');
  if(st.wave===8)coach(st,'波が続く。弾の残りと相方の位置を見ておけ。足りなければ箱へ、近くの相方からもらえ')}
// 弾の受け渡しと補充：少なくなったら近くの相方からもらう。それでも足りなければ、相方に任せて墜落機の弾薬箱へ走る。予備の組は弾を運ぶ
function ammoAI(st){if(st.t<(st.amNext||0))return;st.amNext=st.t+.5;const box=st.L.box;
  for(const o of st.ops){if(!o.alive||o.cvBusy||o.state==='amove'||o.state==='cmove'||o.state==='cwait')continue;const M=o.S.resD||0,low=90+M,crit=45+M/2;
    if(o.ammo<=low&&!o.askT){o.askT=st.t;say(st,o,['弾が少ない','残り少ない、誰かくれ'])}
    if(o.ammo>low){o.askT=null;continue}
    const m=o.mate;if(m&&m.alive&&m.ammo>=180&&len(sub(m.pos,o.pos))<5&&!m.tgt){const g=Math.min(70,m.ammo-110);if(g>0){m.ammo-=g;o.ammo+=g;o.dry=0;say(st,m,['弾をやる、受け取れ','ほら、弾倉だ']);say(st,o,['助かる']);log(st,m.name+'が'+o.name+'に'+g+'発を渡した','info');st.flags.share=(st.flags.share||0)+1;continue}}
    // 予備の組から弾を運ばせる
    const runner=st.ops.find(r=>r.alive&&r.hp===2&&r.team.phase==='reserve'&&!r.cvBusy&&r.state==='hold'&&!r.runFor);
    if(runner&&!st.ops.some(r=>r.runFor===o)){runner.runFor=o;runner.cvBusy=1;runner.state='amove';runner.aStep='load';runner.path=routeH(st,runner.pos,box);runner.back=runner.pos.slice();say(st,runner,['弾を持っていく','弾を運ぶ']);log(st,runner.name+'が弾薬箱から'+o.name+'へ弾を運ぶ','info');continue}
    if(o.ammo<=crit&&!o.tgt&&(!m||!m.alive||m.state==='hold'||m.state==='watch')&&!(m&&m.state==='amove')){o.state='amove';o.aStep='go';o.back=o.pos.slice();o.backLook=o.holdLook;o.path=routeH(st,o.pos,box);say(st,o,['弾を取ってくる、ここ頼む','箱へ行く、カバーしてくれ']);if(m&&m.alive){say(st,m,['了解、両方見る']);m.wideT=st.t+20}log(st,o.name+'が弾薬箱へ補充に走る','info')}}}
function stepAmmoMove(st,o,ms){const S=o.S;let sp=1.9*ms;if(o.tgt)sp*=S.stopShoot;const arrived=!o.path.length||moveAlong(st,o,sp,false);let want=o.path[0]?ang(sub(o.path[0],o.pos)):null;
  if(arrived){o.path=[];if(o.aStep==='go'){o.aStep='fill';o.aT=st.t+2.2}else if(o.aStep==='fill'&&st.t>=o.aT){o.ammo=o.ammo0;o.dry=0;o.nades=Math.max(o.nades,1);say(st,o,['補充した、戻る','満タンだ']);o.aStep='back';o.path=routeH(st,o.pos,o.back)}
    else if(o.aStep==='back'){o.state='hold';o.holdLook=o.backLook||o.holdLook;o.aStep=null}
    else if(o.aStep==='load'){o.aStep='carry';o.carry=120;const t=o.runFor;o.path=t&&t.alive?routeH(st,o.pos,t.pos):[]}
    else if(o.aStep==='carry'){const t=o.runFor;if(t&&t.alive&&len(sub(t.pos,o.pos))<2.5){t.ammo+=o.carry;t.dry=0;t.askT=null;say(st,o,['弾だ、使え']);say(st,t,['助かった']);log(st,o.name+'が'+t.name+'に'+o.carry+'発を届けた','info');st.flags.share=(st.flags.share||0)+1}
      else if(t&&t.alive){o.path=routeH(st,o.pos,t.pos);return want}o.runFor=null;o.aStep='rback';o.path=routeH(st,o.pos,o.back)}
    else if(o.aStep==='rback'){o.state='hold';o.cvBusy=0;o.aStep=null}}
  return want}
// 手榴弾：見えている敵が固まっていて、味方が巻き込まれない所へ投げる
function nadeAI(st){if(!st.L.defense||st.t<(st.ndNext||0))return;st.ndNext=st.t+.4;
  for(const o of st.ops){if(!o.alive||o.nades<=0||o.state!=='hold'||st.t<(o.ndCool||0))continue;const mn=7+(o.S.nadeD||0),mx=16;
    const vis=st.en.filter(e=>e.alive&&e.seenBy&&len(sub(e.pos,o.pos))>=mn&&len(sub(e.pos,o.pos))<=mx);let best=null,bn=1;
    for(const e of vis){const k=vis.filter(x=>len(sub(x.pos,e.pos))<3).length;if(k>bn){bn=k;best=e}}
    if(!best)continue;const p=best.pos.slice();if(st.ops.some(x=>x.alive&&len(sub(x.pos,p))<6))continue;
    o.nades--;o.ndCool=st.t+3;o.cool=Math.max(o.cool,.9);st.nades.push({p,at:st.t+1.5,by:o});say(st,o,['手榴弾！','グレネード、投げる！']);log(st,o.name+'が手榴弾を投げた（'+bn+'人が固まっている所）','info')}
  for(const g of st.nades){if(g.det||st.t<g.at)continue;g.det=true;st.fx.push({bang:g.p,t:st.t,nade:1});noise(st,g.p);let k=0;
    for(const e of st.en){if(!e.alive)continue;const d=len(sub(e.pos,g.p));if(d<2.5&&rnd()<.85||d<4&&rnd()<.4){e.alive=false;e.tgt=null;k++}else if(d<6){e.stun=st.t+.8;e.stunEnd=e.stun}}
    for(const o of st.ops){if(!o.alive)continue;const d=len(sub(o.pos,g.p));if(d<4&&rnd()<.5){o.hp--;o.hitT=st.t;if(o.hp<=0){o.alive=false;o.tgt=null;log(st,o.name+'が味方の手榴弾で倒れた','bad')}else log(st,o.name+'が味方の手榴弾で負傷','bad')}}
    if(k){log(st,'手榴弾で'+k+'人を倒した','good');st.flags.nadeK=(st.flags.nadeK||0)+k;if(g.by)ev(st,g.by,'nade')}}
  st.nades=st.nades.filter(g=>!g.det)}
// 打って出る：見張りの組の前に、すぐ倒せそうな少数の敵だけがいて、両隣の組が健在で、弾も十分なら、前へ出て押し返してすぐ戻る
// 勝利の道：100m先の小屋の通信機で応援を呼ぶ。予備から2組（予備が少なければ1組）を出し、交互前進で小屋へ。1組が小屋を確保して通信機を使い、もう1組は小屋の外を押さえる
function radioAI(st){const R=st.L.radio;if(!R||st.callT!=null||st.t<R.start||st.t<(st.raNext||0))return;st.raNext=st.t+2;
  if(st.teams.some(t=>t.radio&&alv(t).length))return;
  if(st.radioArm&&!st.radioFailed){st.radioFailed=1;(st.eps=st.eps||[]).push({keys:[['radio:route',st.radioArm]],r:-1.5,lost:4})}
  st.radioFailed=0;const res=st.teams.filter(t=>t.phase==='reserve'&&alv(t).length===t.ops.length&&alv(t).every(o=>o.hp===2));if(!res.length)return;
  // 半々：最初の出発で、隊の約半数（8組）を通信機の作戦に回す。予備＋道に近い外周の組。2組が小屋（制圧と通信機、小屋の守り）、残りは道の遮蔽点を順に押さえる
  if((typeof global!=='undefined'&&global.HALF)&&!st.radioTry){const Rt=R.route,full=t=>alv(t).length===t.ops.length&&alv(t).every(o=>o.hp===2);const sec=st.teams.filter(t=>t.role==='security'&&!t.escort&&t.phase==='hold'&&full(t)&&t.posts).sort((a,b)=>len(sub(a.posts[0].p,Rt[0]))-len(sub(b.posts[0].p,Rt[0])));
    const force=res.concat(sec).slice(0,Math.ceil(st.teams.filter(t=>!t.escort).length/2));if(force.length>=4){st.radioTry=1;st.radioT0=st.t;st.radioArm='half';const d=st.L.doors[R.door],hut=force.slice(0,2),gs=force.slice(2);
      hut.forEach((t,i)=>{t.radio=1;t.blk=1;t.role='clear';t.relieved=false;t.k=0;const pts=Rt.map(p=>add(p,[0,i?1.4:0]));t.plan=i===0?[{bound:'F',pts,look:d.c,noClear:1},{door:R.door},{radio:1},{posts:[{p:[124,18],look:[122,20]},{p:[126.5,22.5],look:[122,20]}]}]:[{bound:'F',pts,look:d.c,noClear:1},{posts:[{p:[119.5,17.2],look:[100,17]},{p:[119.5,23],look:[100,23]}]}];nextItem(st,t)});
      gs.forEach((t,i)=>{const j=Math.max(1,Math.min(Rt.length-2,Math.round((i+1)*(Rt.length-1)/(gs.length+1)))),c=Rt[j];const mk=sy=>{const lk=add(c,[0,sy*10]);let p=add(c,[0,sy*1.3]);if(inObst(st.L,p,.45))p=c.slice();p=cxCover(st,p,lk);return{p,look:lk}};
        t.rguard=1;t.radio=0;t.blk=1;t.role='security';t.relieved=false;t.k=0;t.posts=[mk(-1),mk(1)];t.plan=[{bound:'F',pts:Rt.slice(0,j+1).map(p=>add(p,[0,(i%2)*1.4])),look:c,noClear:1},{posts:t.posts}];t.ops.forEach(o=>o.routeGuard=true);nextItem(st,t)});
      st.flags.rguard=(st.flags.rguard||0)+gs.length;log(st,'隊を半々に分ける：'+force.length+'組（'+force.length*2+'人）が通信機の作戦へ。'+gs.length+'組が道の遮蔽点を順に押さえ、2組が小屋を取る','info');coach(st,'半分で道を確保しながら通信機を取れ。残り半分はヘリを背にして守れ');return}}
  const n=res.length>=3?2:1,pick=res.slice(0,n),d=st.L.doors[R.door];st.radioTry=(st.radioTry||0)+1;
  const arms=['bound','skip','rush'],pa=expOn(st)?pickArm(st,pick[0],'radio:route',arms,'bound'):{arm:'bound'};st.radioArm=pa.arm;st.radioT0=st.t;
  const base=pa.arm==='skip'?R.route.filter((p,j)=>j%2===1||j===R.route.length-1):R.route;
  pick.forEach((t,i)=>{t.radio=1;t.blk=1;t.role='clear';t.relieved=false;t.k=0;const pts=base.map(p=>add(p,[0,i?1.4:0]));
    t.plan=i===0?[{bound:'F',pts,look:d.c,noClear:1,rush:pa.arm==='rush'},{door:R.door},{radio:1},{posts:[{p:[124,18],look:[122,20]},{p:[126.5,22.5],look:[122,20]}]}]:[{bound:'F',pts,look:d.c,noClear:1,rush:pa.arm==='rush'},{posts:[{p:[119.5,17.2],look:[100,17]},{p:[119.5,23],look:[100,23]}]}];nextItem(st,t)});
  if(!(typeof global!=='undefined'&&global.NOROUTEG)){const gs=res.filter(t=>!pick.includes(t)).slice(0,res.length>=5?2:res.length>=4?1:0),Rt=R.route;
    gs.forEach((t,i)=>{const j=Math.max(1,Math.min(Rt.length-2,Math.round((i+1)*Rt.length/(gs.length+1)))),c=Rt[j];const mk=sy=>{const lk=add(c,[0,sy*10]);let p=add(c,[0,sy*1.3]);if(inObst(st.L,p,.45))p=c.slice();p=cxCover(st,p,lk);return{p,look:lk}};
      t.rguard=1;t.radio=0;t.blk=1;t.role='security';t.relieved=false;t.k=0;t.posts=[mk(-1),mk(1)];t.plan=[{posts:t.posts}];t.ops.forEach(o=>o.routeGuard=true);nextItem(st,t)});
    if(gs.length){st.flags.rguard=(st.flags.rguard||0)+gs.length;log(st,gs.map(t=>t.ops[0].name.replace(/[αβ]/,'')).join('組と')+'組が、通信機までの道の途中を遮蔽について押さえる','info')}}
  log(st,pick.map(t=>t.ops[0].name.replace(/[αβ]/,'')).join('組と')+'組が、100m先の小屋の通信機へ向かう（'+{bound:'遮蔽ごとに交互前進',skip:'遮蔽を1つ飛ばして交互前進',rush:'遮蔽から遮蔽へ全員で走る'}[pa.arm]+'）'+(st.radioTry>1?'（'+st.radioTry+'度目）':''),'info');say(st,alv(pick[0])[0],['通信機を取りに行く、ここを頼む','小屋まで行ってくる']);
  if(st.radioTry===1)coach(st,'守るだけでは終わらない。少数で通信機へ走らせ、残りはヘリを守れ')}
function radioStep(st,tm,alive){const R=st.L.radio;if(tm.phase==='radio'&&st.t>=tm.raT){if(st.callT==null){st.callT=st.t;st.rescueT=st.t+R.wait;if(st.radioArm){const lost=st.teams.filter(t=>t.radio).reduce((a,t)=>a+t.ops.filter(o=>!o.alive).length,0);(st.eps=st.eps||[]).push({keys:[['radio:route',st.radioArm]],r:1-(st.t-st.radioT0)/150-lost*.25,lost})}log(st,'通信機で応援を要請した。'+R.wait+'秒後にヘリ2機（96名）が来る','good');say(st,alive[0],['応援を呼んだ、5分持たせろ！','要請完了、5分だ！']);coach(st,'応援は'+Math.round(R.wait/60)+'分後だ。弾と人を持たせろ。無理に打って出るな')}tm.k++;nextItem(st,tm)}}
// 応援：ヘリ2機が着陸し、それぞれから中堅の友軍32人（計64人）が降りて周りを押さえ、倒れた隊員を運ぶ。最後は96人全員でヘリに乗って帰る
function spawnEscort(st,z,zi){const L=st.L,n0=st.ops.length,R=8.5;for(let k=0;k<16;k++){const a=k/16*Math.PI*2,u=[Math.cos(a),Math.sin(a)],t=[-u[1],u[0]];
    const tm={i:st.teams.length,plan:[],k:0,phase:'post',ops:[],blk:2+zi,role:'security',escort:1,posts:[0,1].map(j=>{let p=add(z.p,add(mul(u,R),mul(t,j?.8:-.8)));p=[Math.max(.6,Math.min(L.W-.6,p[0])),Math.max(.6,Math.min(L.H-.6,p[1]))];return{p,look:add(p,mul(u,30))}})};
    for(let j=0;j<2;j++){const o={i:st.ops.length,j,team:tm,name:(zi?'B':'A')+(k+1)+(j?'β':'α'),sk:'vet',S:Object.assign({},SKILL.vet),pos:add(z.p,[(j-.5)*.8,(k%4-1.5)*.5]),face:a,hp:2,alive:true,state:'move',path:[],tgt:null,react:0,cool:0,speed:0,trail:[],side:j?1:-1,escort:1,ammo:L.ammo||280,ammo0:L.ammo||280,nades:L.nades||2};st.ops.push(o);tm.ops.push(o)}
    tm.ops.forEach(o=>o.mate=tm.ops.find(x=>x!==o));st.teams.push(tm);toPosts(st,tm,tm.posts)}}
function rescue(st){if(st.rescueT==null||st.t<st.rescueT)return;const LZ=st.L.lz,lzOf=o=>LZ.find(z=>z.for===(o.team.radio||o.team.rguard?1:0))||LZ[0],nearLZ=o=>LZ.some(z=>len(sub(o.pos,z.p))<4);
  if(!st.rescueOn){st.rescueOn=st.t;st.orig=st.ops.slice();log(st,'応援のヘリ2機が着陸。友軍64人（中堅）が降りて周りを押さえる','good');coach(st,'応援だ。友軍が周りを押さえる間に、生きている者はヘリへ。倒れた者は友軍に運ばせろ');
    LZ.forEach((z,zi)=>spawnEscort(st,z,zi));st.linkT=st.t+8;}
  if(st.linkT&&st.t>=st.linkT){st.linkT=null;log(st,'友軍が周りを押さえた。元の隊員から乗り込む','info');
    for(const tm of st.teams){if(tm.escort)continue;const z=lzOf(tm.ops[0]);tm.phase='board';tm.cv=null;alv(tm).forEach(o=>{o.state='cmove';o.csp=1.8;o.cvBusy=1;o.runFor=null;o.path=routeH(st,o.pos,add(z.p,[(o.i%6)*.7-1.7,(o.i/6|0)%3*.6]));o.clook=null})}}
  // ヘリのドアガンが着陸地点の周りを撃つ
  if(st.t>=(st.dgNext||0)){st.dgNext=st.t+1;for(const e of st.en)if(e.alive&&LZ.some(z=>len(sub(e.pos,z.p))<30)&&rnd()<.12){e.alive=false;e.tgt=null;st.flags.doorK=(st.flags.doorK||0)+1}}
  // 倒れた隊員は、手の空いた友軍の組が運ぶ
  if(st.t>=(st.rcNext||0)){st.rcNext=st.t+1;for(const c of st.orig){if(c.alive||c.carriedBy||nearLZ(c))continue;const free=st.teams.filter(t=>t.escort&&t.phase==='hold'&&alv(t).length===2&&!t.carry);if(!free.length)break;
      const t=free.reduce((b,x)=>!b||len(sub(x.ops[0].pos,c.pos))<len(sub(b.ops[0].pos,c.pos))?x:b,null),[a,b]=t.ops,z=lzOf(c);t.carry=c;c.carriedBy=t;t.phase='carry';
      a.state='cmove';a.csp=2;a.path=routeH(st,a.pos,c.pos);a.clook=null;b.state='cmove';b.csp=2;b.path=routeH(st,b.pos,add(c.pos,[1,0]));b.clook=threatLook(st,c.pos)||c.pos.slice();t.cz=z.p;t.cstep='go';say(st,a,['倒れた仲間を運ぶ','担いでヘリへ戻る'])}}
  for(const t of st.teams){if(t.phase!=='carry')continue;const c=t.carry,[a,b]=t.ops;if(!a.alive||!b.alive){c.carriedBy=null;t.carry=null;t.phase='hold';continue}
    if(t.cstep==='go'&&a.state==='cwait'){t.cstep='back';a.state='cmove';a.csp=1.3;a.path=routeH(st,a.pos,add(t.cz,[2.5,1.5]));b.state='cmove';b.csp=1.3;b.path=routeH(st,b.pos,add(t.cz,[3.5,1.5]));b.clook=c.pos.slice()}
    else if(t.cstep==='back'){const dv=a.path[0]?sub(a.path[0],a.pos):[1,0],L2=len(dv)||1;c.pos=carryPos(st,a,c,sub(a.pos,mul(dv,.55/L2)));if(a.state==='cwait'){c.pos=add(t.cz,[2,1]);t.cstep='done';t.phase='hold';t.carry=null;a.state='hold';b.state='hold';st.flags.carried=(st.flags.carried||0)+1;log(st,c.name+'を友軍がヘリまで運んだ','good')}}}
  const origUp=st.orig.filter(o=>o.alive),downLeft=st.orig.filter(o=>!o.alive&&!nearLZ(o));
  // 元の隊員が乗り込み、倒れた隊員を運び終えたら、友軍もヘリへ
  if(!st.escBoard&&!st.linkT&&(origUp.every(nearLZ)&&(!downLeft.length||st.t-st.rescueOn>50)||st.t-st.rescueOn>75)){st.escBoard=st.t;log(st,'全員ヘリへ。友軍も乗り込む','info');
    for(const t of st.teams){if(!t.escort)continue;t.phase='board';const z=LZ[t.blk-2]||LZ[0];alv(t).forEach(o=>{o.state='cmove';o.csp=2;o.cvBusy=1;o.path=routeH(st,o.pos,add(z.p,[(o.i%8)*.5-1.7,((o.i/8|0)%4)*.5-1]));o.clook=null})}}
  const up=st.ops.filter(o=>o.alive);if(st.escBoard&&(up.every(nearLZ)||st.t-st.escBoard>30)||st.t-st.rescueOn>120){st.saved=up.filter(nearLZ).length;st.savedOrig=st.orig.filter(o=>o.alive&&nearLZ(o)).length;st.recovered=st.orig.filter(o=>!o.alive&&nearLZ(o)).length;finish(st,'defense')}}
// 撤収：全部クリアしたら、区域ごとに集結地点の組が来た道（通路の入口）を押さえ、その手前で押さえている組がいるのを確かめてから、外側の組から順にスタート地点へ戻る。生きている全員が戻ったら終わり
// ---------- タクティカルリンク（もと「戦術上の木」） ----------
// 上下関係ではなく、押さえている場所でつながる木。根元はスタート地点、通路を押さえる組が幹、そこから部屋に入る組が枝葉。
// 各組は自分の根元を持ち、根元が確保されている間だけ先へ進む。根元が崩れたら、止まる、別の確保済みの根元に付け替える、下がる。
// 位置で組むタクティカルリンク（試し、st.cfg.geo）：スタート時の分隊にこだわらず、今いる場所の近くで、自分よりスタート地点に近い所を押さえている組を根元にする。見つからなければ一番近いスタート地点
function geoOn(st){return !st.L.defense&&!st.affMode&&(!!(st.cfg&&st.cfg.geo)||typeof global!=='undefined'&&!!global.GEO)}
function ctrOf(t){const a=alv(t);return a.length?[a.reduce((s,o)=>s+o.pos[0],0)/a.length,a.reduce((s,o)=>s+o.pos[1],0)/a.length]:null}
function nearStart(st,p){const R=st.L.rally||[];let b=null,bd=1e9;for(const r of R){const d=len(sub(r.p,p));if(d<bd){bd=d;b=r}}return b}
function geoDepth(st,p){const r=nearStart(st,p);return r?pathLen(st,p,r.p):0}
const ANCHOR=['hold','post','lock','waitClear'];
function geoRoot(st,tm){if(['reserve','torally','rearsec','lock','home','cvback'].includes(tm.phase))return'start';const c=ctrOf(tm);if(!c)return'start';
  st.geo=st.geo||{};const g=st.geo[tm.i!=null?tm.i:st.teams.indexOf(tm)];if(g&&st.t<g.t)return g.r;
  const dT=geoDepth(st,c);let best='start',bc=Math.min(26,dT);
  for(const A of st.teams){if(A===tm||A.escort||!ANCHOR.includes(A.phase)||!alv(A).length)continue;if(A.role!=='security'&&A.k<A.plan.length&&A.phase!=='waitClear')continue;const ca=ctrOf(A);const dA=geoDepth(st,ca);if(dA>dT-2)continue;const c2=pathLen(st,c,ca);if(c2<bc){bc=c2;best=A}}
  st.geo[tm.i!=null?tm.i:st.teams.indexOf(tm)]={t:st.t+1,r:best};return best}
function rootOf(st,tm){if(geoOn(st))return geoRoot(st,tm);if(st.L.defense||tm.role==='security'||['reserve','torally','rearsec','lock','home','cvback'].includes(tm.phase))return'start';
  const sec=st.teams.filter(t=>t.role==='security'&&!t.escort&&t.blk===tm.blk);if(sec.length)return sec.find(t=>alv(t).length)||sec[0];
  const it=tm.plan[tm.k]||tm.plan[tm.plan.length-1];if(it&&it.after){const h=st.teams.find(t=>t!==tm&&alv(t).length&&t.plan.some(x=>x.bound===it.after||x.door&&st.L.doors[x.door]&&st.L.doors[x.door].to===it.after));if(h)return h;
    const h2=st.teams.find(t=>t!==tm&&t.plan.some(x=>x.bound===it.after||x.door&&st.L.doors[x.door]&&st.L.doors[x.door].to===it.after));if(h2)return h2}
  return'start'}
function rootOK(st,tm){const r=rootOf(st,tm);if(r==='start')return true;if(!alv(r).length)return false;if(geoOn(st)&&r.role!=='security')return ANCHOR.includes(r.phase);if(r.role==='security'){if(r.phase==='casevac'&&r.cv&&r.cv.ret&&r.cv.ret.length&&[r.cv.a,r.cv.b].filter(Boolean).every((o,i)=>len(sub(o.pos,r.cv.ret[i]))<6))return true;return r.phase==='hold'||r.phase==='lock'}return true}
function startPt(st,tm){if(geoOn(st)){const c=ctrOf(tm),r=c&&nearStart(st,c);if(r)return r.p}const R=(st.L.rally||[]).find(r=>r.blk===tm.blk)||(st.L.rally||[])[0];if(st.L.defense)return st.L.box;if(R)return R.p;const h=tm.ops.map(o=>o.home).filter(Boolean);return h.length?[h.reduce((a,p)=>a+p[0],0)/h.length,h.reduce((a,p)=>a+p[1],0)/h.length]:[0,0]}
// 中隊の根元：スタート地点（分隊の根元）が2つ以上あるとき、その少し後ろの1点
function coPt(st){const R=(st.L.rally||[]);if(R.length<2)return null;const cx=R.reduce((a,r)=>a+r.p[0],0)/R.length,cy=R.reduce((a,r)=>a+r.p[1],0)/R.length;const W=st.L.W,H=st.L.H;const dy=cy>H/2?1:-1;return[cx,Math.max(.5,Math.min(H-.5,cy+dy*2.5))]}
// タクティカルリンクの線：チェーンの根元（つなぎ先）から順番に、上の隊員と下の隊員
function cxSegs(st){const out=[];for(const X of st.cxs||[]){if(X.status==='COLLAPSED')continue;const A=cxAnchor(X);
  if(X.phase==='task5'&&X.task5){const T=X.task5.anchor;for(const u of X.task5.units)if(u.alive){const r=cxUp(st,u,T.alive?T:null,T.alive?T.pos:A);out.push({X,up:r.up,p:r.p,lo:u,re:r.re})}if(T.alive){const r=cxUp(st,T,null,A);out.push({X,up:r.up,p:r.p,lo:T,re:r.re})}continue}
  const c=X.chain;if(!c||['bound','hold','held','waitAfter'].includes(X.phase)){const U=cxNN(A,cxAvail(X));U.forEach((u,i)=>{const r=cxUp(st,u,i?U[i-1]:null,i?U[i-1].pos:A);out.push({X,up:r.up,p:r.p,lo:u,re:r.re})});continue}
  const ns=c.nodes.filter(n=>n.unit&&n.unit.alive).sort((a,b)=>a.order-b.order);ns.forEach((n,i)=>{const r=cxUp(st,n.unit,i?ns[i-1].unit:null,i?ns[i-1].unit.pos:A);out.push({X,up:r.up,p:r.p,lo:n.unit,re:r.re})})}return out}
// 離れていて、ほかのリンクと交差したリンクは切れる。切れたら、その下の隊員はすぐ近くの別のリンクの隊員につながり直す（神宮さんの決まり 12/21）。
// 役と担当はそのまま（組み直しても近い者同士なので、たいてい同じ構成になる）。
function cxUp(st,o,up,p){const v=o.linkUp;if(v&&v.alive&&!v.cxCas&&len(sub(v.pos,o.pos))<((typeof global!=='undefined'&&global.LMAX)||10)*1.3)return{up:v,p:v.pos,re:true};if(v)o.linkUp=null;return{up,p}}
function cxLinkCut(st){if((typeof global!=='undefined'&&global.NOCUT)||st.cxs.length<2||st.goT==null||st.t<(st.cutT||0))return;st.cutT=st.t+.5;const LMAX=(typeof global!=='undefined'&&global.LMAX)||10;
  const S=cxSegs(st),X2=(a,b,c,d)=>cr(c,d,a)*cr(c,d,b)<0&&cr(a,b,c)*cr(a,b,d)<0;const par=new Map();for(const z of S)par.set(z.lo,z.up);
  const cyc=(m,v)=>{let q=v,k=0;while(q&&k++<64){if(q===m)return true;q=par.get(q)}return false};
  for(const a of S){const la=len(sub(a.lo.pos,a.p));if(la<LMAX||a.re)continue;const hit=S.find(b=>b.X!==a.X&&X2(a.p,a.lo.pos,b.p,b.lo.pos));if(!hit)continue;
    const m=a.lo;let best=null;for(const Y of st.cxs){if(Y===a.X||Y.status==='COLLAPSED')continue;for(const v of cxAvail(Y)){if(v===m||cyc(m,v))continue;const d=len(sub(v.pos,m.pos));if(d<LMAX&&d<la&&(!best||d<best.d))best={v,Y,d}}}
    if(!best)continue;m.linkUp=best.v;par.set(m,best.v);st.flags.tcut=(st.flags.tcut||0)+1;if(st.t>=(m.cutLogT||0)){m.cutLogT=st.t+10;log(st,m.name+'のリンクが切れた（'+Math.round(la)+'m離れて、'+hit.X.name+'の線と交差）。'+m.name+'は近くの'+best.Y.name+'の'+best.v.name+'につながり直す','info')}}}
/* 建物の左右に分かれたら、そのリンクは分断する（神宮さんの指示 2026-12-26）。上の隊員との間に建物があり、回り込む道のりがまっすぐの距離よりずっと長いとき。
   分断された下の隊員は、上から見てもらえないので、1人で二役を持って死角をこまめに見る。また見通せる近さで会ったら、リンクをつなぎ直す */
function cxSplit(st){if(typeof global!=='undefined'&&global.OLDSPLIT)return;if(st.goT==null||st.t<(st.splT||0))return;st.splT=st.t+.3;const LMAX=(typeof global!=='undefined'&&global.LMAX)||10;
  for(const z of cxSegs(st)){const o=z.lo;if(!z.up||!z.up.alive){o.lsp=null;continue}const a=o.pos,b=z.up.pos,d=len(sub(a,b));o.lsp=o.lsp&&o.lsp.up===z.up?o.lsp:{up:z.up,on:false,since:null};const L=o.lsp;
    if(!L.on){const apart=d>2.5&&!los(st.L.wg,a,b)&&pathLen(st,a,b)>1.8*d+4;if(apart){if(L.since==null)L.since=st.t;else if(st.t-L.since>1){L.on=true;L.since=null;st.flags.split=(st.flags.split||0)+1;log(st,o.name+'と'+z.up.name+'は建物の左右に分かれたので、間のリンクは分断する','info')}}else L.since=null}
    else{o.cxSolo=Math.max(o.cxSolo||0,st.t+.6);const met=d<LMAX&&los(st.L.wg,a,b);if(met){if(L.since==null)L.since=st.t;else if(st.t-L.since>.6){L.on=false;L.since=null;st.flags.rejoin=(st.flags.rejoin||0)+1;log(st,o.name+'と'+z.up.name+'がまた会ったので、リンクをつなぎ直す','good');const X=st.cxs.find(Y=>Y.units.includes(o));if(X)X.rejoinNeed=1}}else L.since=null}}}
function coEdges(st){const c=coPt(st);return c?(st.L.rally||[]).map(r=>({from:r.p,to:c,ok:true,start:true,trunk:true,co:true})):[]}
// 所属リンク：スタート時の分隊（所属）で、その分隊のスタート地点へ引いた線。タクティカルリンクと見比べる用
function affOf(st){const out=[];for(const t of st.teams){if(t.escort)continue;const c=ctrOf(t);if(!c)continue;const R=(st.L.rally||[]).find(r=>r.blk===t.blk)||(st.L.rally||[])[0];if(!R)continue;out.push({from:c,to:R.p})}return out.concat(coEdges(st))}
function treeOf(st){if(st.cxOn)return cxTree(st);const out=[],ctr=t=>{const a=alv(t);return a.length?[a.reduce((s,o)=>s+o.pos[0],0)/a.length,a.reduce((s,o)=>s+o.pos[1],0)/a.length]:null};
  for(const t of st.teams){if(t.escort)continue;const c=ctr(t);if(!c)continue;const r=rootOf(st,t),rc=r==='start'?startPt(st,t):ctr(r)||startPt(st,t);out.push({from:c,to:rc,ok:rootOK(st,t),start:r==='start',trunk:t.role==='security'})}return out.concat(coEdges(st))}
// 幹（通路の組）が全滅したら、予備の組を新しい幹に付け替える
function treeRepair(st){if(st.L.defense||st.t<(st.trNext||0))return;st.trNext=st.t+1;
  for(const t of st.teams){if(t.role!=='security'||t.escort||alv(t).length||t.replaced||!t.posts)continue;const rv=st.teams.filter(x=>x.blk===t.blk&&x.phase==='reserve'&&alv(x).length===x.ops.length&&alv(x).every(o=>o.hp===2));if(!rv.length)continue;
    const n=rv[0];t.replaced=1;n.role='security';n.posts=t.posts;toPosts(st,n,t.posts);t.role='clear';log(st,n.ops[0].name.replace(/[αβ]/,'')+'組が倒れた幹（通路の組）の代わりに通路を押さえる。先の組の根元が戻る','info');coach(st,'根元が崩れたら、まず根元を立て直せ。先の組はそれまで動くな')}
  // 根元を待つ組：根元が戻れば進み、戻らなければ下がる
  for(const t of st.teams){if(t.phase!=='waitRoot')continue;const a=alv(t);if(!a.length)continue;if(rootOK(st,t)){log(st,t.ops[0].name.replace(/[αβ]/,'')+'組の根元が確保された。前進を再開','info');t.phase='wait';t.waitT=st.t+.3;continue}
    if(st.t-t.wrT0>14){log(st,t.ops[0].name.replace(/[αβ]/,'')+'組は根元が戻らないので、集結地点まで下がる','bad');t.handoff=(t.plan.slice(t.k)).filter(x=>x.door);t.plan=t.plan.slice(0,t.k);t.relieved=true;if(rallyOf(st,t))goRally(st,t);else if(t.door){assignHold(st,t);t.phase='clear'}else{t.phase='hold';alv(t).forEach(o=>{o.state='hold';o.path=[]})}}}}
function withdraw(st){const R=st.L.rally;if(!st.wd){const near=o=>R.some(r=>len(sub(o.pos,r.p))<7);st.mt=st.mt||{fs:0,n:0};st.mt.rootRes=st.ops.filter(o=>o.alive&&o.hp===2&&near(o)&&['reserve','torally'].includes(o.team.phase)).length;st.mt.rootHurt=st.ops.filter(o=>(!o.alive||o.hp<2)&&near(o)).length;st.mt.hurtAll=st.ops.filter(o=>!o.alive||o.hp<2).length;st.wd={t:st.t,lock:{}};log(st,'全部クリア。手前を押さえながら、外側の組から順にスタート地点へ引き上げる','info');coach(st,'引き上げも型どおりに。手前で誰かが押さえてから、外側の組が下がれ')}
  const W=st.wd,home=o=>len(sub(o.pos,o.home))<1.2;
  for(const r of R){const T=st.teams.filter(t=>t.blk===r.blk&&alv(t).length);if(!T.length)continue;
    // 手前で押さえる組：集結地点にいる組（いなければ一番近い組）
    let lk=W.lock[r.blk];if(!lk||!alv(lk).length){lk=T.find(t=>t.phase==='reserve')||T.reduce((b,t)=>!b||pathLen(st,alv(t)[0].pos,r.p)<pathLen(st,alv(b)[0].pos,r.p)?t:b,null);W.lock[r.blk]=lk;
      lk.phase='lock';alv(lk).forEach((o,j)=>{o.state='cmove';o.csp=1.6;o.path=routeH(st,o.pos,add(r.p,mul(r.side||[.8,0],j)));o.clook=j===0?(r.front||r.p).slice():(r.rear||r.p).slice()});say(st,alv(lk)[0],['手前は押さえた、下がってこい','ここで押さえる、戻れ'])}
    const locked=alv(lk).every(o=>o.state==='cwait');
    const leavesOut=T.some(x=>x!==lk&&x.role!=='security'&&!alv(x).every(home));
    for(const t of T){if(t===lk||t.phase==='home'||t.phase==='casevac')continue;if(!locked)continue;if(t.role==='security'&&leavesOut)continue;t.phase='home';alv(t).forEach(o=>{o.state='cmove';o.csp=1.6;o.cvBusy=1;o.path=routeH(st,o.pos,o.home);o.clook=null});
      say(st,alv(t)[0],t.role==='security'?['手前が押さえた、通路を離れる','通路から下がる']:['戻るぞ','スタート地点へ下がる']);log(st,t.ops[0].name.replace(/[αβ]/,'')+'組が'+(t.role==='security'?'通路を離れて':'')+'スタート地点へ下がる','info')}
    // 途中で手当てなどで止まった隊員は、もう一度スタート地点へ向かわせる
    for(const t of T)if(t.phase==='home')for(const o of alv(t))if(!home(o)&&o.state!=='cmove'&&!o.cvBusy2){o.state='cmove';o.csp=1.6;o.path=routeH(st,o.pos,o.home);o.clook=null}
    // ほかの組が全員戻ったら、押さえていた組も戻る
    if(T.every(t=>t===lk||alv(t).every(o=>home(o)||o.state==='cwait'&&t.phase==='home'))&&lk.phase==='lock'&&locked){lk.phase='home';alv(lk).forEach(o=>{o.state='cmove';o.csp=1.6;o.path=routeH(st,o.pos,o.home);o.clook=null});say(st,alv(lk)[0],['全員戻った、こっちも下がる'])}}
  const up=st.ops.filter(o=>o.alive);if(up.every(home)){log(st,'生きている全員がスタート地点に戻った','good');return true}
  return st.t-W.t>150}
function contract(st){if(st.contracted||st.t<(st.ctNext||0))return;st.ctNext=st.t+1;const secs=st.teams.filter(t=>t.role==='security'&&!t.escort);const tot=secs.reduce((a,t)=>a+t.ops.length,0),up=secs.reduce((a,t)=>a+alv(t).length,0);
  if(up>tot*.5)return;st.contracted=1;const C=st.L.box;log(st,'外周が半分を割った。輪を縮めて墜落機の周りで守る','bad');coach(st,'人が減ったら輪を縮めろ。間が空いた外周より、ヘリを背にした小さな輪のほうが持つ');
  for(const t of secs){if(!t.posts)continue;t.posts=t.posts.map(P=>{const v=sub(P.p,C),L=len(v)||1,r=Math.min(L,4.6);return{p:add(C,mul(v,r/L)),look:P.look}});if(['hold','post'].includes(t.phase)&&alv(t).length)toPosts(st,t,t.posts)}}
function sallyAI(st){if(!(typeof global!=='undefined'&&global.SALLY))return;if(st.t<(st.syNext||0))return;st.syNext=st.t+.5;const C=st.L.box,secs=st.teams.filter(t=>t.role==='security'&&!t.escort);if(st.contracted||st.rescueT!=null&&st.rescueT-st.t<90)return;
  for(const tm of secs){const a=alv(tm);
    if(tm.phase==='sally'){const pc=tm.sy.p,near=st.en.filter(e=>e.alive&&len(sub(e.pos,pc))<14),vis=near.filter(e=>e.seenBy);
      const bad=a.length<tm.ops.length||a.some(o=>o.hp<2||o.ammo<100)||near.length>=4,done=!vis.length&&st.t-tm.sy.t0>3||st.t-tm.sy.t0>14;
      if(bad||done){tm.phase='syback';a.forEach((o,j)=>{const P=tm.posts[j%tm.posts.length];o.state='cmove';o.csp=1.8;o.path=routeH(st,o.pos,P.p);o.clook=P.look});say(st,a[0],bad?['下がるぞ、多すぎる！','戻れ、戻れ！']:['押し返した、戻る','よし、元の位置へ']);log(st,tm.ops[0].name.replace(/[αβ]/,'')+'組が'+(bad?'押し返せずに':'押し返して')+'元の位置へ戻る',bad?'bad':'good')}
      continue}
    if(tm.phase==='syback'){if(a.every(o=>o.state==='cwait')){a.forEach((o,j)=>{o.state='hold';o.holdLook=tm.posts[j%tm.posts.length].look});tm.phase='hold'}continue}
    if(tm.rguard||!tm.posts||tm.posts.length<2||tm.phase!=='hold'||a.length!==tm.ops.length||a.some(o=>o.hp<2||o.ammo<150||o.state!=='hold')||secs.filter(t=>t.phase==='sally').length>=2)continue;
    const pc=[(tm.posts[0].p[0]+tm.posts[1].p[0])/2,(tm.posts[0].p[1]+tm.posts[1].p[1])/2],out=sub(pc,C),ol=len(out)||1,u=[out[0]/ol,out[1]/ol];
    const front=st.en.filter(e=>e.alive&&e.seenBy&&len(sub(e.pos,pc))<22&&inCone(ang(u),sub(e.pos,pc),40*D2R));if(!front.length||front.length>2)continue;
    const tgt=front.reduce((b,e)=>!b||len(sub(e.pos,pc))<len(sub(b.pos,pc))?e:b,null),dd=len(sub(tgt.pos,pc));if(dd<9)continue;
    if(st.en.filter(e=>e.alive&&len(sub(e.pos,tgt.pos))<12).length>2)continue;
    // 両隣が健在か（出た組の後ろと横を見てもらう）
    const nb=secs.filter(t=>t!==tm&&t.posts&&len(sub(t.posts[0].p,pc))<7.5);if(nb.length<2||nb.some(t=>alv(t).length<t.ops.length||t.phase!=='hold'))continue;
    const go=Math.min(6,dd-6),dst=add(pc,mul(u,go));tm.phase='sally';tm.sy={p:tgt.pos.slice(),t0:st.t};
    a.forEach((o,j)=>{o.state='cmove';o.csp=1.5;o.path=routeH(st,o.pos,add(dst,mul([-u[1],u[0]],j?1:-1)));o.clook=tgt.pos.slice()});
    say(st,a[0],['前の2人だけだ、押し返すぞ','打って出る、続け']);say(st,a[1],['了解、行く']);nb.forEach(t=>say(st,alv(t)[0],['横は見てる、行け']));
    log(st,tm.ops[0].name.replace(/[αβ]/,'')+'組が、前の少数の敵を押し返しに打って出る（両隣が援護）','info');if(!st.flags.sallyCoach){st.flags.sallyCoach=1;coach(st,'籠城だけが手じゃない。少数で弱い所は打って出て押し返し、すぐ戻れ')}
    st.flags.sally=(st.flags.sally||0)+1}}
function dispatchCas(st){if(global_NOCAS()||st.teams.length<2||st.t<(st.cvNext||0))return;st.cvNext=st.t+1;const allClear=!st.en.some(e=>e.alive);
  const restPh=t=>t.phase==='reserve'||t.role!=='security'&&['hold','rearsec'].includes(t.phase)&&(allClear||t.phase==='rearsec')||allClear&&t.role==='security'&&t.phase==='hold';
  for(const c of st.ops){if(!casOK(st,c))continue;c.casT=c.casT||st.t;let best=null,bc=1e9;
    // 0) 相棒が無傷で手が空いていれば、まず相棒が担いで戻る
    {const m=c.mate;const busyPh=['move','stacked','go','inside','wait','waitRoot','waitClear','bound','waitRelief','casevac'];
     // 見張りを続けている組でも、周りに敵の気配がなければ相棒の手当てに行く（すぐそばならその場で。離れているなら、先に頼っている組がいないときだけ）
     const shotAt=c.hitBy&&c.hitBy.alive&&los(st.L.wg,c.pos,c.hitBy.pos)||st.t-(c.hitT||-99)<6;const holdOK=m&&!shotAt&&m.team.phase==='hold'&&!(typeof global!=='undefined'&&global.NOHOLDCAS)&&!threatNear(st,c.pos)&&!threatNear(st,m.pos)&&(len(sub(m.pos,c.pos))<6||!st.teams.some(u=>u!==m.team&&alv(u).length&&busyPh.includes(u.phase)&&rootOf(st,u)===m.team));
     if(m&&m.alive&&m.hp===2&&!m.cvBusy&&(restPh(m.team)||holdOK)&&pathLen(st,m.pos,c.pos)<1e8){startCas(st,m.team,c,m,null);continue}}
    // 1) 無傷の組（予備が先、敵がいなくなれば見張りや後方警戒の組も）
    for(const t of st.teams){if(!restPh(t)||t.phase!=='reserve'&&!allClear||alv(t).length!==t.ops.length||!t.ops.every(o=>o.hp===2))continue;if(t===c.team&&c.alive)continue;const c2=pathLen(st,t.ops[0].pos,c.pos)*(t.blk===c.team.blk?1:1.2);if(c2<bc){bc=c2;best=[t,t.ops[0],t.ops[1]]}}
    // 1.5) 通路や見張りを押さえている組でも、その先に頼っている組がもういなくて、周りに敵の気配がなければ回収に出る
    if(!best&&!(typeof global!=='undefined'&&global.NOHOLDCAS)&&st.t-c.casT>3)for(const t of st.teams){if(t.phase!=='hold'||t.escort||t.radio||alv(t).length!==t.ops.length||!t.ops.every(o=>o.hp===2)||t===c.team&&c.alive)continue;
      const busyPh=['move','stacked','go','inside','wait','waitRoot','waitClear','bound','waitRelief','casevac'];if(st.teams.some(u=>u!==t&&alv(u).length&&busyPh.includes(u.phase)&&rootOf(st,u)===t))continue;
      if(t.ops.some(o=>threatNear(st,o.pos))||threatNear(st,c.pos)||c.hitBy&&c.hitBy.alive&&los(st.L.wg,c.pos,c.hitBy.pos)||st.t-(c.hitT||-99)<6)continue;const c2=pathLen(st,t.ops[0].pos,c.pos)*1.1;if(c2<bc){bc=c2;best=[t,t.ops[0],t.ops[1]];best.hold=1}}
    if(best&&best.hold&&!st.flags.holdCasCoach){st.flags.holdCasCoach=1;coach(st,'先がもう片づいたなら、押さえていた組も回収に出ていい。周りの気配だけは確かめろ')}
    // 2) 無傷の組がいなければ、手の空いた無傷の隊員が1人で行く（相棒の手当てを含む）
    if(!best&&(allClear||st.t-c.casT>4))for(const t of st.teams){if(!restPh(t))continue;for(const o of t.ops){if(!o.alive||o.hp<2||o===c||o.cvBusy)continue;const c2=pathLen(st,o.pos,c.pos)*1.3*(t===c.team?.7:1);if(c2<bc){bc=c2;best=[t,o,null]}}}
    if(!best||bc>=1e8)continue;startCas(st,best[0],c,best[1],best[2])}}
function startCas(st,tm,c,a,b){c.cvBy=tm;const prev=tm.phase;tm.phase='casevac';tm.cv={c,a,b,prev,step:'go',t0:st.t,ret:[a,b].filter(Boolean).map(o=>o.pos.slice())};a.cvBusy=1;if(b)b.cvBusy=1;const th=threatLook(st,c.pos),fast=!st.en.some(e=>e.alive)?2.1:1.6;
  a.state='cmove';a.path=routeH(st,a.pos,c.pos);a.csp=fast;a.clook=null;
  if(b){b.state='cmove';const pth=route(st,b.pos,c.pos);const stop=pth.length>1?pth[pth.length-2]:b.pos;b.path=routeH(st,b.pos,add(c.pos,mul(sub(stop,c.pos),Math.min(1,1.3/(len(sub(stop,c.pos))||1)))));b.csp=fast;b.clook=th||c.pos.slice()}
  const mate=c.team===tm;say(st,a,mate?['今行く、じっとしてろ','手当てする、待ってろ']:c.alive?['負傷者のところへ行く','手当てに向かう']:[c.name+'を回収する','負傷者を拾いに行く']);if(b)say(st,b,['援護する、行け','周りは見てる']);
  log(st,(b?a.name.replace(/[αβ]/,'')+'組が':a.name+'が')+(prev==='reserve'?'予備から':'')+c.name+'の'+(mate?'手当てに向かう':'回収に向かう'),'info');if(!st.flags.casCoach){st.flags.casCoach=1;coach(st,b?'負傷者の回収はいい判断だ。1人が運び、1人は警戒を切らすな':'手の空いた者が手当てに行くのはいい。周りの確認だけは忘れるな')}}
function casTeam(st,tm){const alive=alv(tm);if(!alive.length&&tm.phase!=='casevac')return;if(tm.phase==='casevac')casevac(st,tm,alive);
  if(tm.phase==='cvback'&&alive.every(o=>o.state!=='move')){tm.phase=tm.cvPrev||'reserve';if(tm.phase==='reserve')say(st,alive[0],['予備に戻った','元の位置についた'])}}
function endCas(st,tm,ok){const v=tm.cv,c=v&&v.c;if(c&&!ok)c.cvBy=null;tm.cv=null;if(!v){tm.phase='hold';return}const R=[v.a,v.b].filter(Boolean);R.forEach(o=>o.cvBusy=0);
  const rs=R.filter(o=>o.alive);if(!rs.length){tm.phase=v.prev==='reserve'||v.prev==='torally'?'rearsec':v.prev;return}
  if(rs.length<R.length||rs.some(o=>o.hp<2)){tm.phase='rearsec';rs.forEach(o=>{o.state='hold';o.path=[]});return}
  tm.phase='cvback';tm.cvPrev=v.prev==='torally'?'reserve':v.prev;R.forEach((o,j)=>{o.state='move';o.path=routeH(st,o.pos,v.ret[j])})}
function casevac(st,tm,alive){const v=tm.cv;if(!v)return endCas(st,tm,false);const c=v.c,a=v.a,b=v.b;
  if(!a.alive||b&&!b.alive||a.hp<2||b&&b.hp<2){log(st,'回収に出た隊員が撃たれた。回収を中止して下がる','bad');const s=[a,b].find(o=>o&&o.alive);if(s)say(st,s,['回収中止、下がる！']);return endCas(st,tm,false)}
  if(st.t-v.t0>75){c.cvDone=true;c.dragged=false;log(st,c.name+'の回収をあきらめた（たどり着けない）','bad');return endCas(st,tm,false)}
  const cover=()=>b||null,lookOut=p=>{if(b)b.clook=p};
  if(v.step==='go'){if(a.state==='cwait'&&(!b||b.state==='cwait'||st.t-v.t0>12)){
      if(casSafe(st,c)){v.step='treat';v.T=st.t+(c.alive?CAS_T.hurt:CAS_T.down);a.clook=c.pos.slice();say(st,a,c.alive?['ここで手当てする','止血するぞ']:['ここで処置する、周りを頼む','止血する']);if(c.alive){c.state='hold';c.path=[]}
        lookOut(threatLook(st,c.pos)||(b&&b.clook));log(st,'その場は安全なので、'+c.name+'をその場で処置','info')}
      else{const ccp=casCCP(st,c);if(!ccp||len(sub(ccp,c.pos))>30){v.step='treat';v.T=st.t+CAS_T.down}else{v.step='drag';v.from=c.pos.slice();a.state='cmove';a.csp=c.alive?1.3:.9;a.path=routeH(st,a.pos,ccp);a.clook=null;c.dragged=!c.alive;
        if(c.alive){c.state='move';c.path=routeH(st,c.pos,add(ccp,[.5,.5]))}
        if(b){b.state='cmove';b.csp=a.csp;b.path=routeH(st,b.pos,add(ccp,mul(sub(v.from,ccp),.9/(len(sub(v.from,ccp))||1))));b.clook=v.from}
        say(st,a,c.alive?['ここは危ない、下がるぞ','後ろまで下がる']:['引っ張るぞ、後ろまで下げる','つかまれ、下げる']);if(b)say(st,b,['後ろは任せろ、撃ってきたら返す','援護する']);log(st,c.name+'の周りがまだ危ないので、後方まで連れて下がる','info');if(!st.flags.dragCoach){st.flags.dragCoach=1;coach(st,'撃ってきた敵が残っている所で手当てするな。まず下げてから処置だ')}}}}}
  else if(v.step==='drag'){if(!c.alive){const dv=a.path[0]?sub(a.path[0],a.pos):[1,0],L=len(dv)||1;c.pos=carryPos(st,a,c,sub(a.pos,mul(dv,.55/L)))}
    if(a.state==='cwait'&&(c.alive?c.state!=='move':true)){v.step='treat';v.T=st.t+(c.alive?CAS_T.hurt:CAS_T.down);a.clook=c.pos.slice();lookOut(v.from);say(st,a,['ここで処置する','止血を始める']);if(c.alive){c.state='hold';c.path=[]}}}
  else if(v.step==='treat'){if(st.t>=v.T){c.cvDone=true;c.treated=true;c.cvBy=null;c.dragged=false;st.flags.treated=(st.flags.treated||0)+1;
      say(st,a,c.alive?['手当て終わり、後ろを見張ってくれ','処置完了']:['処置完了、容体は安定','止血できた']);if(c.alive){c.state='hold';c.holdLook=v.from||c.holdLook;say(st,c,['助かった、後ろは見る','すまん、後方警戒に回る'])}
      const wasDown=!c.alive;if(wasDown&&!c.revived&&st.L.defense&&!(typeof global!=='undefined'&&global.OLDREVIVE))revive(st,c,v.from);/* 古いペアの形では、持ち直した隊員の戻り先がなく作戦が終わらないことがあったので、防衛訓練だけで使う */log(st,c.name+'の処置が終わった'+(!wasDown?'（後方警戒に戻る）':c.alive?'（負傷者として後方警戒に戻る）':'（容体は安定、戦線には戻らない）'),'good');ev(st,a,'treated');endCas(st,tm,true)}}}
// 負傷者や倒れた相棒がいる組は、予備に交代を頼む。交代までは今いる所で警戒を続ける
function requestRelief(st,tm){const a=alv(tm);if(tm.phase!=='waitRelief'){tm.phase='waitRelief';tm.wrT=st.t;const nx=tm.plan[tm.k],look=nx.door?st.L.doors[nx.door].c:(nx.look||nx.pts&&nx.pts[0]);
    a.forEach((o,j)=>{o.state='hold';o.path=[];o.holdLook=j===0?look:(tm.door&&!tm.door.pseudo?tm.door.c:look)});say(st,a[0],[a.length<tm.ops.length?'相棒がやられた、交代を頼む':'負傷者あり、応援を頼む']);log(st,tm.ops[0].name.replace(/[αβ]/,'')+'組が予備に交代を頼み、その場で警戒を続ける','info')}
  // 交代に出す組：無傷の組のうち、確保済みの道を通って一番早く着ける組（予備・集結に向かう途中の組。見張りの組は、ずっと近いときだけ）
  let rv=null,bestC=1e9;for(const t of st.teams){if(t===tm||t.role==='security'||alv(t).length!==t.ops.length||!alv(t).every(o=>o.hp===2))continue;
    const fin=t.k>=t.plan.length,isRes=t.phase==='reserve'||t.phase==='torally',isPost=t.phase==='hold'&&fin&&t.plan.length&&t.plan[t.plan.length-1].posts;if(!isRes&&!isPost)continue;
    const c=pathLen(st,alv(t)[0].pos,a[0].pos)*(isPost?2.5:1)*(t.blk===tm.blk?1:1.15);if(c<bestC){bestC=c;rv=t}}
  if(rv&&bestC>=1e8)rv=null;
  // 4人・8人の棟：通路を押さえている組が一番近い交代要員。入れ替わりで、負傷した組が通路を押さえる
  for(const t of st.teams){if(t===tm||t.role!=='security'||t.blk!==tm.blk||t.phase!=='hold'||alv(t).length!==t.ops.length||!alv(t).every(o=>o.hp===2))continue;
    const c=pathLen(st,alv(t)[0].pos,a[0].pos)*.6;if(c<bestC&&c<1e8){
      const posts=t.posts;t.role='clear';t.posts=null;t.plan=tm.plan.slice(tm.k);t.k=0;t.relief=tm;tm.plan=tm.plan.slice(0,tm.k);tm.relieved=true;tm.role='security';tm.posts=posts;
      say(st,alv(t)[0],['通路はそっちに任せる、俺たちが入る','交代だ、通路を頼む']);say(st,a[0],['了解、通路を押さえる','通路は任せろ']);
      log(st,alv(t)[0].name.replace(/[αβ]/,'')+'組が通路の見張りから突入に回り、'+tm.ops[0].name.replace(/[αβ]/,'')+'組が入れ替わりで通路を押さえる','good');
      if(!st.flags.swapCoach){st.flags.swapCoach=1;coach(st,'いい入れ替えだ。一番近い通路の組が入り、傷ついた組は通路の守りに回る')}
      nextItem(st,t);toPosts(st,tm,posts);return}}
  if(rv){rv.blk=tm.blk;rv.role='clear';rv.plan=tm.plan.slice(tm.k);rv.k=0;rv.relief=tm;tm.plan=tm.plan.slice(0,tm.k);tm.relieved=true;const rl=rallyOf(st,tm);
    say(st,alv(rv)[0],['交代に入る','あとは任せろ']);log(st,alv(rv)[0].name.replace(/[αβ]/,'')+'組が交代に入り、'+tm.ops[0].name.replace(/[αβ]/,'')+'組の残りを引き継ぐ','good');coach(st,'交代の判断はいい。疲れた組に無理をさせず、元気な組で続けろ');
    nextItem(st,rv);if(rl&&!(typeof global!=='undefined'&&global.NOROT)){goRally(st,tm);tm.fb=1;say(st,a[0],['了解、根元へ下がる','後ろへ下がって見張る'])}else{tm.phase='rearsec';const back=rl?rl.rear:null;a.forEach((o,j)=>{o.state='hold';o.holdLook=j===0&&back?back:o.holdLook});say(st,a[0],['了解、後方を見張る','後ろは任せろ'])}return}
  // 予備がまだいない／来ないときは、しばらく待ってから自分たちで続ける
  const busy=st.teams.some(t=>t!==tm&&t.blk===tm.blk&&alv(t).length&&!['reserve','hold','rearsec','post','waitRelief'].includes(t.phase)&&t.role!=='security');
  if(st.t-tm.wrT>(busy?40:15)){tm.relieved=true;log(st,tm.ops[0].name.replace(/[αβ]/,'')+'組は交代が来ないので、そのまま続ける','bad');say(st,a[0],['交代は来ない、行くぞ','このまま続ける']);tm.phase='wait';tm.waitT=st.t}}
function stackLat(st,d){const fr=st.L.rooms[d.from];if(!fr)return .9;return Math.max(.3,Math.min(.9,extent(fr.r,d.c,d.l)-.3,extent(fr.r,d.c,mul(d.l,-1))-.3))}
// 開けた場所の交互前進：1人が次の遮蔽物まで走り、もう1人は止まって前を援護する
function startBound(st,tm,it){tm.phase='bound';tm.bi=0;tm.bit=it;const P=it.pts,a=P[P.length-1],b=P.length>1?P[P.length-2]:tm.ops[0].pos,n=(()=>{const v=sub(it.look||a,b),L=len(v)||1;return[v[0]/L,v[1]/L]})();
  tm.door={id:it.bound,to:it.bound,c:a.slice(),n,l:[-n[1],n[0]],ext:{'-1':4,'1':4},depth:6,leaf:false,pseudo:true};
  for(const o of tm.ops)if(o.alive){o.state='over';o.path=[];o.overLook=it.look||a}
  log(st,tm.ops[0].name.replace(/[αβ]/,'')+'組が'+st.L.rooms[it.bound].name+'を交互前進で進む','info')}
// 狭い通路のドア（ドアの外側の奥行きが3.2m以下）では、2人ともドアの片側（壁の長い側）に並ぶ
function narrowSide(st,d){if(typeof global!=="undefined"&&global.NOSINGLE)return 0;const L=st.L,q=F(d,-.6,0);let r=null;for(const id in L.rooms)if(!L.rooms[id].open&&inRect(L.rooms[id].r,q)){r=L.rooms[id].r;break}if(!r)r=(L.halls||[]).find(h=>inRect(h,q));if(!r)return 0;
  if(extent(r,d.c,mul(d.n,-1))>3.2)return 0;const eL=extent(r,d.c,mul(d.l,-1)),eR=extent(r,d.c,d.l),lat=stackLat(st,d),s=eR>=eL?1:-1;return Math.max(eL,eR)>=lat+1.1?s:0}
function moveToDoor(st,tm){const d=st.L.doors[tm.plan[tm.k].door];tm.door=d;tm.phase='move';tm.goT=null;const lat=stackLat(st,d);let ns=d.leaf===false?0:narrowSide(st,d);tm.sideKey=null;if(ns&&expOn(st)){const p=pickArm(st,tm,'side:'+d.id,['s','d'],'s');tm.sideKey=['side:'+d.id,p.arm];if(p.arm==='d')ns=0}tm.single=ns;let rank=0;
  for(const o of tm.ops){if(!o.alive)continue;if(o.side0==null)o.side0=o.side;o.side=ns||o.side0;const ext=ns?rank++*(typeof global!=='undefined'&&global.SEXT||.8):0;o.state='move';o.goAt=null;o.late=0;o.lat=lat;o.stackPos=F(d,-.32,o.side*Math.max(.25,lat+ext+(o.S.latD||0)));o.path=routeH(st,o.pos,o.stackPos);o.looks=null}}

// ---------- 合図 ----------
// 合図は棟ごと：その棟の通路の組が位置につき、部屋に入る組がみな並んだら出せる
function readyBlocks(st){const out=[];const bl=[...new Set(st.teams.map(t=>t.blk))];for(const b of bl){const T=st.teams.filter(t=>t.blk===b&&t.ops.some(o=>o.alive));if(T.some(t=>t.role==='security'&&t.phase==='post'))continue;const act=T.filter(t=>t.role!=='security'&&!['hold','clear','waitClear','bound','post','reserve','torally','rearsec','waitRelief'].includes(t.phase));if(act.length&&act.every(t=>t.phase==='stacked'))out.push(b)}return out}
function ready(st){if(st.cxOn)return !!(st.cxs[0]&&st.cxs[0].ready&&st.goT==null);return readyBlocks(st).length>0}
function signal(st){if(st.cxOn){if(st.cxs[0]&&st.cxs[0].ready&&st.goT==null){st.goT=st.t;st.cxs[0].ready=false;log(st,'突入の合図','info');return true}return false}const rb=readyBlocks(st);if(!rb.length)return false;let any=false;for(const tm of st.teams){if(tm.phase!=='stacked'||!rb.includes(tm.blk))continue;any=true;tm.phase='go';tm.goT=st.t;if(st.goT==null)st.goT=st.t;
    const alive=tm.ops.filter(o=>o.alive),a=alive[0],b=alive[1];if(!a)continue;decide(st,tm,a);
    if(b)say(st,b,['準備よし','いつでも','行ける']);log(st,tm.door.id+'ドア：'+(b?b.name+'が肩を叩いて準備よし':'1人で入る'));
    const early=b&&rnd()>a.S.patience;a.state='opening';a.wait=early?.05:.35;a.lead=true;if(b){b.state='ready';b.lead=false;if(tm.door.watch){b.state='watch';say(st,b,'後ろは任せろ');log(st,b.name+'は戸口に残って来た通路を見張り、'+a.name+'が一人で脇へ入る')}}
    if(early&&!tm.door.watch){b.late=.7;st.flags.sync=false;log(st,a.name+'が相方の準備を待たずに動き出した','bad');advise(st,a,'early')}}
  return any}

// 先頭の隊員が、ドアごとに入り方と閃光弾を決める（型どおりの判断。新人はときどき迷う）
function decide(st,tm,a){const d=tm.door,eL=d.ext['-1'],eR=d.ext['1'],R=st.L.rooms[d.to].r,area=(R[2]-R[0])*(R[3]-R[1]);
  let entry,why;
  if(d.leaf===false){entry='hook';why='角は左右に分かれて背中合わせ'}
  else if(Math.min(eL,eR)<1.6){entry='hook';why='片側が狭く、交差すると詰まりやすい'}
  else{entry='cross';why='両側が広く、交差すれば銃を振り回さずに済む'}
  const heard=st.en.some(e=>e.alive&&e.room===d.to&&e.alert)||tm.heard;
  let flash,fwhy;
  if(d.leaf===false){flash=false;fwhy='角の先が長く、光が届かない'}
  else if(heard){flash=true;fwhy='銃声で敵が気づいている'}
  else if(area>=24){flash=true;fwhy='部屋が広い'}
  else{flash=rnd()<.5;fwhy=flash?'念のため':'静かに入って不意を突く'}
  if(a.sk==='rookie'&&rnd()<.25){flash=!flash&&d.leaf!==false;fwhy='新人の判断ミス'}
  if(tm.single){entry='single';why='狭い通路なので片側に並び、先頭が交差、2番手がフック'}
  const ctx=d.id+(heard?'!':'');if(expOn(st)){const ents=tm.single?['single']:d.leaf===false||Math.min(eL,eR)<1.6?['hook']:['hook','cross'],fls=d.leaf===false?[0]:[0,1],arms=[];for(const e of ents)for(const f of fls)arms.push(e+'|'+f);
    const p=pickArm(st,tm,ctx,arms,entry+'|'+(flash?1:0)),[e2,f2]=p.arm.split('|'),ch=e2!==entry||(f2==='1')!==flash;if(ch&&fwhy!=='新人の判断ミス'){entry=e2;flash=f2==='1';why=fwhy='前の回の経験から';}else if(p.n>=3&&fwhy!=='新人の判断ミス')fwhy+='、経験でも同じ';
    const keys=[[ctx,entry+'|'+(flash?1:0)]];if(tm.sideKey)keys.push(tm.sideKey);openEp(st,tm,keys)}
  tm.entry=entry;tm.flash=flash;if(fwhy==='新人の判断ミス')ev(st,a,'badFlash');say(st,a,(entry==='hook'?'フックで':entry==='single'?'片側から、俺が交差':'クロスで')+(flash?'、閃光弾から':'、静かに'));st.flags.flashN=(st.flags.flashN||0)+(flash?1:0);
  log(st,a.name+'の判断：'+(entry==='hook'?'ボタンフック':entry==='single'?'片側から（先頭クロス・2番手フック）':'クロス')+'（'+why+'）、閃光弾'+(flash?'を使う':'なし')+'（'+fwhy+'）','info')}
function startEntry(st,o){const d=o.cxEntD||o.team.door,t=o.side,hook=o.cxEntry?o.cxEntry==='hook':o.team.single&&!(typeof global!=='undefined'&&global.SVAR===2)?(typeof global!=='undefined'&&global.SVAR===1?o.lead:!o.lead):o.team.entry==='hook';o.fside=hook?t:-t;o.state='entry';
  const ex=s=>d.ext[s]-.55,dp=d.depth;
  if(hook){const e=Math.min(2.05,ex(t));o.path=[F(d,-.22,t*.55),F(d,.25,t*.25),F(d,.62,t*Math.min(.95,e)),F(d,.62,t*e)];o.looks=[FV(d,1,0),FV(d,.25,t),FV(d,.3,t),FV(d,.8,t*.35)]}
  else{const e=Math.min(2.05,ex(-t));o.path=[F(d,-.28,t*.45),F(d,.45,-t*.15),F(d,Math.min(1,dp-.6),-t*Math.min(1.4,e)),F(d,Math.min(1.25,dp-.6),-t*e)];o.looks=[FV(d,1,0),FV(d,1,-t*.9),FV(d,.6,-t),FV(d,.8,-t*.3)]}
  if(!(typeof global!=='undefined'&&global.OLDENTFAR))for(let i=1;i<o.path.length;i++){const a=o.path[i-1],b=o.path[i];if(los(st.L.wg,a,b))continue;let lo=0,hi=1;for(let k=0;k<12;k++){const m=(lo+hi)/2;if(los(st.L.wg,a,add(a,mul(sub(b,a),m))))lo=m;else hi=m}const L2=len(sub(b,a))||1,f=Math.max(0,lo-.3/L2);o.path[i]=add(a,mul(sub(b,a),f));st.flags.entClamp=(st.flags.entClamp||0)+1}/* 突入の歩く点が部屋の壁の外に出るときは、壁の手前で止める（形のいびつな部屋で、隅の点が壁の向こうになっていた） */
  if(!(typeof global!=='undefined'&&global.OLDENTFAR)&&o.path[0]&&(!los(st.L.wg,o.pos,o.path[0])||len(sub(o.pos,o.path[0]))>2.6)){const r=routeH(st,o.pos,o.path[0]);if(r.length){r.pop();o.path=r.concat(o.path);o.looks=r.map(()=>null).concat(o.looks);st.flags.entRoute=(st.flags.entRoute||0)+1}}/* 戸口から離れた所で突入が始まったら、道なりに戸口まで行ってから入る（壁を抜けてまっすぐ向かわない） */
  o.cornerDone=0;o.sb=0;o.sp=2.7+(o.cxEntD?(o.S.spD||0)+cxShape(st,o.cxEntD).spd:0);say(st,o,o.lead?['入る！','行くぞ！','突入！']:(hook?['続く、フック','フックで入る']:['続く、クロス','反対へ抜ける']))}

// ---------- 1コマ ----------
function step(st){if(st.res)return;st.t+=DT;HZST=st.hz?st:null;
  // 敵の援軍：決まった時刻に地図の端から現れ、近くの隊員へ詰めてくる
  st.rdone=st.rdone||{};(st.reinfAll||st.L.reinf||[]).forEach((R,ri)=>{if(st.rdone[ri]||st.t<R.at)return;spawnReinf(st,R,ri)});if(st.rq&&st.rq.length){st.rq=st.rq.filter(q=>{if(st.t<q.t)return true;reinfOne(st,q.R,q.k);return false})};
  if(st.advq&&st.advq.length){const q=st.advq;for(let i=q.length-1;i>=0;i--){const a=q[i];if(st.t>=a.at){q.splice(i,1);if(a.from.alive&&!a.from.tgt){say(st,a.from,a.text);log(st,a.from.name+'「'+a.text+'」','info');if(a.reply&&a.to.alive&&!a.said){q.push({at:st.t+1.1,from:a.to,to:a.from,text:pick(a.to.sk==='rookie'?['はい！','気をつけます','了解']:['了解','すまん','わかってる']),reply:false,said:1})}}}}}
  for(const b of st.bangs)if(!b.det&&st.t>=b.at)detonate(st,b);
  st.oprev=st.oprev||{};st.dOpen=st.dOpen||[];for(const id in st.open)if(st.open[id]&&!st.oprev[id]){st.oprev[id]=1;const d=st.L.doors[id];if(d)st.dOpen.push({p:d.c,t:st.t})}if(st.dOpen.length&&st.t-st.dOpen[0].t>3)st.dOpen.shift();
  for(const o of st.ops){if(o.alive&&o.yieldQ){if(st.t>o.yieldEnd||len(sub(o.yieldQ,o.pos))<.05)o.yieldQ=null;else{const v=sub(o.yieldQ,o.pos),l=len(v),s=Math.min(l,1.6*DT);o.pos=add(o.pos,mul(v,s/l));if(typeof global!=='undefined'&&global.OLDYSKIP||o.state!=='cx')continue;/* よける間も狙う・撃つは続ける（自動レビューの指摘）。移動だけ止める */const pp=o.path,sp=o.speed;o.path=[];stepOp(st,o);o.path=pp;o.speed=sp;continue}}stepOp(st,o)}
  for(const e of st.en)stepEn(st,e);
  if(st.hz)HZ.step(st);
  markSeen(st);if(st.cxOn){cxStep(st);if(!st.res)cxEnd(st);st.fx=st.fx.filter(f=>st.t-f.t<.6);st.bubbles=st.bubbles.filter(b=>st.t-b.t<1.6);return}for(const tm of st.teams){team(st,tm);casTeam(st,tm)}for(const t of st.teams)if((t.phase==='reserve'||t.phase==='torally')&&t.fatigue>0)t.fatigue=Math.max(0,t.fatigue-DT/20);chainFill(st);reorg(st);pairUp(st);fallBack(st);treeRepair(st);dispatchCas(st);if(!st.L.defense&&st.teams.length>1&&st.t>=(st.mtNext||0)){st.mtNext=st.t+1;const tips=st.teams.filter(t=>t.role!=='security'&&alv(t).length&&['move','stacked','go','inside','wait','waitClear','bound','waitRoot'].includes(t.phase));if(tips.length){st.mt=st.mt||{fs:0,n:0};st.mt.fs+=tips.reduce((a,t)=>a+fresh(t),0)/tips.length;st.mt.n++}}if(st.L.defense){waves(st);ammoAI(st);nadeAI(st);contract(st);sallyAI(st);radioAI(st);rescue(st);if(st.res)return;if(ready(st))signal(st)}
  st.fx=st.fx.filter(f=>st.t-f.t<.6);st.bubbles=st.bubbles.filter(b=>st.t-b.t<1.6);
  const enLeft=st.en.filter(e=>e.alive).length,opLeft=st.ops.filter(o=>o.alive).length;
  const casLeft=!global_NOCAS()&&st.teams.length>1&&enLeft===0&&(st.teams.some(t=>t.phase==='casevac')||st.ops.some(o=>casOK(st,o))&&st.ops.some(o=>o.alive&&o.hp===2&&!o.cvBusy)||st.teams.some(t=>t.phase==='cvback'))&&st.t-st.clearT<90;
  if(!st.L.defense&&st.t>(st.goT||0)+st.tmax+300){finish(st,enLeft?'timeout':'clear');return}
  if(st.L.defense){const up=(st.orig||st.ops).filter(o=>o.alive).length+(st.rescueOn?1:0);if(up===0||st.t>=st.tmax)finish(st,'defense');return}
  if(opLeft===0)finish(st,'fail');else if(st.goT!=null&&st.t-st.goT>st.tmax&&enLeft>0)finish(st,'timeout');
  else if(st.wd){if(withdraw(st))finish(st,'clear')}
  else{const allHold=st.teams.every(t=>['hold','reserve','rearsec','post'].includes(t.phase)&&t.phase!=='post'||t.ops.every(o=>!o.alive)),hunters=st.en.some(e=>e.alive&&e.reinf);
    if(allHold&&enLeft===0&&!casLeft&&st.t-st.clearT>.8){if(st.teams.length>1&&st.L.rally&&!st.L.defense){if(withdraw(st))finish(st,'clear')}else finish(st,'clear')}
    else if(allHold&&enLeft===0&&st.t-st.clearT>12){if(st.teams.length>1&&st.L.rally&&!st.L.defense){if(withdraw(st))finish(st,'clear')}else finish(st,'clear')}
    else if(allHold&&st.t-st.clearT>(hunters?40:12)){let moved=false;for(const t of st.teams){if(t.role==='security'||!['reserve','hold'].includes(t.phase)||!t.ops.some(o=>o.alive))continue;if(takeOver(st,t)){t.k=t.plan.length-1;t.relieved=true;nextItem(st,t);moved=true;break}}if(moved)st.clearT=st.t;else finish(st,'missed')}}}

function finish(st,kind){if(kind==='defense'){const k=st.en.filter(e=>!e.alive).length;st.res={kind,t:st.t,k,n:st.en.length,d:st.ops.filter(o=>!o.alive).length,w:0,tr:st.ops.filter(o=>o.treated).length,held:st.t>=st.tmax,share:st.flags.share||0,win:(st.saved||0)>0,saved:st.saved||0,total:st.ops.length,savedOrig:st.savedOrig||0,recovered:st.recovered||0,carried:st.flags.carried||0,called:st.callT!=null?Math.round(st.callT):null,nadeK:st.flags.nadeK||0,sally:st.flags.sally||0,seen:0};log(st,st.res.win?'応援のヘリで帰還。'+st.res.total+'人中'+st.res.saved+'人が乗り込み、倒れた'+st.res.recovered+'人も運んだ':st.res.held?'時間いっぱい守り切った':'全員倒れた。'+Math.round(st.t)+'秒耐え、'+k+'人を倒した',st.res.win||st.res.held?'good':'bad');return}const k=st.en.filter(e=>!e.alive).length,d=st.ops.filter(o=>!o.alive).length,w=st.ops.filter(o=>o.alive&&o.hp<2).length;
  const mt=st.mt||{};st.res={kind,k,n:st.en.length,d,w,tipFresh:mt.n?mt.fs/mt.n:null,pair:st.flags.pair||0,chain:st.flags.chain||0,reorg:st.flags.reorgMoved||0,mixed:st.teams.filter(t=>!t.escort&&t.ops.some(o=>o.hTeam!=null&&o.hTeam!==t.i)).length,rootRes:mt.rootRes,rootHurt:mt.rootHurt,hurtAll:mt.hurtAll,rot:st.flags.rot||0,tr:st.ops.filter(o=>o.treated).length,t:st.goT==null?0:(st.clearT||st.t)-st.goT,seen:seenRatio(st)};
  log(st,kind==='clear'?'作戦終了：全部屋を制圧':kind==='retreat'?'撤退完了：残った'+st.ops.filter(o=>o.alive).length+'人全員がスタートラインに戻った':kind==='fail'?(st.cxPhase==='retreat'&&st.ops.some(o=>o.alive)?'作戦失敗：撤退し切れなかった':'作戦失敗：全員倒れた'):kind==='missed'?'作戦終了：ただし見落とした敵が残っている':'時間切れ',kind==='clear'?'good':kind==='retreat'?'info':'bad')}
function seenRatio(st){let n=0;for(const v of st.seen)n+=v;return n/st.L.cells.length}
function markSeen(st){st.ms=(st.ms||0)+1;if(st.ms%2)return;const C=st.L.cells,BR=st.L.byRoom;for(const o of st.ops){if(!o.alive||st.t<(o.stun||0)||o.state==='move'&&o.team.phase==='move'&&o.team.k===0)continue;if(o.inop&&o.inop.look&&st.t<o.inop.until&&!(typeof global!=='undefined'&&global.OLDBLIND))continue;
  const rs=new Set([roomOf(st.L,o.pos),o.team.door&&o.team.door.to]);for(const r of rs){const idx=BR[r];if(!idx)continue;
  const R0=st.L.rooms[r],ins=!!(R0&&!R0.open&&inRect(R0.r,o.pos,.45));st.seenIn=st.seenIn||new Uint8Array(C.length);
  for(const i of idx){if(st.seen[i]&&(!ins||st.seenIn[i]))continue;const c=C[i].p,v=sub(c,o.pos),L=len(v);if(L<13&&inCone(o.face,v,46*D2R)&&los(st.ws,o.pos,c)){st.seen[i]=1;if(ins)st.seenIn[i]=1}}}}}

function moveAlong(st,o,sp,coll){if(o.inop&&o.inop.move&&st.t<o.inop.until){o.speed=0;return false}if(st.hz){sp=HZ.mv(st,o,sp);if(!sp){o.speed=0;return false}}const q=o.path[0];if(!q)return true;const v=sub(q,o.pos),L=len(v),s=sp*DT;
  let np=L<=s?q.slice():add(o.pos,mul(v,s/L));
  // 体のぶつかり（戸口と室内）：味方に近づきすぎるなら止まる
  /* 世界側の決まり（ドクトリンではない）：戸口で重なっても抜けられる。載せる先のゲームが別の決まりなら rules.doorPass=false（神宮さんの指示 2026-12-23） */
  const PR=['room_clear','doorway_watch'],slipC=!(typeof global!=='undefined'&&(global.OLDSLIP||global.OLDCLEARYIELD))&&!(st.L.rules&&st.L.rules.doorPass===false)&&o.state==='clearing'&&(o.blk||0)>.4/* 死角を確かめに動く隊員は、狭い所で止まって見張る味方にふさがれたら、すり抜けてよい（世界側の決まり。点検で見つけた：よける場所のない通路で、同じ死角へ向かい直し続けていた） */,slip=slipC||!(typeof global!=='undefined'&&global.OLDSLIP)&&!(st.L.rules&&st.L.rules.doorPass===false)&&o.state==='entry'&&(!st.cxOn||PR.includes(o.cxRole))&&Object.values(st.L.doors).some(d=>len(sub(o.pos,d.c))<1.3);
  if(coll)for(const m of st.ops){if(m===o||!m.alive)continue;if(slip&&(slipC||m.state==='entry'&&(!st.cxOn||PR.includes(m.cxRole)))&&len(sub(m.pos,o.pos))>.15){st.flags.slip=(st.flags.slip||0)+DT;continue}const dn=len(sub(np,m.pos));if(dn<.55&&dn<len(sub(o.pos,m.pos))){o.blk=(o.blk||0)+DT;st.bump=(st.bump||0)+DT;if(o.blk>.5&&(o.state==='entry'||o.state==='clearing'&&!(typeof global!=='undefined'&&global.OLDCLEARYIELD))){if(o.state==='entry')advise(st,o,'jam');/* 死角を確かめに動くときも、前に立つ味方に横へよけてもらう（点検で見つけた：味方にふさがれて同じ死角へ向かい直し続けていた） */if(!(typeof global!=='undefined'&&global.OLDJAM)&&m.state!=='entry'&&st.t-(m.cxYield||-9)>1){const d=mul(v,1/(L||1)),sd=[-d[1],d[0]],sg=dot(sub(m.pos,o.pos),sd)>=0?1:-1;for(const k of[.9,-.9,1.4]){const q=add(m.pos,mul(sd,k*sg));if(!inObst(st.L,q,.3)&&los(st.ws,m.pos,q)&&(typeof global!=='undefined'&&global.OLDWALL||walkable(st,q))){if(typeof global!=='undefined'&&global.OLDYIELD)m.path=[q].concat(m.path||[]);else{m.yieldQ=q;m.yieldEnd=st.t+1.2}m.cxYield=st.t;st.flags.yield=(st.flags.yield||0)+1;break}}}}if(o.blk>(o.state==='entry'&&!(typeof global!=='undefined'&&global.OLDJAM)?1.8:.9)){o.path.shift();if(o.looks)o.looks.shift();o.blk=0}o.speed=0;return false}}
  /* 1歩で壁の線を横切るなら進まず、そこから道を引き直す（押し合いやよけで道の線からずれ、壁の角をかすめていた。点検で見つけた） */
  if(!(typeof global!=='undefined'&&global.OLDSTEPWALL)&&(o.state==='cx'||!(typeof global!=='undefined'&&global.OLDSTEPWALL2)&&['amove','cmove','move','tohold'].includes(o.state))/* 突入中の道は突入の手順が持つので触らない。弾を運ぶ・負傷者を運ぶ・持ち場へ動くときも同じように道を引き直す（点検で見つけた：防衛訓練で墜落機の胴体を抜けていた） */&&!los(st.L.wg,o.pos,np)&&(!o.rrT||st.t-o.rrT>.4)){o.rrT=st.t;const end=o.path[o.path.length-1],r=routeH(st,o.pos,end,o.state==='cx'&&cxCalm(st,o,o.cxSp||1.6));if(r.length&&los(st.L.wg,o.pos,r[0])&&!(r.length===1&&r[0]===end&&!los(st.L.wg,o.pos,end))){st.flags.stepWall=(st.flags.stepWall||0)+1;o.path=r;o.speed=0;return false}}/* 道が引けなければ、今までどおり進む */
  /* 行き先が壁の線の上にあるとき（戸口の枠ぎわで倒れた仲間のそばなど）は、線に乗らず手前で着いたことにする。線の上に立つと、次の一歩でどちら側へも抜けられてしまう（点検で見つけた） */
  if(!(typeof global!=='undefined'&&global.OLDWALLEND)&&o.state==='cx'&&o.path.length===1&&L<.3&&(!los(st.L.wg,o.pos,np)||L<=s&&wallDist(st.L,q,.5)<.02)){o.path=[];if(o.looks)o.looks=[];o.speed=0;return true}
  o.blk=0;o.speed=len(sub(np,o.pos))/DT;o.pos=np;if(L<=s){o.path.shift();if(o.looks)o.looks.shift();return!o.path.length}return false}

// 体の幅（中心と左右0.22m）のどこかが見えれば見える
function seeBody(ws,p,q){if(HZST&&HZ.blocks(HZST,p,q))return false;if(los(ws,p,q))return true;const v=sub(q,p),L=len(v)||1,n=[-v[1]/L*.22,v[0]/L*.22];return los(ws,p,add(q,n))||los(ws,p,sub(q,n))||los(ws,add(p,n),q)||los(ws,sub(p,n),q)}
const rangeF=d=>d<6?1:Math.max(.35,1-(d-6)/14);
// 遮蔽物のそばで止まっている隊員は、遠くからは見つけにくく、当たりにくい
// ピーク撃ち：撃ち合い中に遮蔽の脇にいる者は、体を隠す0.9秒と顔を出す0.6秒をくり返す。顔を出すたびに左右をずらすので相手は狙い直しが要る
function nearCover(st,p){return st.L.obst.some(([x0,y0,x1,y1])=>p[0]>x0-1.2&&p[0]<x1+1.2&&p[1]>y0-1.2&&p[1]<y1+1.2)}
function engaged(st,x){return x.tgt&&x.tgt.alive||x.shotAt&&st.t-x.shotAt.t<3}
function threatOf(st,x){return x.tgt&&x.tgt.alive?x.tgt.pos:x.shotAt&&st.t-x.shotAt.t<3?x.shotAt.p:null}
// 撃ち合いの相手の側（前・斜め前）1.2m以内に遮蔽物があり、相手まで8m以上のときだけ「遮蔽からのピーク」になる（部屋の中の近接戦は対象外）
function frontCover(st,x){const T=threatOf(st,x);if(!T||len(sub(T,x.pos))<8)return false;const d=norm(sub(T,x.pos));return st.L.obst.some(([x0,y0,x1,y1])=>{const cx=Math.max(x0,Math.min(x.pos[0],x1)),cy=Math.max(y0,Math.min(x.pos[1],y1)),v=[cx-x.pos[0],cy-x.pos[1]],L=Math.hypot(v[0],v[1]);return L<1.2&&(L<.05||(v[0]*d[0]+v[1]*d[1])/L>.2)})}
function pkCovered(st,x){if((typeof global!=='undefined'&&global.NOPEEK))return false;if(typeof global!=='undefined'&&(x.team?global.PKNOOPS:global.PKNOEN))return false;if(x.team){return conceal(st,x)&&engaged(st,x)&&frontCover(st,x)}return x.alive&&!x.moving&&!(x.stun>st.t)&&engaged(st,x)&&frontCover(st,x)}
function pkHidden(st,x){if((typeof global!=='undefined'&&global.NOPEEK))return false;if(x._pkT===st.t)return x._pkV;x._pkT=st.t;x._pkV=false;if(st._tgT!==st.t){st._tgT=st.t;st._tg=new Set();for(const e of st.en)if(e.alive&&e.tgt)st._tg.add(e.tgt);for(const o of st.ops)if(o.alive&&o.tgt)st._tg.add(o.tgt)}if(!st._tg.has(x))return false;if(!pkCovered(st,x))return false;if(x.team&&!(typeof global!=='undefined'&&global.PKALL)){let n=0;for(const e of st.en)if(e.alive&&e.tgt===x)n++;if(n!==1||!(x.tgt&&x.tgt.tgt===x))return false}if(x.team&&x.tgt&&x.tgt.stun>st.t)return false;if(x.pkOff==null)x.pkOff=rnd()*1.5;return x._pkV=(st.t+x.pkOff)%1.5>=.6}
function conceal(st,o){if(o.speed>.4||!(['over','hold','cover','stack','ready','waitClear'].includes(o.state)||((o.cxPeri&&o.state==='cx'&&!o.path.length||o.routeGuard&&['hold','over'].includes(o.state)&&!o.path.length)&&!(typeof global!=='undefined'&&global.NOPERI))))return false;return st.L.obst.some(([x0,y0,x1,y1])=>o.pos[0]>x0-1.2&&o.pos[0]<x1+1.2&&o.pos[1]>y0-1.2&&o.pos[1]<y1+1.2)}
function spot(st,o,list,half,range){let best=null,bd=1e9;for(const e of list){if(!e.alive||pkHidden(st,e))continue;const v=sub(e.pos,o.pos),L=len(v);if(L<range&&L<bd&&inCone(o.face,v,half)&&seeBody(st.ws,o.pos,e.pos)){best=e;bd=L}}return best}
function allyInLine(st,o,e){const ab=sub(e.pos,o.pos),L2=dot(ab,ab);for(const m of st.ops){if(m===o||!m.alive)continue;const t=dot(sub(m.pos,o.pos),ab)/L2;if(t<=.03||t>=.97)continue;if(len(sub(m.pos,add(o.pos,mul(ab,t))))<.38)return true}return false}

// 前進中の目配り：前に味方がいれば、その味方が見ていない左右を埋める。1人のときは一定間隔で左右をちらっと見る
function scanLook(st,o,pd){if(typeof global!=='undefined'&&global.NOSCAN)return pd;if(o.heardT!=null&&st.t-o.heardT<4||st.en.some(e=>e.alive&&e.seenBy&&len(sub(e.pos,o.pos))<35))return pd;const S=o.S,P=S.scanP||3,Q=S.scanQ==null?.7:S.scanQ;
  if(st.t>=(o.scanNext||0)){o.scanNext=st.t+.5;o.scanOK=rnd()<Q;const dir=[Math.cos(pd),Math.sin(pd)];let lead=null,bd=6.5;
    for(const m of st.ops){if(m===o||!m.alive||m.escort!==o.escort)continue;const v=sub(m.pos,o.pos),f=v[0]*dir[0]+v[1]*dir[1];if(f<.6)continue;const L=len(v);if(L<bd&&Math.abs(wrap(ang(v)-pd))<.9){bd=L;lead=m}}
    o.scanLead=lead}
  const lead=o.scanLead;
  if(lead&&lead.alive){if(!o.scanOK)return pd;// 新人は前の味方と同じ方を見てしまいがち
    const rel=wrap(lead.face-pd),side=Math.abs(rel)<.35?(o.side||1):(rel>0?-1:1);return pd+side*.7}
  // 1人で前進：周期ごとに左右を交互に、0.45秒だけ見る
  const ph=((st.t+o.i*.73)%P);if(ph<.45&&(o.scanOK||Q>.5)){const k=Math.floor((st.t+o.i*.73)/P)%2?1:-1;return pd+k*.75}
  return pd}
// 曲がり角のチラ見：道筋が曲がる角に近づいたら速さを落とし、曲がった先の死角へ銃口を向けて確かめてから曲がる
function cornerPeek(st,o){if(typeof global!=='undefined'&&global.NOPEEK)return null;if(o.tgt||!o.path||o.path.length<2||!['move','tohold','cmove'].includes(o.state))return null;
  const c=o.path[0],nx=o.path[1],dc=len(sub(c,o.pos));if(dc>2.6)return null;const a0=ang(sub(c,o.pos)),a1=ang(sub(nx,c)),tr=wrap(a1-a0);if(Math.abs(tr)<.75||len(sub(nx,c))<2)return null;
  const key=c[0].toFixed(1)+','+c[1].toFixed(1);if(o.peekKey===key){if(st.t<o.peekEnd&&Math.abs(wrap(o.face-ang(sub(o.peekLook,o.pos))))>.26)o.peekEnd+=DT;return st.t<o.peekEnd?o.peekLook:null}
  // 見えている敵や味方が先にいる角はチラ見しない（もう分かっているか、味方が押さえている）
  if(st.en.some(e=>e.alive&&e.seenBy&&len(sub(e.pos,o.pos))<20))return null;
  const ahead=st.ops.some(m=>m!==o&&m.alive&&len(sub(m.pos,add(c,mul(sub(nx,c),1.5/len(sub(nx,c))))))<2.5);
  o.peekKey=key;if(ahead||rnd()>(o.S.peekQ==null?.8:o.S.peekQ)){o.peekEnd=0;return null}
  const u=mul(sub(nx,c),1/len(sub(nx,c)));o.peekLook=add(c,mul(u,4));o.peekEnd=st.t+(o.S.peekT||.5)+.35;st.flags.peek=(st.flags.peek||0)+1;
  if(!st.flags.peekSay||st.t-st.flags.peekSay>8){st.flags.peekSay=st.t;say(st,o,['角、確認','角の先、見る','クリア、曲がる'])}return o.peekLook}
function stepOp(st,o){if(!o.alive)return;if(st.hz&&HZ.reflex(st,o))return;const S=o.S,stunned=st.t<(o.stun||0),tm=o.team,d=tm.door;let want=null,sp=0;
  /* 見られない知らせ（look）の間は、見つける・狙う・部屋を確かめるをしない（自動レビューの指摘） */const blind=!(typeof global!=='undefined'&&global.OLDBLIND)&&!!(o.inop&&o.inop.look&&st.t<o.inop.until);
  if(stunned||blind)o.tgt=null;
  if(!stunned&&o.tgt&&(!o.tgt.alive||!seeBody(st.ws,o.pos,o.tgt.pos)))o.tgt=null;
  // 撃たれたら：撃ってきた方を向き、伏せて、銃口の光を頼りに遠くの敵も探し、相方に知らせる
  if(!stunned&&!blind&&o.shotAt&&st.t-o.shotAt.t<2.5&&!o.tgt){const sp=o.shotAt.p;o.face=turn(o.face,ang(sub(sp,o.pos)),(S.turnR+3)*DT);
    if(!o.proneT||st.t>o.proneT+2.5){o.proneT=st.t+1.8;o.downT=o.proneT;o.heardAt=sp.slice();o.heardT=st.t;say(st,o,['撃たれてる、'+dirWord(o,sp)+'から！','伏せろ、'+dirWord(o,sp)+'だ！']);ev(st,o,'underFire');
      for(const m of st.ops)if(m!==o&&m.alive&&len(sub(m.pos,o.pos))<15&&!m.tgt){m.heardAt=sp.slice();m.heardT=st.t}}
    let best=null,bd=1e9;for(const e of st.en){if(!e.alive||len(sub(e.pos,sp))>3)continue;const v=sub(e.pos,o.pos),L=len(v);if(L<30&&L<bd&&inCone(o.face,v,50*D2R)&&seeBody(st.ws,o.pos,e.pos)){best=e;bd=L}}
    if(best){o.tgt=best;o.react=S.react+.15+rnd()*.1;best.seenBy|=1;best.kp=best.pos.slice();say(st,o,'あそこだ、撃ち返す！');log(st,o.name+'が遠くから撃ってきた'+best.label+'に撃ち返す')}}
  if(!stunned&&!blind&&!o.tgt){const e=spot(st,o,st.en,50*D2R,((o.cxPeri&&o.state==='cx'&&!o.path.length||o.routeGuard&&['hold','over'].includes(o.state)&&!o.path.length)&&!(typeof global!=='undefined'&&global.NOPERI))?40:(['hold','over','cover','watch','stack'].includes(o.state)||o.state==='cx'&&!o.path.length&&!(typeof global!=='undefined'&&global.NOCXR))?18:14);if(e){if(st.cleared&&st.cleared[e.room]&&!e.saidMiss&&e.room!=='hall'){e.saidMiss=1;const cl=o.team.ops.find(x=>x!==o&&x.alive)||o;advise(st,o.mate&&o.mate.alive?o.mate:o,'missed')}o.tgt=e;const pre=inCone(o.face,sub(e.pos,o.pos),14*D2R)&&!(typeof global!=='undefined'&&global.NOPRE);o.react=(S.react*(pre?.6:1))*(o.hp<2?1.25:1)+rnd()*.08;e.seenBy|=1;e.kp=e.pos.slice();say(st,o,'敵、'+dirWord(o,e.pos)+'！');log(st,o.name+'が'+e.label+'を発見')}}
  if(o.tgt){const e=o.tgt,ta=ang(sub(e.pos,o.pos));o.face=turn(o.face,ta,(S.turnR+4)*DT);o.react-=DT;o.cool-=DT;if(pkHidden(st,e))o.react=Math.max(o.react,.15);if(pkHidden(st,o))o.react=Math.max(o.react,.15);{const dd0=len(sub(e.pos,o.pos));if(pkCovered(st,e)&&!(e.stun>st.t)&&dd0>6&&dd0<16&&o.speed<.4&&(o.fbCover==null?(o.fbCover=2):o.fbCover)>0&&st.t>(o.fbT||0)&&!st.bangs.some(b=>!b.det&&len(sub(b.p,e.pos))<4)&&!(typeof global!=='undefined'&&global.NOPKFB)){o.fbCover--;o.fbT=st.t+6;st.bangs.push({p:add(e.pos,mul(norm(sub(o.pos,e.pos)),.6)),at:st.t+.9,det:false});st.flags.pkfb=(st.flags.pkfb||0)+1;say(st,o,['閃光弾、遮蔽の向こうへ！','フラッシュ投げる！']);log(st,o.name+'が遮蔽の向こうの'+e.label+'へ閃光弾を投げる','info')}}
    if(o.inop&&st.t<o.inop.until&&(o.inop.fire||o.inop.look)){o.cool=Math.max(o.cool,.05);if(o.inop.look){o.tgt=null}}
    else if(st.L.defense&&o.ammo<3){if(!o.dry){o.dry=1;say(st,o,['弾切れ！','弾がない！']);log(st,o.name+'が弾切れ','bad')}o.cool=.3}
    else if(o.react<=0&&o.cool<=0&&Math.abs(wrap(ta-o.face))<7*D2R){if(allyInLine(st,o,e)){o.cool=.12;st.ffHold=(st.ffHold||0)+DT;if(!o.ffSaid||st.t-o.ffSaid>2){o.ffSaid=st.t;say(st,o,['射線から出ろ！','どけ、撃てない！']);const m=st.ops.find(x=>x!==o&&x.alive&&x.team===o.team);if(m&&m!==o)advise(st,m,'muzzle')}}else{o.cool=.22;if(st.L.defense)o.ammo-=3;shot(st,o,e,o.i);noise(st,o.pos);
        const moving=o.speed>.4,dd=len(sub(e.pos,o.pos)),p=S.hit*(moving?.62:1)*(o.hp<2?.8:1)*(pkCovered(st,e)?.8:1)*(((o.cxPeri&&o.state==='cx'&&!o.path.length||o.routeGuard&&['hold','over'].includes(o.state)&&!o.path.length)&&!(typeof global!=='undefined'&&global.NOPERI))?1:rangeF(dd)); // 止まって撃つ有利。遠いほど当たりにくい
        if(e.host){(st.hostShots=st.hostShots||[]).push({t:st.t,by:o.i,at:e.hostId,p:Math.round(p*1000)/1000})}else if(rnd()<p){e.alive=false;e.tgt=null;if(e.reinf){const rr=['retreat_guard','corridor_hold','door_watch','watch'].includes(o.cxRole)||o.cxPeri||o.cxWatch||o.team&&o.team.role==='security';st.flags.reinfK=(st.flags.reinfK||0)+1;if(rr)st.flags.reinfRear=(st.flags.reinfRear||0)+1}log(st,o.name+'が'+e.label+'を制圧','good');ev(st,o,moving?'killMove':'killStill');if(e.flanking&&!st.L.defense){ev(st,o,'killFlank');coach(st,'よし、'+o.name+'が回り込んだ敵を止めた。後方確保が効いている')}if(st.t<e.stunEnd+.1)ev(st,o,'killStun');say(st,o,['ダウン','1人倒した','制圧'])}}}}
  const pk=cornerPeek(st,o);const ms=(o.hp<2?.7:1)*(pk?.35:1);
  if(['move','bmove','tohold','clearing'].includes(o.state)&&o.downT&&st.t<o.downT){want=ang(sub(o.heardAt,o.pos));o.speed=0;if(!o.tgt&&!stunned)o.face=turn(o.face,want,S.turnR*DT);return}
  if(o.state==='amove'){want=stepAmmoMove(st,o,ms)}
  else if(o.state==='cmove'||o.state==='cwait'){if(o.state==='cmove'){sp=(o.csp||1.5)*ms;if(o.tgt)sp*=S.stopShoot;if(!o.path.length||moveAlong(st,o,sp,false)){o.state='cwait';o.path=[]}}
    want=o.clook?ang(sub(o.clook,o.pos)):o.path[0]?ang(sub(o.path[0],o.pos)):null}
  else if(o.state==='move'){const dw=doorWatch(st,o);sp=(tm.k===0?1.5:1.7)*ms*(dw?.7:1);if(o.tgt)sp*=S.stopShoot;if(!o.path.length||moveAlong(st,o,sp,false)){o.state=tm.phase==='post'||tm.phase==='torally'||tm.phase==='cvback'?'hold':'stack';o.path=[]}want=dw?ang(sub(F(dw,2.5,0),o.pos)):o.path[0]?ang(sub(o.path[0],o.pos)):o.holdLook?ang(sub(o.holdLook,o.pos)):null}
  else if((o.state==='stack'||o.state==='ready')&&!d){o.state='hold'}
  else if(o.state==='stack'||o.state==='ready'){want=ang(sub(F(d,.6,-o.side*.7),o.pos));
    // 閃光弾の炸裂を待つ間は、戸口の線から一歩下がって斜めに見通されないようにする
    if(o.state==='ready'&&tm.flash&&st.bangs.some(b=>!b.det&&len(sub(b.p,d.c))<4))stepBack(st,o,d);
    // 並んで待つ間、後ろの隊員は来た方向（後方）を見張る
    if(o.state==='stack'&&o.j===1&&tm.phase==='stacked'){const dw=doorWatch(st,o,4,d);if(dw)want=ang(sub(F(dw,2.5,0),o.pos));else if(tm.k>0&&tm.plan[tm.k-1].door){const pd=st.L.doors[tm.plan[tm.k-1].door];want=ang(sub(pd.c,o.pos))}}if(o.state==='ready'&&o.goAt!=null&&st.t>=o.goAt)startEntry(st,o)}
  else if(o.state==='watch'){want=ang(sub(d.watch,o.pos))}
  else if(o.state==='bmove'){sp=2.6*ms;if(o.tgt)sp*=S.stopShoot;want=o.path[0]?ang(sub(o.path[0],o.pos)):null;if(!o.path.length||moveAlong(st,o,sp,false)){o.state='over';tm.bi++;say(st,o,['着いた、援護に入る','位置についた','よし、来い'])}}
  else if(o.state==='over'){want=ang(sub(o.overLook||tm.bit&&tm.bit.look||d.c,o.pos))+Math.sin(st.t*1.6+o.i)*.55}
  else if(o.state==='opening'){want=ang(sub(d.c,o.pos));o.wait-=DT;
    if(o.wait<=0&&o.openStart==null)o.openStart=st.t;
    if(o.openStart!=null&&(st.open[d.id]&&!tm.flash||st.t-o.openStart>=(tm.flash?.4:.6)||d.leaf===false&&st.t-o.openStart>=.2)){const was=st.open[d.id];o.openStart=null;
      const crack=tm.flash&&!was&&d.leaf!==false&&!(typeof global!=='undefined'&&global.NOCRACK);
      if(!was&&!crack){st.open[d.id]=true;st.ws=walls(st)}if(!was&&d.leaf!==false)for(const e of st.en)if(e.room===d.to){alertOne(st,e,d.c,tm.flash?.25:.45+rnd()*.5)}o.crack=crack; // 扉のない角では、開ける音で気づかれない
      if(tm.flash){const wide=d.ext['1']>d.ext['-1']?1:-1,b={p:F(d,Math.min(2.3,d.depth-.8),wide*Math.min(1.2,Math.max(0,d.ext[wide]-1.5))*(.6+rnd()*.4)),at:st.t+.9,det:false};st.bangs.push(b);o.bang=b;if(o.mate&&o.mate.alive)say(st,o.mate,'閃光弾！');o.state='waitbang';log(st,o.name+(d.leaf===false?'が'+d.id+'の角の先へ閃光弾を投げ込む':o.crack?'が'+d.id+'ドアを少しだけ開けて閃光弾を投げ込み、炸裂まで戸口から離れる':'が'+d.id+'ドアを開け、閃光弾を投げ込む'));for(const e of st.en)if(e.room===d.to)alertOne(st,e,d.c,.2)}
      else{log(st,o.name+(d.leaf===false?'が'+d.id+'の角から一気に出る':'が'+d.id+'ドアを'+(was?'開いたまま':'静かに開けて')+'すぐ入る'));startEntry(st,o)}}}
  else if(o.state==='waitbang'){want=ang(sub(d.c,o.pos));stepBack(st,o,d);if(o.bang.det){if(o.crack&&!st.open[d.id]){st.open[d.id]=true;st.ws=walls(st)}o.crack=false;startEntry(st,o)}}
  else if(o.state==='entry'){const lk=o.looks&&o.looks[0];want=lk?ang(lk):null;sp=o.sp*ms;if(o.tgt)sp*=S.stopShoot;
    if(moveAlong(st,o,sp,true)){o.state='pod';o.scan=0;say(st,o,o.fside<0?['左の隅よし','左よし']:['右の隅よし','右よし'])}}
  else if(o.state==='pod'){o.scan+=DT;const s=o.fside,near=F(d,.2,s*d.ext[s]),far=F(d,d.depth,s*d.ext[s]),deep=F(d,d.depth,-s*.5);
    if(o.scan<.45){want=ang(sub(near,o.pos));if(o.scan>.3&&!o.cornerDone){o.cornerDone=1;st.flags.corners++;ev(st,o,'corner')}}
    else{const k=Math.min(1,(o.scan-.45)/1.3),a0=ang(sub(far,o.pos)),a1=ang(sub(deep,o.pos));want=a0+wrap(a1-a0)*(.5-.5*Math.cos(k*Math.PI))}
    if(o.scan>1.9){o.state='cover';o.coverDir=null}}
  else if(o.state==='cover'){want=o.coverDir!=null?o.coverDir:ang(sub(F(d,d.depth,0),o.pos));
    // 相方が死角を見に行く間は、入ってきたドア（後方）を見張る
    if(o.mate&&o.mate.alive&&o.mate.state==='clearing'&&tm.k>0){want=ang(sub(d.c,o.pos));if(!o.rearSaid){o.rearSaid=1;say(st,o,['後ろは見てる','ドアは任せろ'])}}else o.rearSaid=0}
  else if(o.state==='cx'){if(o.path.length&&!(o.cxPause>st.t)){sp=(o.cxSp||1.6)*ms;if(o.tgt)sp*=Math.max(S.stopShoot,typeof global!=='undefined'&&global.CXMF!=null?global.CXMF:.25);if(moveAlong(st,o,sp,false))o.path=[]}want=o.path.length&&!(o.cxPause>st.t)&&o.cxLook&&!o.cxDoor&&['retreat_guard','corridor_hold','watch'].includes(o.cxRole)&&!(typeof global!=='undefined'&&global.NOGLANCE)&&Math.floor(st.t/.8)%2&&Math.abs(wrap(ang(sub(o.cxLook,o.pos))-ang(sub(o.path[0],o.pos))))<1.75?ang(sub(o.cxLook,o.pos)):o.path.length&&!(o.cxPause>st.t)?(o.cxDoor&&len(sub(o.cxDoor,o.pos))<6?ang(sub(o.cxDoor,o.pos)):ang(sub(o.path[0],o.pos))):o.cxLook?ang(sub(o.cxLook,o.pos)):null;if(o.coverFor&&st.t<o.coverFor.until&&!o.tgt)want=ang(sub(o.coverFor.look,o.pos));else if((st.cxPhase==='home'&&o.cxRole&&o.cxRole.startsWith('home_')||st.cxPhase==='retreat'&&o.cxRole==='retreat_move')&&o.path.length&&(!(o.cxPause>st.t)||o.lookSec&&!(typeof global!=='undefined'&&global.OLDSECT))){const pd=ang(sub(o.path[0],o.pos));if(o.lookSec&&!(typeof global!=='undefined'&&global.OLDSECT))want=pd+({front:0,left:-Math.PI/2,right:Math.PI/2,rear:Math.PI,run:0}[o.lookSec]||0);else if(o.cxRole==='home_rear')want=pd+Math.PI;else if(o.cxRole==='home_mid')want=pd+((Math.floor(st.t/1.2)+o.i)%2?1.2:-1.2)}}
  else if(o.state==='clearing'){sp=1.5*ms;if(o.tgt)sp*=S.stopShoot;want=o.lookAt?ang(sub(o.lookAt,o.pos)):null;
    if(!o.path.length||moveAlong(st,o,sp,true)){o.state='cover';o.coverDir=o.lookAt?ang(sub(o.lookAt,o.pos)):o.face}}
  else if(o.state==='tohold'){const dw=doorWatch(st,o);sp=1.6*ms*(dw?.7:1);if(o.tgt)sp*=S.stopShoot;want=dw?ang(sub(F(dw,2.5,0),o.pos)):ang(sub(o.holdLook,o.pos));if(!o.path.length||moveAlong(st,o,sp,true))o.state='hold'}
  else if(o.state==='hold'){want=o.holdLook?ang(sub(o.holdLook,o.pos)):null}
  if(o.state==='cx'&&want!=null&&!o.tgt&&!stunned&&!(o.coverFor&&st.t<o.coverFor.until)&&!(o.path.length&&!(o.cxPause>st.t))&&!['room_clear','entry_member'].includes(o.cxRole)){want=faceOpt(st,o,want);
    if(o.foQ&&(st.hz||o._hold))o.foQ=null;/* 妨害のあるステージ・待機の指示中は、向きだけ変えて位置はずらさない（鉄条網・減速・通信待ちを飛ばさないため、自動レビューの指摘） */
    if(o.foQ){const v=sub(o.foQ,o.pos),L=len(v),stp=Math.min(L,1.2*DT);if(L<.05)o.foQ=null;else{const q=add(o.pos,mul(v,stp/L));if(walkable(st,q))o.pos=q;else o.foQ=null}}}
  else if(o.state==='cx'){o.foQ=null;if(o.path.length){o.fo=null;o.foBackDone=0}}
  /* 1人で二役：進むあいだ、相棒が見るはずの左右の死角を短い間隔で交互に見る（神宮さんの指示 2026-12-26） */
  if(o.cxSolo>st.t&&!o.tgt&&!stunned&&o.path&&o.path[0]&&['cx','clearing'].includes(o.state)){const pd=ang(sub(o.path[0],o.pos)),ph=(st.t+o.i*.37)%1.4;if(ph<.55){const k=Math.floor((st.t+o.i*.37)/1.4)%2?1:-1;want=pd+k*1.05;st.flags.soloLook=(st.flags.soloLook||0)+DT}}
  if(want!=null&&!o.tgt&&!stunned&&['move','tohold','cmove','cx'].includes(o.state)&&o.path&&o.path[0]){const pd=ang(sub(o.path[0],o.pos));if(Math.abs(wrap(want-pd))<.05)want=scanLook(st,o,pd)}
  if(pk&&!o.tgt&&!stunned)want=ang(sub(pk,o.pos));
  if(!o.tgt&&!stunned&&st.dOpen&&st.dOpen.length&&!(typeof global!=='undefined'&&global.NODOORLOOK)&&['hold','watch','cover','over','cx'].includes(o.state)&&!(o.state==='cx'&&o.path.length)){for(let i=st.dOpen.length-1;i>=0;i--){const ev=st.dOpen[i];const own=o.team.door&&o.team.door.c===ev.p&&o.state!=='hold'&&o.state!=='watch'||st.cxOn&&['room_clear','doorway_watch','entry_member'].includes(o.cxRole);if(!own&&st.t-ev.t<1.2&&len(sub(ev.p,o.pos))<14&&len(sub(ev.p,o.pos))>1.6){want=ang(sub(ev.p,o.pos));break}}}
  if(!o.tgt&&!stunned&&!(o.shotAt&&st.t-o.shotAt.t<2.5)&&['hold','watch','cover','over','cx'].includes(o.state)&&!(o.state==='cx'&&o.path.length&&!(o.cxPause>st.t))){const rp=repLook(st,o);if(rp){want=ang(sub(rp,o.pos));st.flags.repLook=(st.flags.repLook||0)+1}}
  if(o.shotAt&&st.t-o.shotAt.t<2.5&&!o.tgt)want=ang(sub(o.shotAt.p,o.pos));
  else if(o.heardT!=null&&st.t-o.heardT<2.5&&!o.tgt&&['cover','hold','stack','pod','watch','ready'].includes(o.state)&&(!['stack','ready'].includes(o.state)||o.j===1))want=ang(sub(o.heardAt,o.pos));
  if(!o.tgt&&want!=null&&!stunned)o.face=turn(o.face,want,S.turnR*DT);
  if(!['entry','clearing','tohold','move','bmove'].includes(o.state))o.speed=0;
  if(Math.round(st.t*60)%6===0)o.trail.push(o.pos.slice());if(o.trail.length>240)o.trail.shift()}

const INSIDE=['cover','clearing','tohold','hold'];
function team(st,tm){if(st.cxOn)return;const alive=tm.ops.filter(o=>o.alive);if(!alive.length)return;if(tm.role==='security'){if(tm.phase==='post'&&alive.every(o=>o.state==='hold')){tm.phase='hold';say(st,alive[0],['通路よし','通路は押さえた']);if(alive[1])say(st,alive[1],['奥側よし','こっちも見てる']);log(st,'通路確保の組が位置についた','good')}
    // 同じ棟で部屋に入る組が全滅したら、通路の組が残りの部屋を引き継ぐ
    if(tm.phase==='hold'&&st.t>=(tm.toT||0)){tm.toT=st.t+1;if(!st.teams.some(t=>t.blk===tm.blk&&t.role!=='security'&&t.ops.some(o=>o.alive))){tm.role='clear';if(takeOver(st,tm)){tm.k=tm.plan.length-1;nextItem(st,tm)}else{tm.role='security'}}}return}const d=tm.door;
  if(tm.phase==='move'&&alive.every(o=>o.state==='stack')){tm.phase='stacked';say(st,alive[0],['位置よし','ドア前、着いた','並んだ']);log(st,d.id+'ドアの両脇に並んだ。合図を待つ')}
  const a=alive.find(o=>o.lead),b=alive.find(o=>o.state==='ready');
  if(b&&b.goAt==null&&a&&a.state==='entry'&&dot(sub(a.pos,d.c),d.n)>-.05){const gap=.12+(1-b.S.patience)*rnd()*.6+(b.late||0);b.goAt=st.t+gap;if(gap>.45){log(st,b.name+'が続くのが遅れた','bad');advise(st,b,'late')}}
  if(b&&b.goAt==null&&!a&&st.open[d.id])b.goAt=st.t+.2;
  const w=alive.find(o=>o.state==='watch');if(w&&!alive.some(o=>o!==w&&o.state!=='watch')&&tm.phase==='go'){w.state='ready';w.goAt=st.t+.3;log(st,w.name+'が相方の代わりに入る','bad')}
  if(tm.phase==='go'&&alive.every(o=>INSIDE.includes(o.state)||o.state==='watch')&&alive.some(o=>INSIDE.includes(o.state)))tm.phase='inside';
  if(tm.phase==='inside'&&alive.some(o=>o.state==='clearing')&&st.t>=(tm.cvT||0)&&!(typeof global!=='undefined'&&global.NOCOVERDS)){tm.cvT=st.t+.4;const mv=alive.find(o=>o.state==='clearing'),cv=alive.find(o=>o.state==='cover');
    if(mv&&cv&&mv.lookAt){const C=st.L.cells,rest=[];for(let i=0;i<C.length;i++)if(!st.seen[i]&&C[i].room===d.to&&len(sub(C[i].p,mv.lookAt))>2.5)rest.push(C[i].p);
      if(rest.length){const c=rest.reduce((b,p)=>!b||len(sub(p,cv.pos))<len(sub(b,cv.pos))?p:b,null);cv.coverDir=ang(sub(c,cv.pos));if(!cv.saidDs||st.t-cv.saidDs>6){cv.saidDs=st.t;say(st,cv,['そっちは任せた、こっちの死角を見てる','反対側は押さえてる'])}}}}
  if(tm.phase==='inside'&&!alive.some(o=>o.state==='clearing')){const C=st.L.cells,un=[];for(let i=0;i<C.length;i++)if(!st.seen[i]&&C[i].room===d.to)un.push(C[i].p);
    if(un.length>0){const mv=pickMover(alive,un);if(mv)goLook(st,mv,un);const ot=mv&&mv.mate;if(ot&&ot.alive&&ot.state==='cover'&&ot.sk==='rookie'&&rnd()>ot.S.patience&&un.length>8){goLook(st,ot,un);advise(st,ot,'bothMove')}}
    else{st.flags.rooms++;st.clearT=st.t;tm.fatigue=(tm.fatigue||0)+1;if(!st.firstRoom&&alive.length===tm.ops.length){st.firstRoom=1;coach(st,'いい流れだ。'+st.L.rooms[d.to].name+'を無傷で確保。この調子で次も型どおりに')}say(st,alive[0],tm.k<tm.plan.length-1?['部屋クリア、次へ','クリア、移動する']:['クリア！','部屋クリア！']);if(alive[1])say(st,alive[1],['了解','カバーする','後ろは見てる']);log(st,st.L.rooms[d.to].name+'の確認が終わった。クリア宣言','good');
      st.cleared=st.cleared||{};st.cleared[d.to]=1;
      // 全滅した組の受け持ちが残っていれば引き継ぐ
      if(tm.k>=tm.plan.length-1)takeOver(st,tm);
      if(tm.k<tm.plan.length-1){tm.k++;tm.phase='wait';tm.waitT=st.t+.6}else if(st.teams.length>1&&rallyOf(st,tm)){tm.k++;goRally(st,tm)}else{assignHold(st,tm);tm.phase='clear'}}}
  if(tm.phase==='wait'&&st.t>=tm.waitT)nextItem(st,tm);
  if(tm.phase==='waitClear')nextItem(st,tm);
  if(tm.phase==='waitRelief'&&st.t>=(tm.wrNext||0)){tm.wrNext=st.t+.5;requestRelief(st,tm)}
  if(tm.phase==='torally'&&alive.every(o=>o.state==='hold')&&tm.fb){tm.fb=0;tm.phase='rearsec';say(st,alive[0],['下がった、後ろを見る','集結地点で後方警戒'])}
  if(tm.phase==='torally'&&alive.every(o=>o.state==='hold')){tm.phase='reserve';say(st,alive[0],['予備、位置についた','ここで待機する']);if(alive[1])say(st,alive[1],['後ろは見てる','後方警戒'])}
  if(tm.phase==='reserve'&&st.t>=(tm.toT||0)){tm.toT=st.t+1;if(takeOver(st,tm)){tm.k=tm.plan.length-1;nextItem(st,tm)}}
  if(tm.phase==='post'&&alive.every(o=>o.state==='hold')){tm.phase='hold';say(st,alive[0],['位置についた','ここを押さえる']);if(alive[1])say(st,alive[1],['こっちも見てる','了解、見張る'])}
  if(tm.phase==='bound')bound(st,tm,alive);
  if(tm.phase==='radio')radioStep(st,tm,alive);

  if(tm.phase==='hold'&&st.t>=(tm.toT||0)){tm.toT=st.t+1;if(takeOver(st,tm)){tm.k=tm.plan.length-1;nextItem(st,tm)}}
  if(tm.phase==='clear'&&alive.every(o=>o.state==='hold')){tm.phase='hold';if(!st.flags.rear){st.flags.rear=true;log(st,'ドアを押さえて後方確保','good')}}}

// 全滅した組の受け持ちが残っていれば引き継ぐ
function takeOver(st,tm){st.cleared=st.cleared||{};st.claimed=st.claimed||{};for(const ot of st.teams){const ho=ot.handoff&&ot.handoff.length;if(ot===tm||ot.role==='security'&&!ho||ot.blk!==tm.blk||ot.ops.some(o=>o.alive)&&!ho)continue;
  for(const it of ho?ot.handoff:ot.plan.slice(ot.k)){if(!it.door)continue;const id=it.door,dd=st.L.doors[id];const cl=st.claimed[id];if(!st.cleared[dd.to]&&!(cl&&cl!==ot&&cl.ops.some(o=>o.alive))&&(ho||!ot.ops.some(o=>o.alive))){st.claimed[id]=tm;tm.plan.push({door:id});if(ho)ot.handoff=ot.handoff.filter(x=>x!==it);log(st,tm.ops.find(o=>o.alive).name.replace(/[αβ]/,'')+'組が'+(ho?'相棒を担いで下がった組の':'倒れた組の')+st.L.rooms[dd.to].name+'を引き継ぐ','info');return true}}}return false}
// 開いているドアの前を通るときは、まだ確かめていない部屋の中へ銃口と目を向ける
// 戸口が開いている間、部屋の中のどこからも見通されない待ち位置（一番ドアに近い所）を探す
function safeSpot(st,d,side){const L=st.L;L.safe=L.safe||{};const key=d.id+side;if(L.safe[key])return L.safe[key];const idx=L.byRoom[d.to]||[];let best=null,bc=1e9;const lat=stackLat(st,d),fr=L.rooms[d.from];
  for(let a=-.32;a>=-1.25;a-=.155)for(const b of[lat,lat+.15,lat+.3]){const p=F(d,a,side*b);if(roomOf(L,p)===d.to)continue;if(fr&&!inRect(fr.r,p,.25))continue;let c=0;for(const i of idx){const q=L.cells[i].p;if(los(L.wg,q,p)||los(L.wg,q,add(p,mul(d.n,.2))))c++}
    const score=c*10+len(sub(p,F(d,-.32,side*lat)));if(score<bc){bc=score;best=p}if(c===0)break}
  return L.safe[key]=best||F(d,-.32,side*lat)}
function stepBack(st,o,d){if(typeof NOSB!=='undefined'&&NOSB)return;if(o.team.single&&!o.lead)return;const p=safeSpot(st,d,o.side),v=sub(p,o.pos),L=len(v);if(L>.05){o.pos=add(o.pos,mul(v,Math.min(L,3*DT)/L));if(!o.sb){o.sb=1;say(st,o,['下がる','戸口から離れる'])}}}
function doorWatch(st,o,rng,skip){const cl=st.cleared||{};let best=null,bd=rng||2.4;for(const d of Object.values(st.L.doors)){if(!st.open[d.id]||cl[d.to]||d===skip)continue;const v=sub(o.pos,d.c),dd=len(v);if(dd<bd&&dot(v,d.n)<-.1){bd=dd;best=d}}
  if(best&&o.dw!==best.id){o.dw=best.id;o.dwSkip=rnd()<o.S.doorSkip;if(o.dwSkip)advise(st,o,'door');else say(st,o,['ドア警戒','開いてる、見る','中を見ながら通る'])}else if(!best)o.dw=null;return best&&o.dwSkip?null:best}
function bound(st,tm,alive){const it=tm.bit,P=it.pts;if(alive.some(o=>o.state==='bmove'))return;
  if(it.rush&&tm.bi<P.length){const q=P[tm.bi];alive.forEach((o,j)=>{o.state='bmove';o.path=route(st,o.pos,add(q,[0,j?1:0]))});tm.bi++;if(tm.bi===1)say(st,alive[0],['一気に走るぞ！','遮蔽まで全員で走れ！']);return}
  if(tm.bi>=P.length&&it.noClear){tm.k++;for(const o of alive){o.state='hold';o.holdLook=it.look}nextItem(st,tm);return}
  if(tm.bi>=P.length){tm.phase='inside';for(const o of alive){o.state='cover';o.coverDir=ang(sub(it.look||tm.door.c,o.pos))}say(st,alive[0],['前進終わり、周りを確かめる','位置よし、残りを見る']);return}
  const m=alive[tm.bi%alive.length];m.state='bmove';m.path=route(st,m.pos,P[tm.bi]);say(st,m,['前進！','移動する、援護頼む','行く！']);
  for(const o of alive)if(o!==m){o.state='over';say(st,o,['援護する','カバー！','見てる、行け'])}}
function pickMover(alive,un){let best=null,bd=1e9;for(const o of alive){if(o.state!=='cover')continue;for(const c of un){const dd=len(sub(c,o.pos));if(dd<bd){bd=dd;best=o}}}return best}
function goLook(st,o,un){let c=null,bd=1e9;for(const u of un){const dd=len(sub(u,o.pos));if(dd<bd){bd=dd;c=u}}
  const C=st.L.cells,ci=C.findIndex(x=>x.p===c);st.tries=st.tries||{};st.tries[ci]=(st.tries[ci]||0)+1;if(st.tries[ci]>2){st.seen[ci]=1;if(st.seenIn)st.seenIn[ci]=1;return}
  const room=C[ci].room;let v=null,vd=1e9;for(const s of st.L.spots){if(s.room!==room)continue;const p=s.p;if(!los(st.ws,p,c)||len(sub(p,c))<.8)continue;const dd=len(sub(p,o.pos));if(dd<vd&&los(st.ws,o.pos,p)){vd=dd;v=p}}
  if(!v)for(const s of st.L.spots){if(s.room!==room||!los(st.ws,s.p,c))continue;const dd=len(sub(s.p,o.pos));if(dd<vd){vd=dd;v=s.p}}
  if(!v){st.seen[ci]=1;if(st.seenIn)st.seenIn[ci]=1;return}
  o.path=route(st,o.pos,v);o.looks=null;o.lookAt=c;o.state='clearing';say(st,o,['奥を見る、カバー頼む','死角を見てくる','棚の裏を見る']);if(o.mate&&o.mate.alive&&o.mate.state==='cover')say(st,o.mate,['カバーしてる','見てる、行け']);log(st,o.name+'が残った死角を確かめに動く')}
// 最後の部屋：ほかのドアと、入ってきたドア（後方）を押さえる
function assignHold(st,tm){const R=tm.door.to,alive=tm.ops.filter(o=>o.alive);const ds=Object.values(st.L.doors).filter(d=>(d.to===R||d.from===R)&&d!==tm.door);const list=[...ds,tm.door];
  alive.forEach((o,i)=>{const d=list[Math.min(i,list.length-1)],inw=d.to===R?1:-1;const lat=(i===list.length-1&&i>0)?.6:0;let p=F(d,inw*1.9,(o.side)*.9+lat);
    const r=st.L.rooms[R].r;p=[Math.min(r[2]-.5,Math.max(r[0]+.5,p[0])),Math.min(r[3]-.5,Math.max(r[1]+.5,p[1]))];
    o.path=route(st,o.pos,p);o.holdLook=d.c;o.state='tohold';say(st,o,[d.id+'ドアよし',d.id+'ドア押さえた'])})}

function detonate(st,b){b.det=true;st.fx.push({bang:b.p,t:st.t});log(st,'閃光弾が炸裂');
  for(const e of st.en)if(e.alive&&len(sub(e.pos,b.p))<=5.2&&los(st.ws,b.p,e.pos)){e.stun=st.t+1.9+rnd()*.5;e.stunEnd=e.stun;e.tgt=null;st.ev.stunned=(st.ev.stunned||0)+1}
  for(const o of st.ops)if(o.alive&&len(sub(o.pos,b.p))<=3.5&&los(st.ws,b.p,o.pos)){o.stun=st.t+.6;log(st,o.name+'も光を浴びた','bad');say(st,o,['まぶしい！','目が…！']);advise(st,o,'flash')}
  noise(st,b.p)}
function alertOne(st,e,pt,delay){if(!e.alive)return;if(st.t+delay<e.alertAt){e.alertAt=st.t+delay;e.apt=pt.slice()}}
// 物音：近くの敵が気づき、別の部屋の敵は音に近い自分の部屋のドアを狙って待つ
function noise(st,p,byEnemy){for(const tm of st.teams)if(tm.ops.some(o=>o.alive&&len(sub(o.pos,p))<14))tm.heard=true;
  // 見えていない所の物音には、手の空いている隊員が振り向く
  if(byEnemy)for(const o of st.ops){if(!o.alive||o.tgt||len(sub(o.pos,p))>25)continue;if(['bmove','move'].includes(o.state)&&st.L.rooms[roomOf(st.L,o.pos)]&&st.L.rooms[roomOf(st.L,o.pos)].open){o.heardAt=p.slice();o.heardT=st.t;o.downT=st.t+1;if(!o.downSaid||st.t-o.downSaid>4){o.downSaid=st.t;say(st,o,['撃たれてる、伏せ！','どこからだ！','止まれ、撃ってくる'])}continue}
    if(['cover','hold','stack','pod','watch','ready'].includes(o.state)){if(o.heardT==null||st.t-o.heardT>3)say(st,o,['後ろで音！','物音、確認する','今の音は？']);o.heardAt=p.slice();o.heardT=st.t}}
  const pr=roomOf(st.L,p);for(const e of st.en){if(!e.alive||len(sub(e.pos,p))>12)continue;
  if(e.room===pr)alertOne(st,e,p,0);else{const ds=Object.values(st.L.doors).filter(d=>d.to===e.room||d.from===e.room);const d=ds.reduce((b,x)=>!b||len(sub(x.c,p))<len(sub(b.c,p))?x:b,null);if(!e.alert&&e.alertAt>1e8)e.heard=true;alertOne(st,e,d?d.c:p,.25)}}}
function shot(st,a,b,col){st.fx.push({a:a.pos.slice(),b:b.pos.slice(),t:st.t,col})}

function stepEn(st,e){if(!e.alive||e.host)return;if(!e.alert&&st.t>=e.alertAt){e.alert=true;onAlert(st,e)}
  if(st.t<e.stun){e.tgt=null;e.moving=false;return}
  if(e.tgt&&(!e.tgt.alive||len(sub(e.tgt.pos,e.pos))>22||!seeBody(st.ws,e.pos,e.tgt.pos)))e.tgt=null;
  if(!e.tgt){const dr=st.L.defense?18:14;let o=spot(st,e,st.ops,(e.alert?70:55)*D2R,dr);if(o&&conceal(st,o)&&len(sub(o.pos,e.pos))>(st.L.defense?12:9))o=null;if(o){e.tgt=o;const pre=e.alert&&inCone(e.face,sub(o.pos,e.pos),15*D2R);
      e.react=pre?(e.heard?.32:.22)+rnd()*.08:e.alert?.5+rnd()*.2:.85+rnd()*.3;if(!e.alert){e.alert=true;e.alertAt=st.t;e.apt=o.pos.slice();onAlert(st,e)}}}
  if(e.tgt){const o=e.tgt,ta=ang(sub(o.pos,e.pos));e.face=turn(e.face,ta,7*DT);e.react-=DT;e.cool-=DT;e.moving=false;if(pkHidden(st,o))e.react=Math.max(e.react,.45+rnd()*.2);if(pkHidden(st,e))e.react=Math.max(e.react,.15);
    if(e.react<=0&&e.cool<=0&&Math.abs(wrap(ta-e.face))<8*D2R){e.cool=.34;shot(st,e,o,'en');noise(st,e.pos,true);o.shotAt={p:e.pos.slice(),t:st.t};attackRep(st,o,e.pos);
      const p=(o.speed>.4?.35:.5)*rangeF(len(sub(o.pos,e.pos)))*(conceal(st,o)?.6:1)*(o.proneT>st.t?.5:1)*(st.L.defense?(st.rescueOn?1:Math.min(1.8,1+st.t/(st.L.waves.accT||500))):1);if(rnd()<p){o.hp--;o.hitBy=e;o.hitT=st.t;if(o.hp<=0){o.alive=false;o.tgt=null;log(st,e.label+'の射撃で'+o.name+'が倒れた','bad');{const back=Math.abs(wrap(ang(sub(e.pos,o.pos))-o.face))>Math.PI/2,k=e.flanking?'dieFlank':back?'dieBack':['ready','waitbang','stack'].includes(o.state)?'dieDoor':o.speed>.4?'dieMove':'dieDuel';ev(st,o,k);
      if(!st.firstDeath){st.firstDeath=1;coach(st,{dieFlank:o.name+'は回り込んだ敵に後ろから撃たれた。来た方向を誰が見ていたか考えろ',dieBack:o.name+'は背中側の隅から撃たれた。入ってすぐの隅を相方と分担しろ',dieDoor:o.name+'は戸口の前で待つ間に撃たれた。開いたドアの線に立つな',dieMove:o.name+'は動きながらの撃ち合いで負けた。止まって撃て',dieDuel:o.name+'は撃ち合いで先を取られた。閃光弾で先手を取れ'}[k])}}for(const m of o.team.ops)if(m!==o&&m.alive)say(st,m,[o.name+'がやられた！',o.name+'ダウン！'])}else{log(st,o.name+'が被弾（負傷、動きが鈍る）','bad');say(st,o,['被弾！まだやれる','当たった！','くそ、撃たれた']);if(o.speed>.4||o.tgt)advise(st,o,'hitmove')}}}
    return}
  if(e.path.length){const q=e.path[0],v=sub(q,e.pos),L=len(v),sp=e.kind==='cover'?1.6:e.flanking?.95:e.alert?1.3:.7,s=sp*DT*(st.hz?HZ.spdEn(st,e):1);
    if(e.flanking&&e.path.length===e.openIdx&&!st.open[e.flank.door]){e.oT=(e.oT||0)+DT;e.face=turn(e.face,ang(sub(st.L.doors[e.flank.door].c,e.pos)),4*DT);e.moving=false;if(e.oT>.6){st.open[e.flank.door]=true;st.ws=walls(st);noise(st,e.pos,true);log(st,'巡回の敵が'+e.flank.door+'ドアから回り込んだ','bad')}return}
    if(L<=s){e.pos=q.slice();e.path.shift()}else{e.pos=add(e.pos,mul(v,s/L));e.face=turn(e.face,ang(v),5*DT)}e.moving=true}
  else{e.moving=false;if(e.flanking&&e.flank.look&&!e.lookSet){e.lookSet=1;e.apt=e.flank.look.slice();e.huntAt=st.t+3}
    // 回り込んだ先で誰も来なければ、隊員のいる方へ詰めていく
    if(e.flanking&&e.huntAt&&st.t>=e.huntAt){e.huntAt=st.t+2.5;const o=st.ops.filter(x=>x.alive).reduce((b,x)=>!b||len(sub(x.pos,e.pos))<len(sub(b.pos,e.pos))?x:b,null);if(o){const p=route(st,e.pos,o.pos);e.path=p.slice(0,2)}}
    if(e.kind==='patrol'&&!e.alert){e.path=[e.loop[e.li]];e.li=(e.li+1)%e.loop.length}
    else if(e.alert&&e.apt)e.face=turn(e.face,ang(sub(e.apt,e.pos)),3*DT)}}

function onAlert(st,e){
  if(e.kind==='cover'){e.path=route(st,e.pos,e.hide);log(st,'敵の一人が隅へ下がった','info')}
  else if(e.kind==='patrol'){const fl=e.flank;if(fl&&!st.open[fl.door]&&roomOf(st.L,e.pos)===e.room){const d=st.L.doors[fl.door],inw=d.to===e.room?1:-1;
      const pre=route(st,e.pos,F(d,inw*.7,0));e.flanking=true;e.path=[...pre,F(d,-inw*.8,0),...(fl.to?route(st,F(d,-inw*.8,0),fl.to):fl.path.map(p=>p.slice()))];e.openIdx=e.path.length-pre.length;log(st,'巡回の敵が'+fl.door+'ドアへ向かった','info')}
    else{e.path=[]}}}

return{los,roomOf,lookSectors,stopOp,cxGoT:cxGo,backCov,fieldOf,shapeSig,cxWant,SKILL_BASE:SKILL,affOf,coPt,rootOf,threatNear,treeOf,learn,expSummary,newGame,step,signal,ready,prep,SKILL,DT,GAP,seenRatio}
})();
if(typeof module!=='undefined')module.exports=CQB;
