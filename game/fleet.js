// 止まれない縦列の編隊戦（航空機どうし・船舶どうし。直線兵器だけ、誘導兵器なし）
// 機体・移動方法・武器は hazards.js の CAT の型をそのまま使う（fighter・warship・gunNose・gunBroadL/R）。
// ここに書くのは機体ごとの処理ではなく、抽象化した条件だけ：
//   移動    : 止まれない（vmin）、横にかけられる加速度（glat、旋回半径 = 速さ²/glat）、曲がると速さが落ちる（bleed）
//   キルゾーン: 武器の射界（arc）×射程。機首の細い円錐も、舷側の扇形も arc の違いだけ
//   当たる確率: 的の大きさ（rt×向きごとの被弾面積）と、弾が届くまでに相手が曲がってずれる距離＋散布、の比
//   ダメージレース: 1秒あたり何機（何隻）ぶんを削るか（与える量と受ける量）
// ドクトリン（ルールで書く）：
//   1. 編隊は縦一列。後ろの機は先頭の通った道を、決めた間隔でなぞる（止まれないので、詰まりすぎたら蛇行して間を取る）
//   2. 先頭は数手先まで「自分の列が相手のキルゾーンに入る量」と「相手の列を自分のキルゾーンに入れる量」を見積もり、
//      差がいちばん大きい曲がり方と速さを選ぶ（擦り合いを有利にする）
//   3. 射線に味方がいれば撃たない
//   4. 列の中の機は、相手が射界のすぐ外にいれば少しだけ向きをずらしてよい（nudge）
// 隊（編隊）ごとに回数で直す値：間隔 sp、先読みの長さ hz、攻めの重み aggr、ずらしてよい角度 nudge。
// 市街地を走る車両の縦列にも同じ型で使える：先頭の候補を「自由に曲がる」から「道の分かれ目を選ぶ」に替えるだけ（route、未実装）。
var FLEET=(function(){
'use strict';
const HZ=typeof HZM!=='undefined'?HZM:require('./hazards.js');
const CAT=HZ.CAT;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],mul=(a,k)=>[a[0]*k,a[1]*k],len=a=>Math.hypot(a[0],a[1]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1],ang=a=>Math.atan2(a[1],a[0]);
const dir=h=>[Math.cos(h),Math.sin(h)],perp=a=>[-a[1],a[0]];
const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
const D2R=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ref=(k,x)=>typeof x==='string'?CAT[k][x]:x;

// ステージ：同じ機体どうしで、西（A）と東（B）から向かい合って始める。arena は戦う範囲の半径（外へ出るほど先頭が嫌う）
const STAGES={
 air4:{key:'air4',name:'航空機 4対4',sub:'機首の円錐（機関砲）だけ',unit:'fighter',n:4,gap:6000,arena:9000,tmax:240,dt:.05},
 sea4:{key:'sea4',name:'船舶 4対4',sub:'舷側の扇形（艦砲）だけ',unit:'warship',n:4,gap:15000,arena:25000,tmax:1800,dt:.5},
 air32:{key:'air32',name:'航空機 32対32',sub:'機首の円錐（機関砲）だけ',unit:'fighter',n:32,gap:7000,arena:14000,tmax:360,dt:.05},
 sea32:{key:'sea32',name:'船舶 32対32',sub:'舷側の扇形（艦砲）だけ',unit:'warship',n:32,gap:16000,arena:35000,tmax:3600,dt:.5}
};
// 編隊の既定値（間隔 sp は巡航の旋回半径に対する割合、先読み hz は巡航で90度曲がる時間の何倍か、nudge は度）
const KNOB0={air:{sp:.35,stag:.1,hz:2,aggr:1,react:.25,tail:.3,nudge:6,brk:1,warn:15,free:1.5,freeL:1},water:{sp:.8,stag:0,hz:1.5,aggr:1,react:.5,tail:.3,nudge:10,brk:0,warn:15,free:0,freeL:0},ground:{sp:.5,stag:0,hz:1.5,aggr:1,react:.5,tail:.3,nudge:8,brk:1,warn:15,free:0,freeL:0}};
const KLIM={sp:[.15,1.5],stag:[0,.4],hz:[.8,4],aggr:[.5,2.5],react:[0,3],tail:[0,1.5],nudge:[0,20],brk:[0,1],warn:[1,45],free:[0,10],freeL:[0,1]};

// ---------- 当たる確率（抽象化した条件だけ） ----------
function expo(t,from){const pr=t.U.profile||{front:1,side:1,rear:1},rel=Math.abs(wrap(ang(sub(from,t.pos))-t.hdg)),c=Math.cos(rel);return c>=0?c*pr.front+(1-c)*pr.side:-c*pr.rear+(1+c)*pr.side}
function aspectName(t,from){const rel=Math.abs(wrap(ang(sub(from,t.pos))-t.hdg))/D2R;return rel<45?'front':rel>135?'rear':'side'}
// s: 撃つ側（pos,hdg,alat）、t: 的（pos,hdg,v,alat,U）。soft>0 なら先読み用に射界と射程の縁をなだらかにする
function pHit(s,W,t,soft,rs){const v=sub(t.pos,s.pos),d=len(v);if(d<1)return 0;let f=1;
  const rg=W.range;if(d>rg){if(!soft)return 0;f*=clamp(1-(d-rg)/(rg*(rs||.4)),0,1);if(f<=0)return 0}
  if(W.arc){const off=Math.abs(wrap(ang(v)-s.hdg-(W.arc.c||0)*D2R)),h=W.arc.half*D2R;if(off>h){if(!soft)return 0;f*=clamp(1-(off-h)/(soft*D2R),0,1);if(f<=0)return 0}}
  const tf=d/W.vm,R=t.U.rt*expo(t,s.pos),cr=Math.abs(Math.sin(t.hdg-ang(v)))*t.v,dev=Math.abs(t.alat||0)*tf*tf/2+.3*Math.abs(s.alat||0)*tf*tf/2+.1*cr*tf;// 横切る速さの見越しは1割ずれる
  return f*W.acc*R/(R+(W.disp||0)*d+dev)}
const shotsPerSec=W=>((W.salvo&&W.salvo.n)||1)/W.cd;
// i が j を1秒にどれだけ削るか（j の耐久に対する割合）
function rate(i,j,soft,rs){let r=0;for(const W of i.W){const p=pHit(i,W,j,soft,rs);if(p>0)r+=shotsPerSec(W)*p*(W.dmg||1)}return r/Math.max(1,j.hp)}

// ---------- 準備 ----------
function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function cruiseR(M){return M.v*M.v/M.glat}
function knobs(M,k){const b=Object.assign({},KNOB0[M.dom]||KNOB0.air,k||{});for(const x in KLIM)b[x]=clamp(b[x],KLIM[x][0],KLIM[x][1]);return b}
// opts: {A:{mode:'col'|'solo'|'chase', groups:1, k:{sp,hz,aggr,nudge}}, B:{...}, seed}
function newBattle(key,opts,rnd){const S=typeof key==='string'?STAGES[key]:key;opts=opts||{};const R=rnd||(opts.seed!=null?rng(opts.seed):Math.random);
  const U=ref('unit',S.unit),M=ref('move',U.move),W=U.weapons.map(w=>Object.assign({key:w},ref('weapon',w)));
  const st={S,U,M,t:0,dt:S.dt,R,units:[],groups:[],fx:[],log:[],pend:[],res:null,c:{shots:0,hits:0,front:0,side:0,rear:0,held:0}};
  const rc=cruiseR(M);
  for(const side of['A','B']){const o=Object.assign({mode:'col',groups:1},opts[side]||{}),K=knobs(M,o.k),sp=K.sp*rc;
    const base=side==='A'?[-S.gap/2,0]:[S.gap/2,0],h0=(side==='A'?0:Math.PI)+(R()-.5)*40*D2R,off=(R()-.5)*S.gap*.3;
    const G=o.mode==='col'?clamp(o.groups|0||1,1,S.n):S.n,per=Math.ceil(S.n/G),lat=Math.max(3*sp,rc*.8);
    const f=dir(h0),l=perp(f);let made=0;
    for(let g=0;g<G&&made<S.n;g++){const n=Math.min(per,S.n-made);made+=n;
      const head=add(add(base,[0,off]),mul(l,(g-(G-1)/2)*lat));
      const grp={i:st.groups.length,side,mode:o.mode,K,sp,mem:[],trail:[],plan:{a:0,vt:M.v,next:0},lead:null};
      for(let k=0;k<n;k++){const u={id:st.units.length,side,g:grp,U,M,W,pos:add(head,mul(f,-k*sp)),hdg:h0,v:M.v,alat:0,hp:U.hp,alive:true,cool:W.map(()=>R()*.5*W[0].cd),trk:W.map(()=>null),kills:0,hist:[]};st.units.push(u);grp.mem.push(u)}
      // 先頭の後ろに、列の長さぶんのまっすぐな道を最初から敷いておく
      for(let k=n+1;k>=0;k--)grp.trail.push({p:add(head,mul(f,-k*sp)),s:-k*sp});
      grp.s=0;st.groups.push(grp)}}
  return st}

// ---------- 道（先頭の通った跡） ----------
function pathAt(tr,fut,s){const A=fut&&fut.length&&s>=fut[0].s?fut:tr;if(s>=A[A.length-1].s){const a=A[A.length-1],b=A[A.length-2]||a,d=sub(a.p,b.p),l=len(d)||1;return{p:add(a.p,mul(d,(s-a.s)/l)),h:ang(d)}}
  if(A===fut&&s<fut[0].s)return pathAt(tr,null,s);let i=A.length-1;while(i>0&&A[i-1].s>s)i--;if(i===0)return{p:A[0].p.slice(),h:A.length>1?ang(sub(A[1].p,A[0].p)):0};
  const a=A[i-1],b=A[i],k=(s-a.s)/((b.s-a.s)||1);return{p:add(a.p,mul(sub(b.p,a.p),k)),h:ang(sub(b.p,a.p))}}
const alive=g=>g.mem.filter(u=>u.alive);
function leaderOf(st,g){const m=alive(g);if(!m.length)return null;const L=m[0];if(g.lead!==L){// 先頭がやられたら次の機が先頭になる。道は新しい先頭の位置までで切る
    if(g.lead){const s0=g.s-g.sp;g.trail=g.trail.filter(q=>q.s<=s0);if(!g.trail.length)g.trail=[{p:L.pos.slice(),s:s0}];const last=g.trail[g.trail.length-1];g.s=last.s+len(sub(L.pos,last.p));g.trail.push({p:L.pos.slice(),s:g.s})}
    g.lead=L}return L}

// ---------- 動き ----------
function physics(st,u,a,vt){const M=u.M,dt=st.dt;a=clamp(a,-1,1);u.alat=a*M.glat;u.hdg=wrap(u.hdg+u.alat/Math.max(1,u.v)*dt);
  u.v+=clamp(vt-u.v,-M.acc*dt,M.acc*dt)-(M.bleed||0)*Math.abs(a)*dt;u.v=clamp(u.v,M.vmin||0,M.v);u.pos=add(u.pos,mul(dir(u.hdg),u.v*dt))}
const tau=M=>.35*M.v/M.glat;// 向きを合わせる時定数（巡航で約20度曲がる時間）
// 相手が射界のすぐ外にいれば少しだけ向きをずらす（片側 nudge 度まで）
function nudgeOf(st,u){const nd=u.g.K.nudge*D2R;if(nd<=0)return 0;let best=0,bd=1e18;
  for(const e of st.units){if(!e.alive||e.side===u.side)continue;const v=sub(e.pos,u.pos),d=len(v);for(const W of u.W){if(d>W.range*1.1)continue;const off=wrap(ang(v)-u.hdg-(W.arc?(W.arc.c||0)*D2R:0)),h=W.arc?W.arc.half*D2R:Math.PI;if(Math.abs(off)<h+nd&&d<bd){bd=d;best=clamp(off,-nd,nd)}}}return best}
function steerTo(u,dh){return clamp(2*dh*u.v/(tau(u.M)*u.M.glat),-1,1)}
function follower(st,g,u,k,L){const M=u.M,sp=g.sp,sT=g.s-k*sp,T=pathAt(g.trail,null,sT),la=Math.max(sp*.25,u.v*tau(M)),A=pathAt(g.trail,null,Math.min(g.s,sT+la));
  const off=g.K.stag*sp*(k%2?1:-1)*(k>0?1:0),Tp=add(T.p,mul(perp(dir(T.h)),off));// 少しだけ左右に交互にずらす（前の機の真後ろだと射線がふさがる）
  const e=dot(sub(Tp,u.pos),dir(u.hdg));let vt=clamp(L.v+e/(2*tau(M)),M.vmin||0,M.v),aim=add(A.p,mul(perp(dir(A.h)),off));
  if(e<-sp*.25&&vt<=(M.vmin||0)+1e-6)aim=add(aim,mul(perp(dir(T.h)),Math.min(-e,sp)*(u.id%2?1:-1)));// 詰まりすぎ：止まれないので蛇行して間を取る
  const dh=wrap(ang(sub(aim,u.pos))-u.hdg)+nudgeOf(st,u);physics(st,u,steerTo(u,dh),vt)}
// 先頭の判断：曲がり方5通り×速さ2通りを先読みし、擦り合いの差がいちばん大きいものを選ぶ
const CANDA=[-1,-.5,0,.5,1];
function plan(st,g,L){const M=L.M,K=g.K,H=K.hz*(Math.PI/2)/(M.glat/M.v),NS=8,dt=H/NS,mem=alive(g),en=st.units.filter(e=>e.alive&&e.side!==g.side);
  if(!en.length)return{a:0,vt:M.v};
  // 相手は「こちらの一番近い機に、いちばん近い射界の中心を向けてくる」と見る（追いかけてくる相手を前提に、候補ごとに相手の動きも進める）
  const rg=Math.max(...L.W.map(W=>W.range)),dpref=rg*.6,ar=st.S.arena,soft=15+K.nudge;let best=null;const react=K.react*(Math.PI/2)/(M.glat/M.v);// 相手は react のあいだ今の曲がり方を続け、そのあと追ってくる
  // 候補：一定の曲がり方5通り×速さ2通り、または近い相手3機のどれかを（見越して）追う
  // 追う相手の候補：先頭に近い相手と、列のだれかを狙っている相手（最後尾の後ろに付いた相手など）
  const thr=e=>{let r=0;for(const i of mem)r+=rate(e,i,40,1.5);return r};
  const near=[...new Set(en.slice().sort((x,y)=>len(sub(x.pos,L.pos))-len(sub(y.pos,L.pos))).slice(0,2).concat(en.slice().sort((x,y)=>thr(y)-thr(x)).slice(0,2)))];
  const fr=st.units.filter(f=>f.alive&&f.side===g.side&&f.g!==g);
  const cands=[];for(const a of CANDA)for(const vt of[M.v,((M.vmin||0)+M.v)/2])cands.push({a,vt});for(const tu of near)cands.push({tu,vt:M.v});
  for(const C of cands){const vt=C.vt;let a=C.a||0,p=L.pos,h=L.hdg,v=L.v,s=g.s,give=0,take=0;const fut=[{p,s}];
    // 相手の列は先頭だけが追ってきて、後ろの機はその跡をなぞると見る（ばらばらの相手は1機ずつが追ってくる）
    const EG=st.groups.filter(q=>q.side!==g.side&&alive(q).length).map(q=>{const m=alive(q),col=q.mode!=='chase'&&m.length>1;return{q,col,s:q.s,fut:[],m:m.map(e=>({ref:e,pos:e.pos,hdg:e.hdg,v:e.v,alat:e.alat,U:e.U,W:e.W,hp:e.hp,M:e.M}))}});
    const ep=[].concat(...EG.map(x=>x.m));let me=null;
    for(let n=1;n<=NS;n++){// 先頭を進める（細かく刻んで速さの落ち方も入れる）
      if(C.tu){const E=ep.find(x=>x.ref===C.tu);if(E)a=pursueA({pos:p,hdg:h,v,M,W:L.W},E)}
      for(let q=0;q<4;q++){const d4=dt/4;h+=a*M.glat/Math.max(1,v)*d4;v=clamp(v+clamp(vt-v,-M.acc*d4,M.acc*d4)-(M.bleed||0)*Math.abs(a)*d4,M.vmin||0,M.v);p=add(p,mul(dir(h),v*d4));s+=v*d4}
      fut.push({p,s});const me0=me;me=[];for(let k=0;k<mem.length;k++){if(k===0){me.push({pos:p,hdg:h,v,alat:a*M.glat,U:L.U,W:L.W,hp:L.hp});continue}const q=pathAt(g.trail,fut,s-k*g.sp);me.push({pos:add(q.p,mul(perp(dir(q.h)),K.stag*g.sp*(k%2?1:-1))),hdg:q.h,v,alat:0,U:mem[k].U,W:mem[k].W,hp:mem[k].hp})}
      const tgt=(me0||me).concat(fr.map(f=>({pos:add(f.pos,mul(dir(f.hdg),f.v*dt*(n-1)))})));// 相手は、こちらの他の編隊も含めて一番近い機を追う
      for(const X of EG){const movers=X.col?[X.m[0]]:X.m;
        for(const E of movers){let T=null,td=1e18;for(const i of tgt){const d=len(sub(i.pos,E.pos));if(d<td){td=d;T=i}}
          const b=ang(sub(T.pos,E.pos));let dh=1e9;for(const w of E.W){const o=wrap(b-E.hdg-(w.arc?(w.arc.c||0)*D2R:0));if(Math.abs(o)<Math.abs(dh))dh=o}
          if(n*dt>react){const ea=clamp(2*dh*E.v/(tau(E.M)*E.M.glat),-1,1);E.alat=ea*E.M.glat}for(let q=0;q<4;q++){E.hdg+=E.alat/Math.max(1,E.v)*dt/4;E.pos=add(E.pos,mul(dir(E.hdg),E.v*dt/4))}}
        if(X.col){const E0=X.m[0];X.s+=E0.v*dt;if(!X.fut.length)X.fut.push({p:X.q.lead?X.q.lead.pos:E0.pos,s:X.q.s});X.fut.push({p:E0.pos,s:X.s});
          for(let k=1;k<X.m.length;k++){const q=pathAt(X.q.trail,X.fut,X.s-k*X.q.sp);X.m[k].pos=add(q.p,mul(perp(dir(q.h)),X.q.K.stag*X.q.sp*(k%2?1:-1)));X.m[k].hdg=q.h;X.m[k].alat=0}}}
      for(const i of me)for(const E of ep){give+=rate(i,E,soft)*dt;take+=rate(E,i,soft)*dt}}
    // 先読みの終わりの形も見る：そのあと誰が誰の後ろ（キルゾーンの延長）にいるか。逃げて相手に背中を向けたまま終わる手を嫌う
    let gw=0,tw=0;for(const i of me)for(const E of ep){gw+=rate(i,E,40,2.5);tw+=rate(E,i,40,2.5)}
    give+=gw*H*K.tail;take+=tw*H*K.tail;
    let dn=1e18;for(const E of ep)dn=Math.min(dn,len(sub(E.pos,p)));
    const ob=Math.max(0,len(p)-.7*ar)/ar;// 戦う範囲（守る空域・海域）から出るほど強く嫌う
    const sc=K.aggr*give-take-.03*Math.max(0,dn-dpref)/rg-4*ob*ob*mem.length;
    if(!best||sc>best.sc)best={a:C.a||0,tu:C.tu||null,vt,sc,give,take}}
  return best}
// 交戦の距離に入ったら列を解いて各機が追う（free：射程の何倍で解くか。0なら解かない）。相手が離れれば跡へ戻る
function engaged(st,u,f){const rg=u.W.reduce((a,W)=>Math.max(a,W.range),0)*f;for(const e of st.units)if(e.alive&&e.side!==u.side&&len(sub(e.pos,u.pos))<rg)return true;return false}
// 列を離れる：撃たれる側に一方的に入った機（相手のキルゾーンの中にいて、自分の射界にはだれもいない）は、列を離れて自分で先読みして避ける。
// 外れてから2秒たったら列（先頭の跡）へ戻る。止まれない機体で後ろを取られたときの「ブレーク」。
function breakOff(st,g,u){const en=st.units.filter(e=>e.alive&&e.side!==u.side);let tk=0,gv=0;for(const e of en){tk+=rate(e,u,g.K.warn,.3);gv+=rate(u,e,0)}
  if(tk>0&&gv===0)u.brkT=st.t+2;if(!(u.brkT>st.t))return false;
  if(!u.bg||st.t>=u.bg.plan.next){const q={side:u.side,mode:'solo',K:g.K,sp:g.sp,mem:[u],trail:[{p:sub(u.pos,mul(dir(u.hdg),g.sp)),s:-g.sp},{p:u.pos.slice(),s:0}],s:0};const P=plan(st,q,u);u.bg={plan:{a:P.a,tu:P.tu,vt:P.vt,next:st.t+(Math.PI/2)/(u.M.glat/u.M.v)/10}}}
  const P=u.bg.plan;physics(st,u,P.tu&&P.tu.alive?pursueA(u,P.tu):P.a+steerTo(u,nudgeOf(st,u)),P.vt);st.c.brkT=(st.c.brkT||0)+st.dt;return true}
// 相手を見越して追う：弾が届く時間だけ先の相手の位置に、いちばん近い射界の中心を向ける
function pursueA(u,t){const d=len(sub(t.pos,u.pos)),W=u.W[0],aimP=add(t.pos,mul(dir(t.hdg),t.v*d/W.vm)),b=ang(sub(aimP,u.pos));let dh=1e9;for(const w of u.W){const o=wrap(b-u.hdg-(w.arc?(w.arc.c||0)*D2R:0));if(Math.abs(o)<Math.abs(dh))dh=o}return steerTo(u,dh)}
// ルールなしの比べ役：一番近い相手に、いちばん近い射界の中心を向けて全速で追う（個別の機動）
function chase(st,u){const en=st.units.filter(e=>e.alive&&e.side!==u.side);if(!en.length)return physics(st,u,0,u.M.v);let t=null,td=1e18;for(const e of en){const d=len(sub(e.pos,u.pos));if(d<td){td=d;t=e}}
  physics(st,u,pursueA(u,t),u.M.v)}

// ---------- 撃つ ----------
function blocked(st,u,t,d){for(const f of st.units){if(f===u||!f.alive||f.side!==u.side)continue;const v=sub(f.pos,u.pos),df=len(v);if(df>=d)continue;const x=dot(v,sub(t.pos,u.pos))/d;if(x<=0)continue;const pp=Math.sqrt(Math.max(0,df*df-x*x));if(pp<f.U.rt*1.5+(u.W[0].disp||0)*df)return true}return false}
function fire(st,u){for(let w=0;w<u.W.length;w++){u.cool[w]-=st.dt;const tk=u.trk[w];if(tk){if(tk.e.alive&&pHit(u,u.W[w],tk.e,0)>0)tk.t+=st.dt*(1-.5*Math.abs(u.alat)/u.M.glat);else u.trk[w]=null}if(u.cool[w]>0)continue;const W=u.W[w];let best=null;
  for(const e of st.units){if(!e.alive||e.side===u.side)continue;const p=pHit(u,W,e,0);if(p>0&&(!best||p>best.p))best={e,p,d:len(sub(e.pos,u.pos))}}
  if(!best){u.cool[w]=0;u.trk[w]=null;continue}
  // 狙いを合わせる時間：同じ相手を射界に入れ続けるほど当たりやすい（aim 秒で満点）。自分が強く曲がっているあいだは合わせにくい
  const tk0=u.trk[w];if(!tk0||tk0.e!==best.e)u.trk[w]={e:best.e,t:0};
  if(blocked(st,u,best.e,best.d)){st.c.held++;u.cool[w]=Math.min(W.cd,.25);continue}// 射線に味方：撃たない
  const tq=W.aim?clamp(u.trk[w].t/W.aim,.15,1):1,n=(W.salvo&&W.salvo.n)||1;let hit=0;for(let i=0;i<n;i++)if(st.R()<best.p*tq)hit++;u.cool[w]=W.cd;st.c.shots+=n;
  const asp=aspectName(best.e,u.pos);st.fx.push({a:u.pos.slice(),b:best.e.pos.slice(),t:st.t,hit:hit>0,side:u.side});
  if(hit){st.c.hits+=hit;st.c[asp]+=hit;st.pend.push({u,e:best.e,d:hit*(W.dmg||1),asp})}}}
// 撃ち合いは同時：その刻みに撃った弾を全部数えてから被害を入れる（先に処理した側が得をしないように）
function applyHits(st){for(const h of st.pend){const e=h.e;if(!e.alive)continue;e.hp-=h.d;if(e.hp<=0){e.alive=false;h.u.kills++;st.log.push({t:st.t,by:h.u.id,who:e.id,asp:h.asp,lead:h.u.g.lead===h.u,side:h.u.side})}}st.pend=[]}

function step(st){if(st.res)return;const S=st.S;
  const order=st.groups.slice();if(Math.round(st.t/st.dt)%2)order.reverse();// 動く順を毎刻み入れ替える
  for(const g of order){const L=leaderOf(st,g);if(!L)continue;
    if(g.mode==='chase'){for(const u of alive(g))chase(st,u);continue}
    if(st.t>=g.plan.next){const P=plan(st,g,L);g.plan={a:P.a,tu:P.tu,vt:P.vt,next:st.t+(Math.PI/2)/(L.M.glat/L.M.v)/10,sc:P.sc}}
    const m=alive(g);if(g.mode==="col"&&g.K.free>0&&g.K.freeL&&engaged(st,L,g.K.free))chase(st,L);else physics(st,L,g.plan.tu&&g.plan.tu.alive?pursueA(L,g.plan.tu):g.plan.a+steerTo(L,nudgeOf(st,L)),g.plan.vt);g.s+=L.v*st.dt;g.trail.push({p:L.pos.slice(),s:g.s});
    const keep=g.s-(m.length+3)*g.sp;let cut=0;while(cut<g.trail.length-2&&g.trail[cut+1].s<keep)cut++;if(cut>0)g.trail.splice(0,cut);
    for(let k=1;k<m.length;k++){const u=m[k];if(g.K.free>0&&engaged(st,u,g.K.free)){chase(st,u);continue}if(g.K.brk&&breakOff(st,g,u))continue;follower(st,g,u,k,L)}}
  for(const u of st.units)if(u.alive)fire(st,u);applyHits(st);
  st.t+=st.dt;
  if(Math.floor(st.t/ (S.tmax/240))!==Math.floor((st.t-st.dt)/(S.tmax/240)))for(const u of st.units){if(u.alive){u.hist.push(u.pos.slice());if(u.hist.length>40)u.hist.shift()}}
  st.fx=st.fx.filter(f=>st.t-f.t<(S.dt<.2?.4:6));
  const nA=st.units.filter(u=>u.alive&&u.side==='A').length,nB=st.units.filter(u=>u.alive&&u.side==='B').length;
  if(!nA||!nB||st.t>=S.tmax){const hpS=s=>st.units.filter(u=>u.side===s&&u.alive).reduce((a,u)=>a+u.hp/u.U.hp,0);
    st.res={t:st.t,A:nA,B:nB,win:nA>nB?'A':nB>nA?'B':hpS('A')>hpS('B')+.01?'A':hpS('B')>hpS('A')+.01?'B':'draw',end:!nA||!nB?'wipe':'time',firstKill:st.log.length?st.log[0].t:null}}}
function run(key,opts,seed){const st=newBattle(key,opts,rng(seed));while(!st.res)step(st);return st}
// X と Y を同じ乱数の場面で、東西を入れ替えて2回ずつ戦わせる（西と東の有利不利を消す）
function duel(key,X,Y,n,seed0){let w=0,l=0,d=0,sx=0,sy=0,T=0;const c={front:0,side:0,rear:0,hits:0,shots:0,held:0};
  for(let i=0;i<n;i++)for(const sw of[0,1]){const st=run(key,sw?{A:Y,B:X}:{A:X,B:Y},(seed0||1000)+i*7919);const mx=sw?'B':'A',my=sw?'A':'B';
    if(st.res.win===mx)w++;else if(st.res.win===my)l++;else d++;sx+=st.res[mx];sy+=st.res[my];T+=st.res.t;for(const k in c)c[k]+=st.c[k]}
  const m=2*n;return{w,l,d,sx:sx/m,sy:sy/m,t:T/m,c}}

// ---------- 描く（ページ用） ----------
function draw(st,cx,Wd,Ht,view){const S=st.S,sc=Math.min(Wd,Ht)/(2*S.arena*1.05)*(view&&view.zoom||1),c0=view&&view.c||[0,0],X=p=>Wd/2+(p[0]-c0[0])*sc,Y=p=>Ht/2+(p[1]-c0[1])*sc;
  cx.fillStyle=st.M.dom==='water'?'#0e2233':'#18222e';cx.fillRect(0,0,Wd,Ht);
  cx.strokeStyle='rgba(255,255,255,.12)';cx.setLineDash([4,6]);cx.beginPath();cx.arc(X([0,0]),Y([0,0]),S.arena*sc,0,7);cx.stroke();cx.setLineDash([]);
  const col=s=>s==='A'?'#4f9bd9':'#d0473b',fan=s=>s==='A'?'rgba(79,155,217,.10)':'rgba(208,71,59,.10)';
  for(const u of st.units){if(!u.alive)continue;// キルゾーン
    for(const W of u.W){const c=u.hdg+(W.arc?(W.arc.c||0)*D2R:0),h=W.arc?W.arc.half*D2R:Math.PI;cx.fillStyle=fan(u.side);cx.beginPath();cx.moveTo(X(u.pos),Y(u.pos));cx.arc(X(u.pos),Y(u.pos),W.range*sc,c-h,c+h);cx.closePath();cx.fill()}}
  for(const g of st.groups){if(g.mode==='chase'||!alive(g).length)continue;cx.strokeStyle=g.side==='A'?'rgba(79,155,217,.35)':'rgba(208,71,59,.35)';cx.beginPath();g.trail.forEach((q,i)=>i?cx.lineTo(X(q.p),Y(q.p)):cx.moveTo(X(q.p),Y(q.p)));cx.stroke()}
  for(const u of st.units){if(u.hist.length<2)continue;cx.strokeStyle=u.alive?(u.side==='A'?'rgba(79,155,217,.18)':'rgba(208,71,59,.18)'):'rgba(140,140,140,.15)';cx.beginPath();u.hist.forEach((p,i)=>i?cx.lineTo(X(p),Y(p)):cx.moveTo(X(p),Y(p)));if(u.alive)cx.lineTo(X(u.pos),Y(u.pos));cx.stroke()}
  for(const f of st.fx){cx.strokeStyle=f.hit?'rgba(255,220,120,.9)':'rgba(255,255,255,.25)';cx.beginPath();cx.moveTo(X(f.a),Y(f.a));cx.lineTo(X(f.b),Y(f.b));cx.stroke()}
  for(const u of st.units){const z=Math.max(5,u.U.rt*sc*(st.M.dom==='water'?3:1));cx.save();cx.translate(X(u.pos),Y(u.pos));cx.rotate(u.hdg);cx.fillStyle=u.alive?col(u.side):'#555';
    if(st.M.dom==='air'){cx.beginPath();cx.moveTo(z*1.3,0);cx.lineTo(-z,z*.8);cx.lineTo(-z*.5,0);cx.lineTo(-z,-z*.8);cx.closePath();cx.fill()}else{cx.beginPath();cx.moveTo(z*1.6,0);cx.lineTo(z*.6,z*.45);cx.lineTo(-z*1.3,z*.45);cx.lineTo(-z*1.3,-z*.45);cx.lineTo(z*.6,-z*.45);cx.closePath();cx.fill()}
    cx.restore();if(u.alive&&u.g.lead===u&&u.g.mode!=='chase'){cx.strokeStyle='#fff';cx.beginPath();cx.arc(X(u.pos),Y(u.pos),z*1.8,0,7);cx.stroke()}}
  cx.fillStyle='#ddd';cx.font='13px sans-serif';cx.textAlign='left';const nA=st.units.filter(u=>u.alive&&u.side==='A').length,nB=st.units.filter(u=>u.alive&&u.side==='B').length;
  cx.fillText(S.name+'　'+st.t.toFixed(0)+'秒　青 '+nA+'　赤 '+nB,10,18)}

return{STAGES,KNOB0,KLIM,newBattle,step,run,duel,draw,rng,pHit,cruiseR}
})();
if(typeof module!=='undefined')module.exports=FLEET;
