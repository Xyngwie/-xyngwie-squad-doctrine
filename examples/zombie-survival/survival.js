// ゾンビ・サバイバル：分隊モジュール（game/ace.js）を「外のゲーム」として使う事例。
// エンジン内部には触れず、公開された窓口（Ace.session・Ace.world・setEnemies・shots・hit・disable・orders・decisions・events）だけを使う。
// 画面に依存しない本体。Node でもブラウザでも動く（描画は ui.html）。
(function(root,factory){if(typeof module!=='undefined'&&module.exports)module.exports=factory();else root.Survival=factory()})(typeof self!=='undefined'?self:this,function(){
'use strict';
const CELL=.5,PR=.28,ZR=.3;
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const inRect=(p,r,m)=>p[0]>r[0]+(m||0)&&p[0]<r[2]-(m||0)&&p[1]>r[1]+(m||0)&&p[1]<r[3]-(m||0);
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function segX(a,b,c,d){const r=[b[0]-a[0],b[1]-a[1]],s=[d[0]-c[0],d[1]-c[1]],den=r[0]*s[1]-r[1]*s[0];if(Math.abs(den)<1e-9)return null;const q=[c[0]-a[0],c[1]-a[1]],t=(q[0]*s[1]-q[1]*s[0])/den,u=(q[0]*r[1]-q[1]*r[0])/den;return t>=0&&t<=1&&u>=0&&u<=1?t:null}
function rayRect(a,b,r){let t0=0,t1=1;const d=[b[0]-a[0],b[1]-a[1]];for(let k=0;k<2;k++){const lo=r[k],hi=r[k+2];if(Math.abs(d[k])<1e-9){if(a[k]<lo||a[k]>hi)return null;continue}let ta=(lo-a[k])/d[k],tb=(hi-a[k])/d[k];if(ta>tb)[ta,tb]=[tb,ta];t0=Math.max(t0,ta);t1=Math.min(t1,tb);if(t0>t1)return null}return t0}
const SQUAD_COLORS={'1α':'blue','1β':'teal','2α':'purple'};

// ---------- 地図：壁・歩ける所・ゾンビの道しるべ ----------
function geometry(w,L,fences){
  const segs=[],fseg=(fences||[]).map(f=>f.seg);
  // 部屋の壁（ドアの所は開ける）。ドアの幅は engine.js の既定（片側0.45m）か World の width
  for(const id in L.rooms){const[x0,y0,x1,y1]=L.rooms[id].r;const edges=[[[x0,y0],[x1,y0]],[[x1,y0],[x1,y1]],[[x0,y1],[x1,y1]],[[x0,y0],[x0,y1]]];
    for(const[a,b]of edges){const horiz=a[1]===b[1];let cuts=[];
      for(const dk in L.doors){const d=L.doors[dk],g=d.gap||.45;if(horiz&&Math.abs(d.c[1]-a[1])<.05&&d.c[0]>a[0]&&d.c[0]<b[0])cuts.push([d.c[0]-g,d.c[0]+g]);if(!horiz&&Math.abs(d.c[0]-a[0])<.05&&d.c[1]>a[1]&&d.c[1]<b[1])cuts.push([d.c[1]-g,d.c[1]+g])}
      cuts.sort((p,q)=>p[0]-q[0]);let s=horiz?a[0]:a[1];const e=horiz?b[0]:b[1];
      for(const c of cuts){if(c[0]>s)segs.push(horiz?[[s,a[1]],[c[0],a[1]]]:[[a[0],s],[a[0],c[0]]]);s=Math.max(s,c[1])}
      if(e>s)segs.push(horiz?[[s,a[1]],[e,a[1]]]:[[a[0],s],[a[0],e]])}}
  for(const s of L.extra||[])segs.push([s[0].slice(),s[1].slice()]);
  // 部屋どうしが接している所は二重の壁になるが、当たり判定には差がない
  const obst=(L.obst||[]).map(r=>r.slice());
  const areas=Object.values(L.rooms).map(r=>r.r).concat(L.halls||[]);
  const GW=Math.ceil(L.W/CELL),GH=Math.ceil(L.H/CELL);const walk=new Uint8Array(GW*GH);
  for(let gy=0;gy<GH;gy++)for(let gx=0;gx<GW;gx++){const p=[(gx+.5)*CELL,(gy+.5)*CELL];if(areas.some(r=>inRect(p,r,.15))&&!obst.some(r=>inRect(p,[r[0]-.2,r[1]-.2,r[2]+.2,r[3]+.2])))walk[gy*GW+gx]=1}
  const NB=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]];
  const link=new Uint8Array(GW*GH);   // ビットごとに、その向きの隣へ壁を抜けずに行けるか
  for(let gy=0;gy<GH;gy++)for(let gx=0;gx<GW;gx++){const i=gy*GW+gx;if(!walk[i])continue;const a=[(gx+.5)*CELL,(gy+.5)*CELL];
    NB.forEach(([dx,dy],k)=>{const nx=gx+dx,ny=gy+dy;if(nx<0||ny<0||nx>=GW||ny>=GH||!walk[ny*GW+nx])return;if(dx&&dy&&(!walk[gy*GW+nx]||!walk[ny*GW+gx]))return;const b=[(nx+.5)*CELL,(ny+.5)*CELL];
      // 隣のマスへの線と、少しずらした線の両方が壁を抜けないときだけつなぐ（壁ぎわをすり抜けないように）
      for(const s of segs){if(segX(a,b,s[0],s[1])!=null)return}for(const s of fseg){if(segX(a,b,s[0],s[1])!=null)return}link[i]|=1<<k})}
  const cellOf=p=>{const gx=Math.max(0,Math.min(GW-1,Math.floor(p[0]/CELL))),gy=Math.max(0,Math.min(GH-1,Math.floor(p[1]/CELL)));return gy*GW+gx};
  const roomAt=p=>{for(const id in L.rooms)if(inRect(p,L.rooms[id].r))return id;return null};
  return {segs,fseg,obst,GW,GH,walk,link,NB,cellOf,roomAt,
    los(a,b){for(const s of segs)if(segX(a,b,s[0],s[1])!=null)return false;return true},
    // 弾：壁か遮蔽物で止まる所までの割合
    rayStop(a,b){let t=1;for(const s of segs){const u=segX(a,b,s[0],s[1]);if(u!=null&&u<t)t=u}for(const r of obst){const u=rayRect(a,b,r);if(u!=null&&u<t)t=u}return t},
    flow(targets){const D=new Float32Array(GW*GH).fill(1e9),Q=[];for(const p of targets){const c=cellOf(p);if(walk[c]){D[c]=0;Q.push(c)}}
      // 小さい地図なので、素朴な重みつき幅優先で十分
      for(let qi=0;qi<Q.length;qi++){const i=Q[qi],gx=i%GW,gy=(i/GW)|0;for(let k=0;k<8;k++){if(!(link[i]>>k&1))continue;const j=(gy+NB[k][1])*GW+gx+NB[k][0],nd=D[i]+NB[k][2];if(nd<D[j]-1e-6){D[j]=nd;Q.push(j)}}}
      return D},
    randomIn(r,rnd){for(let k=0;k<60;k++){const p=[r[0]+.6+rnd()*(r[2]-r[0]-1.2),r[1]+.6+rnd()*(r[3]-r[1]-1.2)];if(walk[cellOf(p)])return p}return[(r[0]+r[2])/2,(r[1]+r[3])/2]}}}

// 当たり判定：円を壁と遮蔽物から押し出す
function collide(G,p,r){for(let it=0;it<3;it++){for(const s of G.segs.concat(G.fseg)){const[a,b]=s,d=[b[0]-a[0],b[1]-a[1]],l2=d[0]*d[0]+d[1]*d[1];let t=l2?((p[0]-a[0])*d[0]+(p[1]-a[1])*d[1])/l2:0;t=Math.max(0,Math.min(1,t));const q=[a[0]+d[0]*t,a[1]+d[1]*t],v=[p[0]-q[0],p[1]-q[1]],l=Math.hypot(v[0],v[1]);if(l<r){if(l<1e-6){p[0]+=r;continue}p[0]=q[0]+v[0]/l*r;p[1]=q[1]+v[1]/l*r}}
  for(const o of G.obst){const q=[Math.max(o[0],Math.min(o[2],p[0])),Math.max(o[1],Math.min(o[3],p[1]))],v=[p[0]-q[0],p[1]-q[1]],l=Math.hypot(v[0],v[1]);if(l<r){if(l<1e-6){p[1]=o[1]-r;continue}p[0]=q[0]+v[0]/l*r;p[1]=q[1]+v[1]/l*r}}}return p}

// ---------- ゲーム ----------
function create(Ace,BLOCKS,opt){opt=opt||{};const ET=opt.EnvTactics||(typeof EnvTactics!=='undefined'?EnvTactics:null);
  const rnd=mulberry(opt.seed==null?(Date.now()&0xffffff):opt.seed);
  const g={Ace,BLOCKS,rnd,lv:0,tut:opt.tutorial!==false&&!!BLOCKS.tutorial,phase:'play',t:0,log:[],kills:0,
    pool:150,res:0,meds:1,
    player:{pos:[0,0],face:0,hp:6,max:6,mag:15,magMax:15,reload:0,cool:0,alive:true,step:0,moving:false},
    roster:[{name:'1α',hp:2,mag:30,alive:true},{name:'1β',hp:2,mag:30,alive:true},{name:'2α',hp:2,mag:30,alive:true}],
    shop:null,shotsFx:[],corpses:[],gaps:{},booms:[],throws:[],bubbles:[],pending:[]};
  const say=(msg,kind)=>{g.log.push({t:g.t,kind:kind||'info',msg});if(g.log.length>200)g.log.splice(0,g.log.length-200)};
  // 窓口が足りなかった所は、ゲーム側で無理に埋めずに数えて残す（README の「足りない窓口」）
  const gap=(k,msg)=>{if(!g.gaps[k]){g.gaps[k]={count:0,msg};}g.gaps[k].count++};
  g.say=say;

  // 分隊に地図を渡して任務を始める。starts は隊員の出発点（生きている隊員の順）
  function startSession(ew,starts){const L=Ace.world.toLevel(ew);
    // 出発点が渡す地図の歩ける所から外れていたら（窓ぎわなど）、いちばん近い歩ける所へ寄せる
    const A=Object.values(L.rooms).map(r=>r.r).concat(L.halls||[]);
    starts=starts.map(p=>{if(A.some(r=>inRect(p,r,.3)))return p;let best=null,bd=1e9;for(const r of A){const q=[Math.max(r[0]+.5,Math.min(r[2]-.5,p[0])),Math.max(r[1]+.5,Math.min(r[3]-.5,p[1]))],d=dist(p,q);if(d<bd){bd=d;best=q}}return best||p});
    // World v1 は隊員の出発点が奇数だと1人足して2人組にそろえる。AI 3人にするため、ステージの形（公開の入力形式）で組を作り直す
    const alive=g.roster.filter(m=>m.alive),teams=[];
    for(let i=0;i<alive.length;i+=2){const two=alive.slice(i,i+2);teams.push({spawn:two.map((m,k)=>(starts[i+k]||starts[0]).slice()),plan:[],names:two.map(m=>m.name)})}
    if(alive.length%2===1)gap('oddSquad','World v1 で隊員を3人（奇数）にできない。squad.start が奇数だと1人足される');
    L.teams=teams;L.tmax=ew.timeLimit||1500;
    g.S=Ace.session(L,{seed:Math.floor(rnd()*1e9),skill:'ace'});
    // 区画をまたいだ負傷は、外から撃たれた扱いで引き継ぐ（手当ての口はないので、区画の合間の手当てだけゲーム側で行う）
    const snap=g.S.snapshot();g.ids={};
    for(const m of snap.members){g.ids[m.name]=m.id;const r=g.roster.find(x=>x.name===m.name);if(r&&r.hp<2)g.S.hit(m.id)}
    g.S.events();g.S.decisions();g.snap=g.S.snapshot();g.reloadAI={};
    if(alive.length===1){gap('soloSquad','隊員が1人だけだと、分隊は任務を始めずにすぐ「全部終わった」とする（建物に入らない）');say(alive[0].name+'だけでは、分隊は建物に入らない（1人では任務を始めない）。夜明けに資源8で仲間を呼べる','bad')}}
  function startBlock(){
    const b=g.tut?BLOCKS.tutorial:BLOCKS[g.lv%BLOCKS.length];g.block=b;const w=b.world||b;g.world=w;g.night=g.tut?0:g.lv+1;
    g.Lg=Ace.world.toLevel(w);g.fences=(b.fences||[]).map(f=>Object.assign({},f));g.G=geometry(w,g.Lg,g.fences);g.gateOpen=!b.gate;
    g.phaseI=0;const ew=b.phases?b.phases[0]:b;startSession(ew,ew.squad.start);
    g.player.pos=w.player.slice();g.player.face=0;g.player.alive=g.player.hp>0;
    g.env=ET?ET.create():null;g.envT=0;for(const m of g.roster)m.bomb=1;g.booms=[];g.throws=[];g.bubbles=[];g.pending=[];g.scriptI=0;g.hint=null;g.hintT=0;
    g.devices=(b.devices||[]).map((d,i)=>{const pos=d.pos||[(d.rect[0]+d.rect[2])/2,(d.rect[1]+d.rect[3])/2];return Object.assign({id:'d'+i,pos,ready:true,hp:d.kind==='car'?4:1,label:{car:'車',chandelier:'シャンデリア',stairs:'外階段'}[d.kind],radius:{car:3.5,chandelier:2.2,stairs:2.6}[d.kind],use:'shoot'},d,{pos})});
    g.zombies=[];g.loot=[];g.zid=0;g.spawnT=b.tutorial?1e9:20;g.flowT=0;g.flowD=null;g.corpses=[];g.shotsFx=[];g.seen={};g.phase='play';g.blockT=0;g.waveDone=!b.zombies;
    if(b.zombies){g.waveAt=b.zombiesAt||0;for(const z of b.zombies)if(z.dormant)addZombie(z.at,'dormant');for(const it of b.loot||[])addLoot(it.at.slice(),it.kind)}
    else{
    // 建物ごとに、中で眠っているゾンビと物資を置く
    for(const id in g.Lg.rooms){const r=g.Lg.rooms[id].r,area=(r[2]-r[0])*(r[3]-r[1]);
      const nz=Math.min(4,1+(g.lv>0&&rnd()<.5?1:0)+Math.floor(g.lv/2)+(area>110?1:0));for(let k=0;k<nz;k++)addZombie(g.G.randomIn(r,rnd),'dormant');
      const nl=2+(rnd()<.5?1:0);for(let k=0;k<nl;k++){const x=rnd();addLoot(g.G.randomIn(r,rnd),x<.45?'ammo':x<.85?'res':'med')}}
    for(const h of g.Lg.halls){if(rnd()<.6)addLoot(g.G.randomIn(h,rnd),rnd()<.5?'ammo':'res')}}
    say(b.tutorial?'避難所。仲間3人と小部屋にいる。窓の外からゾンビが来る':'夜'+g.night+'：'+w.name+'。隊員は建物を1軒ずつ確かめる。あなたは物資を拾い、ゾンビを倒して生き延びる','good')}
  // 閉ざされた扉を開ける：地図が変わるので、分隊には開いたあとの地図で任務を渡し直す（途中で地図を変える口がない）
  function openGate(){const b=g.block;if(g.gateOpen||!b.gate)return;g.gateOpen=true;g.fences=g.fences.filter(f=>f.until!==b.gate.id);g.G=geometry(g.world,g.Lg,g.fences);g.flowD=null;
    gap('mapChange','任務の途中で地図を変えられない（扉を開ける・バリケードを外す）。新しい地図で任務を渡し直した');
    const pos=g.roster.filter(m=>m.alive).map(m=>{const s2=g.snap.members.find(x=>x.name===m.name);return s2?s2.pos.slice():b.phases[1].squad.start[0]});
    g.phaseI=1;startSession(b.phases[1],pos);g.scriptI=0;g.blockT=0;g.spawnT=8;
    say('あなたが'+b.gate.label+'を開けた。仲間が通れる','good');bubble('1α','扉が開いた、行くぞ！',2.5);g.hint='チュートリアル完了！ ここからは仲間と一緒に建物を確かめよう';g.hintT=5;g.tutDone=true}
  function addZombie(p,state){const runner=!g.tut&&g.lv>=2&&rnd()<.18;g.zombies.push({id:'z'+(g.zid++),pos:p.slice(),hp:runner?2:2+Math.floor((g.lv+1)/2),speed:runner?2.1:.85+rnd()*.35+g.lv*.05,state,atk:0,face:rnd()*6.28,step:rnd()*4,alive:true,runner,tgt:null})}
  function script(){if(g.block.zombies&&!g.waveDone&&g.blockT>=g.waveAt){g.waveDone=true;for(const z of g.block.zombies)if(!z.dormant){addZombie(z.at,'hunt');const n=g.zombies[g.zombies.length-1];if(z.lure)n.lure=z.lure;if(z.hp)n.hp=z.hp}}
    const S2=(g.block.tutorial?(g.gateOpen?g.block.afterGate:null):g.block.script)||[];while(g.scriptI<S2.length&&g.blockT>=S2[g.scriptI].t){const w=S2[g.scriptI++];for(let k=0;k<w.n;k++)addZombie([w.at[0]+(rnd()-.5)*2.4,w.at[1]+(rnd()-.5)*2.4],'hunt')}}
  const bubble=(who,text,sec)=>{g.bubbles=g.bubbles.filter(b=>b.who!==who);g.bubbles.push({who,text,t:sec||2.2})};
  // 押されているとき、周りの物を使うかを窓口の案（game/env-tactics.js）に決めてもらい、ゲームの決まりで実行する
  function envTactics(dt){if(!g.env||g.phase!=='play'||g.block.tutorial&&!g.gateOpen)return;g.envT-=dt;if(g.envT>0)return;g.envT=.25;
    const O=g.S.orders();const members=g.snap.members.filter(m=>m.alive).map(m=>{const r=g.roster.find(x=>x.name===m.name),o=O.find(x=>x.id===m.id);return{id:m.id,name:m.name,pos:m.pos,alive:true,canFire:!!r&&r.mag>0&&!g.reloadAI[m.name]&&!(o&&o.cannot&&o.cannot.fire),carry:{bomb:r?r.bomb:0}}});
    const D=g.env.decide({t:g.t,members,friends:g.player.alive?[{pos:g.player.pos,name:'あなた'}]:[],enemies:g.zombies.filter(z=>z.alive&&z.state==='hunt').map(z=>({id:z.id,pos:z.pos,alive:true})),
      devices:g.devices.filter(d=>d.ready),carried:{bomb:{label:'爆弾',radius:3}},ammo:g.pool,los:(a,b)=>g.G.los(a,b)});
    for(const d of D){const m=g.snap.members.find(x=>x.id===d.memberId);if(!m)continue;
      const short=d.use==='throw'?'爆弾を投げる！':d.label+'を撃つ！ 下がれ！';g.S.disable(d.memberId,{seconds:.8,what:['fire'],why:short});bubble(m.name,short,2.4);say(d.why,'tactic');
      if(d.use==='throw'){const r=g.roster.find(x=>x.name===m.name);if(r)r.bomb--;g.throws.push({a:m.pos.slice(),b:d.at.slice(),t:0,dur:.7})}
      else{const dv=g.devices.find(x=>x.id===d.deviceId);g.shotsFx.push({a:m.pos.slice(),b:dv.pos.slice(),t:.12,ai:true});g.pending.push({t:.15,dev:dv})}}}
  function trigger(dv,by){if(!dv.ready)return;dv.ready=false;dv.broken=true;explode(dv.pos,dv.radius,dv.kind);if(by)say(by+'が'+dv.label+'を'+(dv.kind==='car'?'爆発させた':'落とした'),'tactic');
    if(dv.kind==='car')for(const o of g.devices)if(o.ready&&o.kind==='car'&&dist(o.pos,dv.pos)<dv.radius+1.5)g.pending.push({t:.35,dev:o})}
  function explode(at,r,kind){g.booms.push({pos:at.slice(),r,t:0,dur:kind==='car'||kind==='bomb'?.7:.5,kind});noise(at,20);let n=0;
    for(const z of g.zombies)if(z.alive&&dist(z.pos,at)<=r){z.hp-=8;if(z.hp<=0){killZombie(z);n++}}
    if(g.player.alive&&dist(g.player.pos,at)<=r){g.player.hp-=2;say('爆発に巻き込まれた（残り'+Math.max(0,g.player.hp)+'）','bad');if(g.player.hp<=0)g.player.alive=false}
    for(const m of g.snap.members)if(m.alive&&dist(m.pos,at)<=r)hurtMember(m.id,'爆発に巻き込まれた');
    if(n)say(n+'体をまとめて倒した','good')}
  function effects(dt){for(const p of g.pending)p.t-=dt;const go=g.pending.filter(p=>p.t<=0);g.pending=g.pending.filter(p=>p.t>0);for(const p of go)trigger(p.dev,p.by);
    for(const th of g.throws){th.t+=dt;if(th.t>=th.dur&&!th.done){th.done=true;explode(th.b,3,'bomb')}}g.throws=g.throws.filter(x=>!x.done);
    for(const b of g.booms)b.t+=dt;g.booms=g.booms.filter(b=>b.t<b.dur);for(const b of g.bubbles)b.t-=dt;g.bubbles=g.bubbles.filter(b=>b.t>0)}
  function addLoot(p,kind){const amt=kind==='ammo'?25+Math.floor(rnd()*3)*5:kind==='res'?1+Math.floor(rnd()*3):1;g.loot.push({kind,pos:p,amt})}

  // 生きている「こちら側」：プレイヤーとAI隊員
  function targets(){const out=[];if(g.player.alive)out.push({who:'player',pos:g.player.pos});for(const m of g.snap.members)if(m.alive)out.push({who:m.id,pos:m.pos});return out}
  function noise(p,r){for(const z of g.zombies){if(!z.alive||z.state!=='dormant')continue;const d=dist(z.pos,p);if(d<r/2||d<r&&g.G.los(z.pos,p))z.state='hunt'}}

  function hurtMember(id,how){g.S.hit(id);const m=g.S.snapshot().members.find(x=>x.id===id);if(m){if(!m.alive)say(m.name+(how?'が'+how+'て倒れた':'がゾンビに倒された'),'bad');else say(m.name+(how?'が'+how+'て負傷':'がかまれて負傷'),'bad')}syncRoster(g.S.snapshot())}
  // 隊員の体力と生死はモジュールの記録に合わせる（手当てで持ち直すこともある）
  function syncRoster(snap){for(const m of snap.members){const r=g.roster.find(x=>x.name===m.name);if(r){r.alive=m.alive;r.hp=m.alive?m.hp:0}}}

  function updateZombies(dt){const T=targets();g.flowT-=dt;if(g.flowT<=0||!g.flowD){g.flowD=g.G.flow(T.map(x=>x.pos));g.flowT=.4}
    for(const z of g.zombies){if(!z.alive)continue;
      let best=null,bd=1e9;for(const x of T){const d=dist(x.pos,z.pos);if(d<bd){bd=d;best=x}}
      if(z.state==='dormant'){if(best&&bd<7&&g.G.los(z.pos,best.pos))z.state='hunt';else continue}
      if(!best)continue;z.tgt=best.who;
      let dir;if(bd<4&&g.G.los(z.pos,best.pos))dir=[best.pos[0]-z.pos[0],best.pos[1]-z.pos[1]];
      else{const G=g.G,i=G.cellOf(z.pos),gx=i%G.GW,gy=(i/G.GW)|0;let bj=-1,bv=g.flowD[i];for(let k=0;k<8;k++){if(!(G.link[i]>>k&1))continue;const j=(gy+G.NB[k][1])*G.GW+gx+G.NB[k][0];if(g.flowD[j]<bv){bv=g.flowD[j];bj=j}}
        const lure=z.lure||g.block.lure;if(g.flowD[i]>1e8&&lure)bj=-2;
        dir=bj===-2?[lure[0]-z.pos[0],lure[1]-z.pos[1]]:bj<0?[best.pos[0]-z.pos[0],best.pos[1]-z.pos[1]]:[((bj%G.GW)+.5)*CELL-z.pos[0],(((bj/G.GW)|0)+.5)*CELL-z.pos[1]]}
      const l=Math.hypot(dir[0],dir[1]);if(bd>.7&&l>1e-6){const sp=z.speed*dt;z.pos[0]+=dir[0]/l*sp;z.pos[1]+=dir[1]/l*sp;z.face=Math.atan2(dir[1],dir[0]);z.step+=dt*z.speed*3;collide(g.G,z.pos,ZR)}
      else if(l>1e-6)z.face=Math.atan2(dir[1],dir[0]);
      // ゾンビどうしは少し離れる
      for(const o of g.zombies){if(o===z||!o.alive)continue;const v=[z.pos[0]-o.pos[0],z.pos[1]-o.pos[1]],d=Math.hypot(v[0],v[1]);if(d>0&&d<.55){z.pos[0]+=v[0]/d*(.55-d)*.5;z.pos[1]+=v[1]/d*(.55-d)*.5}}
      z.atk-=dt;if(bd<.8&&z.atk<=0){z.atk=best.who==='player'?1.6:2.0;if(best.who==='player'){g.player.hp--;say('ゾンビにかまれた（残り'+Math.max(0,g.player.hp)+'）','bad');if(g.player.hp<=0){g.player.alive=false}}else if(rnd()<.45)hurtMember(best.who);else if(rnd()<.3)say('ゾンビの腕を振りほどいた','info')}}}

  function spawnTrickle(dt){if(g.phase!=='play'||g.block.tutorial&&!g.gateOpen)return;g.spawnT-=dt;const cap=6+g.lv*2,alive=g.zombies.filter(z=>z.alive&&z.state==='hunt').length;
    if(g.spawnT<=0){g.spawnT=Math.max(2.5,8-g.lv*.8)*(.7+rnd()*.6);if(alive<cap){const SP=g.block.spawns||g.world.spawns;const sp=SP[Math.floor(rnd()*SP.length)];addZombie([sp[0]+(rnd()-.5),sp[1]+(rnd()-.5)],'hunt')}}}

  // AI隊員の弾：撃った数だけ減らし、空になったらリロード（外のゲームの決まりなので disable で知らせる）
  function aiAmmo(dt){for(const name in g.reloadAI){const r=g.reloadAI[name];r.t-=dt;if(r.t<=0){const m=g.roster.find(x=>x.name===name);if(r.kind==='reload'&&m)m.mag=r.fill;delete g.reloadAI[name]}}
    for(const m of g.roster){if(!m.alive||g.reloadAI[m.name]||m.mag>0)continue;const id=g.ids[m.name];if(id==null)continue;
      if(g.pool>0){const fill=Math.min(30,g.pool);g.pool-=fill;g.reloadAI[m.name]={t:2.2,kind:'reload',fill};g.S.disable(id,{seconds:2.2,what:['fire'],why:'リロード！'})}
      else{g.reloadAI[m.name]={t:4,kind:'empty'};g.S.disable(id,{seconds:4,what:['fire'],why:'弾切れ。弾薬を拾ってくれ'});if(rnd()<.3)say(m.name+'：「弾切れだ、弾薬を頼む！」','bad')}}}

  function resolveShots(){for(const sh of g.S.shots()){const m=g.snap.members.find(x=>x.id===sh.by);if(!m)continue;const r=g.roster.find(x=>x.name===m.name);
      if(!r||r.mag<=0||g.reloadAI[r.name])continue;r.mag--;const z=g.zombies.find(x=>x.id===sh.at);noise(m.pos,12);if(!z||!z.alive)continue;
      const hit=rnd()<sh.p;const end=hit?z.pos.slice():[z.pos[0]+(rnd()-.5)*1.4,z.pos[1]+(rnd()-.5)*1.4];const t=hit?1:g.G.rayStop(m.pos,end);
      const to=[m.pos[0]+(end[0]-m.pos[0])*t,m.pos[1]+(end[1]-m.pos[1])*t];g.shotsFx.push({a:m.pos.slice(),b:to,t:.08,ai:true});
      // 見えているか・当たるかはモジュールの見立て（p）に任せる。壁の見え方の差で弾が消えないように、当たりは壁で止めない
      if(hit){z.hp--;if(z.hp<=0)killZombie(z,m.name)}}}
  function killZombie(z,by){z.alive=false;g.kills++;g.corpses.push({pos:z.pos.slice(),face:z.face,kind:'zombie'});if(rnd()<.18)addLoot(z.pos.slice(),rnd()<.6?'ammo':'res')}

  function playerUpdate(dt,inp){const P=g.player;if(!P.alive)return;
    // 移動：キー（上下左右）か、スティックの向きと倒し具合（inp.move = [x, y]、長さ1まで）
    let mx=(inp.right?1:0)-(inp.left?1:0),my=(inp.down?1:0)-(inp.up?1:0);if(inp.move){mx=inp.move[0];my=inp.move[1]}const l=Math.hypot(mx,my);P.moving=l>.05;
    if(P.moving){const sp=3.6*dt*Math.min(1,inp.move?l:1);P.pos[0]+=mx/l*sp;P.pos[1]+=my/l*sp;collide(g.G,P.pos,PR);P.step+=dt*8}
    if(inp.aim)P.face=Math.atan2(inp.aim[1]-P.pos[1],inp.aim[0]-P.pos[0]);
    P.cool-=dt;if(P.reload>0){P.reload-=dt;if(P.reload<=0){const fill=Math.min(P.magMax-P.mag,g.pool);P.mag+=fill;g.pool-=fill}}
    if(inp.reload&&P.reload<=0&&P.mag<P.magMax&&g.pool>0)P.reload=1.4;
    if(inp.fire&&P.cool<=0&&P.reload<=0){if(P.mag>0){P.mag--;P.cool=.14;const a=P.face+(rnd()-.5)*.07,far=[P.pos[0]+Math.cos(a)*22,P.pos[1]+Math.sin(a)*22];let t=g.G.rayStop(P.pos,far),hz=null;
        for(const z of g.zombies){if(!z.alive)continue;const d=[far[0]-P.pos[0],far[1]-P.pos[1]],q=[z.pos[0]-P.pos[0],z.pos[1]-P.pos[1]],L2=d[0]*d[0]+d[1]*d[1],u=(q[0]*d[0]+q[1]*d[1])/L2;if(u<0||u>t)continue;const c=[P.pos[0]+d[0]*u,P.pos[1]+d[1]*u];if(dist(c,z.pos)<.38){t=u;hz=z}}
        const end=[P.pos[0]+(far[0]-P.pos[0])*t,P.pos[1]+(far[1]-P.pos[1])*t];g.shotsFx.push({a:P.pos.slice(),b:end,t:.06});noise(P.pos,12);
        if(!hz)for(const dv of g.devices){if(!dv.ready)continue;if(dv.kind==='car'){const R=dv.rect;if(end[0]>R[0]-.05&&end[0]<R[2]+.05&&end[1]>R[1]-.05&&end[1]<R[3]+.05){dv.hp--;if(dv.hp<=0)g.pending.push({t:.05,dev:dv,by:'あなた'});break}}
          else{const d=[end[0]-P.pos[0],end[1]-P.pos[1]],q=[dv.pos[0]-P.pos[0],dv.pos[1]-P.pos[1]],L2=d[0]*d[0]+d[1]*d[1],u=(q[0]*d[0]+q[1]*d[1])/L2;if(u>0&&u<=1&&dist([P.pos[0]+d[0]*u,P.pos[1]+d[1]*u],dv.pos)<.45){g.pending.push({t:.05,dev:dv,by:'あなた'});break}}}
        if(hz){hz.hp--;hz.state='hunt';if(hz.hp<=0)killZombie(hz,'あなた')}}
      else if(g.pool>0&&P.reload<=0)P.reload=1.4}
    if(inp.heal&&g.meds>0&&P.hp<P.max){g.meds--;P.hp=Math.min(P.max,P.hp+3);say('救急キットを使った（体力'+P.hp+'）','good')}
    // 物資を拾う（AI隊員が上を通っても拾う。拾う指示を出す口はないので、通りがかりだけ）
    const pickers=[{name:'あなた',pos:P.pos}].concat(g.snap.members.filter(m=>m.alive).map(m=>({name:m.name,pos:m.pos})));
    for(let i=g.loot.length-1;i>=0;i--){const it=g.loot[i];const who=pickers.find(x=>dist(x.pos,it.pos)<.7);if(!who)continue;
      if(who.name!=='あなた'&&it.kind==='med')continue;
      g.loot.splice(i,1);if(it.kind==='ammo'){g.pool+=it.amt;say(who.name+'が弾薬'+it.amt+'発を拾った','good')}else if(it.kind==='res'){g.res+=it.amt;say(who.name+'が資源'+it.amt+'を拾った','good')}else{g.meds++;say('救急キットを拾った','good')}}}

  function step(dt,inp){inp=inp||{};if(g.phase==='shop'||g.phase==='over')return;g.t+=dt;g.blockT+=dt;
    // 外のゲームが持つ敵（ゾンビ）の今の位置と生死を、分隊へ渡す
    g.S.setEnemies(g.zombies.map(z=>({id:z.id,pos:z.pos,face:z.face,alive:z.alive,label:'ゾンビ'})));
    if(!g.S.done){g.snap=g.S.step(dt)}else g.snap=g.S.snapshot();
    syncRoster(g.snap);
    for(const e of g.S.events()){if(/撃たれて/.test(e.msg)){gap('hitWhy','hit() に理由（かまれた・爆発）を渡せず、隊員の記録には「撃たれて」と出る');continue}const sp=e.msg.match(/^(\S+?)が止まる（[^）]*）：「(.+)」$/);if(sp){bubble(sp[1],sp[2],2);continue}say(e.msg,e.kind)}
    for(const d of g.S.decisions())if(d.kind==='役'||d.kind==='状態')say(d.text,'why');
    resolveShots();aiAmmo(dt);playerUpdate(dt,inp);updateZombies(dt);spawnTrickle(dt);script();envTactics(dt);effects(dt);
    // 隊員の向いている先に、ゲーム側のプレイヤーはいない扱い（プレイヤーを隊員として渡す口がない）
    if(g.player.moving)gap('noPlayer','プレイヤーを隊員として渡せない。AIはプレイヤーの位置・射線・指示を知らない');
    for(const fx of g.shotsFx)fx.t-=dt;g.shotsFx=g.shotsFx.filter(f=>f.t>0);
    g.corpses=g.corpses.filter(c=>c.kind!=='member'||g.snap.members.some(m=>m.name===c.name&&!m.alive));for(const m of g.snap.members)if(!m.alive&&!g.corpses.some(c=>c.name===m.name))g.corpses.push({pos:m.pos.slice(),face:m.face,kind:'member',name:m.name});
    if(!g.player.alive){g.phase='over';g.overWhy='あなたが倒れた';say('あなたが倒れた。ゲームオーバー','bad');return}
    if(!g.roster.some(m=>m.alive)){g.phase='over';g.overWhy='分隊が全滅した';say('分隊が全滅した。ゲームオーバー','bad');return}
    if(g.block.tutorial)tutorialHint(dt,inp);
    const lastPhase=!g.block.phases||g.phaseI===g.block.phases.length-1;
    if(g.S.done&&g.phase==='play'&&lastPhase){const r=g.S.result();if(g.zombies.some(z=>z.alive&&z.state==='hunt'))gap('idleAfter','任務が終わると隊員は撃たず動かない（終わったあとの警戒・待機の任務がない）。ゲーム側は夜明けにして区切った');
      say(r.kind==='clear'?'区画の建物をすべて確かめた。夜明けだ':'分隊の任務が終わった（'+r.kind+'）。夜明けだ','good');openShop()}}

  function tutorialHint(dt,inp){const b=g.block;g.canInteract=false;if(g.hintT>0){g.hintAt=null;g.hintT-=dt;if(g.hintT<=0)g.hint=null;return}if(g.gateOpen)return;
    const P=g.player,near=dist(P.pos,b.gate.at)<1.5,inS=inRect(P.pos,g.Lg.rooms.S.r),inK=P.pos[1]<2&&P.pos[0]>8;
    const window=g.zombies.filter(z=>z.alive&&z.lure).length;
    g.hintAt=null;g.canInteract=near&&inS;
    if(near&&inS){g.hint='Eキーで扉を開ける';g.hintAt=b.gate.at;if(inp.interact)openGate();return}
    if(!g.waveDone||window>0&&!g.S.done){g.hint='仲間は自分で敵を見つけて撃つ。まずは見ていよう';return}
    if(window>0){g.hint='窓の外の残りは自分で撃とう（マウスで狙って左クリック）';return}
    if(inS&&g.zombies.some(z=>z.alive&&inRect(z.pos,g.Lg.rooms.S.r))){g.hint='倉庫のゾンビを倒そう（マウスで狙って左クリック）';return}
    if(inS){g.hint='扉の前（左の壁）へ行って、Eキーで開ける';g.hintAt=b.gate.at;return}
    if(inRect(P.pos,[18,2,24,9])){g.hint='倉庫の入口（左の扉）から入ろう';g.hintAt=[18,6];return}
    g.hintAt=inK?[19.6,1.8]:[8.5,1.9];
    g.hint=inK?'細い通路は自分だけが通れる。この先の倉庫へ':'扉は向こうから閉ざされている。左上の細い通路を抜けて、倉庫の扉を内側から開けよう'}
  function openShop(){g.phase='shop';const heal=g.roster.filter(m=>m.alive&&m.hp<2).length,dead=g.roster.filter(m=>!m.alive).length;
    g.shop={items:[{key:'heal',label:'負傷した隊員を手当てする',cost:3,ok:heal>0},{key:'revive',label:'倒れた隊員の代わりを呼ぶ',cost:8,ok:dead>0},{key:'ammo',label:'弾薬40発を作る',cost:3,ok:true},{key:'med',label:'救急キットを作る',cost:2,ok:true}]};
    say(g.block.tutorial?'避難所を確保した。資源で支度をして、夜の町へ':'夜'+g.night+'を生き延びた。資源で支度をして次の夜へ','good')}
  function buy(key){const it=g.shop&&g.shop.items.find(x=>x.key===key);if(!it||!it.ok||g.res<it.cost)return false;g.res-=it.cost;
    if(key==='heal'){for(const m of g.roster)if(m.alive)m.hp=2;it.ok=false}
    if(key==='revive'){const m=g.roster.find(x=>!x.alive);m.alive=true;m.hp=2;m.mag=30;it.ok=g.roster.some(x=>!x.alive)}
    if(key==='ammo')g.pool+=40;if(key==='med')g.meds++;return true}
  function nextNight(){if(g.tut)g.tut=false;else g.lv++;startBlock()}

  // 隊員の表示用：モジュールが返す役・理由と、ゲーム側の弾と体力
  function squadView(){const O=g.S.orders();return g.roster.map(r=>{const id=g.ids[r.name];const o=O.find(x=>x.id===id);const m=g.snap&&g.snap.members.find(x=>x.id===id);
    return {name:r.name,color:SQUAD_COLORS[r.name],alive:r.alive&&(!m||m.alive),hp:r.hp,mag:r.mag,reloading:!!g.reloadAI[r.name],role:o&&o.roleLabel,why:o&&o.why,cannot:o&&o.cannot,pos:m&&m.pos,face:m?m.face:0,moving:m&&m.moving,state:m&&m.state}})}

  // 建物の中は、自分かAI隊員が入るまで天井で隠す（隊員が入った建物は隊員の目で見えている扱い）
  function revealed(roomId){const r=g.Lg.rooms[roomId].r;if(g.player.alive&&inRect(g.player.pos,r))return true;return g.snap.members.some(m=>m.alive&&inRect(m.pos,r))}
  startBlock();
  return Object.assign(g,{step,buy,nextNight,squadView,openShop,revealed,openGate})}

return {create,geometry,SQUAD_COLORS};
});
