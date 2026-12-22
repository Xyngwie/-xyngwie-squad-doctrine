// エースの動きを外から呼び出す窓口（Ace API）
// Node: const Ace=require('./ace.js')   ブラウザ: engine.js・levels.js のあとに <script src="ace.js"> を読むと window.Ace
// 中身はゲーム本体（engine.js）そのもの。エースの隊員で直列チェーン（タクティカルリンク）のドクトリンどおりに動かし、
// その結果を「値（doctrine）」「役の割り振り（roles）」「1回まるごとの記録（run）」「1コマずつの動き（session）」で返す。
(function(root,factory){
  if(typeof module!=='undefined'&&module.exports){let E=null;try{E=require('./exp.json')}catch(e){}module.exports=factory(require('./engine.js'),require('./levels.js'),E)}
  else root.Ace=factory(root.CQB,root.LEVELS,root.ACE_EXP||null);
})(typeof self!=='undefined'?self:this,function(CQB,LEVELS,EXP0){
'use strict';
const VERSION='1.1.0';
/* 覚えた値（毎晩の微調整の結果、exp.json）。Node では同じフォルダの exp.json を読む。ブラウザでは window.ACE_EXP を先に置くか、Ace.loadExp(url) で読む。
   opts.learned:false で覚えた値を使わず、engine.js の既定値だけで動かす */
let EXP=EXP0||null;
function useExp(e){EXP=e&&typeof e==='object'?e:null;return expInfo()}
function expInfo(){return EXP?{loaded:true,updated:EXP.updated||null,mode:EXP.mode||null}:{loaded:false,updated:null,mode:null}}
function loadExp(url){const u=url||'exp.json';if(typeof fetch!=='function')return Promise.reject(new Error('fetch が使えない環境です。useExp(値) で渡してください'));return fetch(u).then(r=>{if(!r.ok)throw new Error('exp.json を読めない: '+r.status);return r.json()}).then(useExp)}
const DT=CQB.DT||1/60;
const r3=x=>Math.round(x*1000)/1000;
const P2=p=>[r3(p[0]),r3(p[1])];
function mulberry(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const clone=o=>JSON.parse(JSON.stringify(o));

// ---------- ドクトリン（値）----------
// ゲーム本体の決まりを、外から読める値にまとめたもの。数字は engine.js の既定値。
const ROLES=[
  {order:1,role:'retreat_guard',label:'退路',does:'根元。来た道（退路）を外向きに見張る。接敵後は中間の支えに立つ'},
  {order:2,role:'corridor_hold',label:'通路',does:'通路を押さえる。増援の口が20〜45m先なら16m手前まで詰める'},
  {order:3,role:'door_watch',label:'戸口',does:'ドアの外、突入と反対側に立って部屋の中を見る'},
  {order:4,role:'doorway_watch',label:'先端',does:'突入の2人目。0.25秒遅れて右から入り、反対側の隅へ渡る'},
  {order:5,role:'room_clear',label:'突入',does:'突入の1人目。左から入り、反対側の隅へ渡って隅を確かめてから奥を見回す'}
];
const KEEP_ORDER=['room_clear','doorway_watch','retreat_guard','door_watch','corridor_hold'];
function doctrine(){
  return {
    version:VERSION,
    skill:Object.assign({key:'ace'},CQB.SKILL.ace),
    skillNote:{react:'敵に気づいてから撃つまでの秒数',hit:'命中の基準',patience:'待てる度合い（0〜1）',turnR:'振り向く速さ（ラジアン/秒）',stopShoot:'止まらずに撃つのをためらう割合',scanP:'見回しの周期（秒）',scanQ:'見回しの質',peekQ:'曲がり角のチラ見の質',peekT:'チラ見をきちんとやる割合'},
    roles:ROLES,
    fill:{order:KEEP_ORDER,rule:'人数が足りないときは、この順に役を残す（2人＝突入・先端、4人＝突入・先端・退路・戸口、5人で全役）。余った人は予備として中間の支えの近くで待ち、空いた役につく'},
    buddy:{minMembers:7,rule:'7人以上の1本のチェーンでは、予備のうち2人がもう一組の突入・先端の2人組になり、部屋の後半を並行して受け持つ。根元は本隊と共有。2人組に負傷者が出たら、45m以内の本隊の予備（いなければ4人以上残るときの通路役）と入れ替わる'},
    multi:{rule:'16人以上はチェーンを作戦目標ごとのまとまり（モデル）に分ける。人を貸す順は、同じモデルの予備（28m以内）→隣のモデルの予備（50m以内）→隣のモデルの5人以上いる並列チェーン'},
    entry:{form:'cross（2人）／hook（1人）',secondDelay:.25,speed:2.7,clearCap:20,note:'扉の前で全員がそろってから、閃光弾→突入。部屋の確認は最長20秒で打ち切る（敵が残っていなければ）'},
    leapfrog:{rule:'部屋を取ってさらに奥の入口があれば、先端が奥の入口を見張り、残りで次の部屋へ入る（タスク5）'},
    flashbang:{door:'奥行き2.0m以上のドアで投げる。扉のない入口は奥行き4m以下のときだけ',peek:'遮蔽の向こう6〜16mでピークする敵へ、1人2個まで、6秒に1回'},
    peek:{minRange:8,coverWithin:1.2,exposed:.6,hidden:.9,rule:'相手まで8m以上で相手の側1.2m以内に遮蔽物があれば、0.6秒出て0.9秒隠れる。味方は1対1のときだけ隠れながら撃ち、出るたびに左右をずらす（敵は狙い直しに約0.5秒）。敵は同じ所から出るので、味方は狙ったまま0.15秒で撃てる'},
    cover:{rule:'止まっていてバリケードや壁から1.2m以内なら遮蔽。敵は9m以内（防衛訓練は12m）でないと見つけられず、敵の命中は0.6倍'},
    facing:{rule:'止まっている警戒役は隊の中心から外向き。目の前の目標には内向き。増援の口が50m以内ならその来る道の最初の曲がり角。持ち場へ歩く警戒役は0.8秒ごとに進む方向と警戒方向を交互に見る（差が100°以内のとき）'},
    contact:{rule:'接敵するまでは全員前進。最初に接敵した部屋のドア脇を中間の支え（補給・バックアップ）にする'},
    care:{rule:'チェーンの衛生兵が8秒以内に来なければ、45m以内で止まっている元気な隊員が6秒手当てする。衛生兵が20秒届かなければ先へ進む。処置を受けた隊員は45m以内の持ち場の元気な隊員と入れ替わって後方支援に回る'},
    perimeter:{rule:'作戦目標を終えたら周辺警戒2人を残し、ほかは近くの作戦に加わる。周辺警戒は死守せず応援を呼び、5m下がって撃ち続ける。止まっていれば見える距離40m、距離による命中の下がりなし'}
  };
}

// ---------- 役の割り振り ----------
function roles(n){n=Math.max(0,n|0);
  const keep=KEEP_ORDER.slice(0,Math.min(5,n)),byRole=r=>ROLES.find(x=>x.role===r);
  const chainRoles=ROLES.filter(r=>keep.includes(r.role)).map(r=>({order:r.order,role:r.role,label:r.label}));
  let reserve=Math.max(0,n-5),buddy=null;
  if(n>=7&&n<=8){buddy=[byRole('doorway_watch'),byRole('room_clear')].map(r=>({order:r.order,role:r.role,label:r.label}));reserve-=2}
  const chains=n>8?Math.ceil(n/4):1;
  return {members:n,chains,main:chainRoles,reserve,buddy,note:n>8?'9人以上は4人1組のチェーン'+chains+'本を作戦目標ごとにまとめる（実際の組み方は地図の部屋の並びで決まる）':null};
}

// ---------- ステージ ----------
function stages(){return LEVELS.map(L=>({key:L.key,name:L.name,sub:L.sub||'',members:L.teams.reduce((s,t)=>s+t.spawn.length,0),defense:!!L.defense,size:[L.W,L.H]}))}
function getLevel(x){if(typeof x==='string'){const L=LEVELS.find(l=>l.key===x);if(!L)throw new Error('ステージが見つからない: '+x+'（Ace.stages() で一覧）');return clone(L)}if(x&&typeof x==='object')return clone(x);throw new Error('ステージのキーか、ステージの形のオブジェクトを渡してください')}
function validate(L){const err=[];if(!L||typeof L!=='object')return['ステージがオブジェクトではない'];
  for(const k of['key','W','H','rooms','doors','teams','enemies'])if(L[k]==null)err.push('欠けている項目: '+k);
  if(err.length)return err;
  for(const id in L.doors){const d=L.doors[id];if(!Array.isArray(d.c)||!Array.isArray(d.n))err.push('ドア'+id+': c（中心）と n（部屋へ向かう向き）が要る');if(!L.rooms[d.to])err.push('ドア'+id+': to の部屋 '+d.to+' がない')}
  for(const id in L.rooms){const r=L.rooms[id];if(!Array.isArray(r.r)||r.r.length!==4)err.push('部屋'+id+': r は [x0,y0,x1,y1]')}
  L.teams.forEach((t,i)=>{if(!Array.isArray(t.spawn)||!t.spawn.length)err.push('teams['+i+']: spawn が要る');(t.plan||[]).forEach(p=>{const d=typeof p==='string'?p:p.door;if(d&&!L.doors[d])err.push('teams['+i+']: plan のドア '+d+' がない')})});
  L.enemies.forEach((e,i)=>{if(!e.kind)err.push('enemies['+i+']: kind が要る（guard / cover / patrol など）');if(e.door&&!L.doors[e.door])err.push('enemies['+i+']: ドア '+e.door+' がない');if(e.room&&e.room!=='hall'&&!L.rooms[e.room]&&!(L.regions||{})[e.room])err.push('enemies['+i+']: 部屋 '+e.room+' がない')});
  return err}

// ---------- 1コマずつ進める ----------
function snapshot(st){
  return {t:r3(st.t),started:st.goT!=null,
    members:st.ops.filter(o=>!o.escort).map(o=>({id:o.i,name:o.name,role:o.cxRole||null,state:o.state,pos:P2(o.pos),face:r3(o.face),hp:o.hp,alive:o.alive,wounded:o.alive&&o.hp<2,moving:!!(o.path&&o.path.length),target:o.tgt&&o.tgt.alive?st.en.indexOf(o.tgt):null,dest:o.path&&o.path.length?P2(o.path[o.path.length-1]):null})),
    enemies:st.en.map((e,i)=>({id:i,kind:e.kind,pos:P2(e.pos),face:r3(e.face||0),alive:e.alive,reinf:!!e.reinf})),
    chains:(st.cxs||[]).map(X=>({name:X.name,status:X.status,phase:X.phase,members:X.units.map(u=>u.i),task:X.tasks[X.ti]?{type:X.tasks[X.ti].type,door:X.tasks[X.ti].door||null}:null}))}}
function summary(st){const O=st.ops.filter(o=>!o.escort),r=st.res||{kind:'running'};
  return {kind:r.kind,seconds:r3(r.t!=null?r.t:st.t),members:O.length,down:O.filter(o=>!o.alive).length,hurt:O.filter(o=>o.alive&&o.hp<2).length,enemies:st.en.length,enemiesDown:st.en.filter(e=>!e.alive).length,win:r.win==null?null:!!r.win}}
function session(level,opts){opts=opts||{};const L=getLevel(level);const bad=validate(L);if(bad.length)throw new Error('ステージの形が正しくない:\n- '+bad.join('\n- '));
  const sk=opts.skill||'ace';const useL=opts.learned!==false&&!!EXP;const cfg={skill:[sk,sk],growth:{},cxSquad:opts.chain!==false,flash:opts.flash!==false,learn:useL?'eval':false,exp:useL?EXP:undefined,hard:!!opts.hard};
  const st=CQB.newGame(L,cfg,opts.seed==null?null:mulberry(opts.seed));let li=0;const auto=opts.autoSignal!==false;
  const S={level:L,state:st,
    step(sec){const n=Math.max(1,Math.round((sec==null?DT:sec)/DT));for(let i=0;i<n&&!st.res;i++){CQB.step(st);if(auto&&CQB.ready(st))CQB.signal(st)}return snapshot(st)},
    signal(){return CQB.signal(st)},ready(){return CQB.ready(st)},
    snapshot(){return snapshot(st)},
    events(){const out=st.logs.slice(li).map(l=>({t:r3(l.t),kind:l.c||'info',msg:l.m}));li=st.logs.length;return out},
    get done(){return !!st.res},
    result(){return summary(st)}};
  return S}

// ---------- 1回まるごと ----------
function run(level,opts){opts=opts||{};const S=session(level,opts);const every=opts.every==null?.25:opts.every,limit=opts.maxSeconds||600;const frames=[];let next=0;
  while(!S.done&&S.state.t<limit){S.step(DT);if(every>0&&S.state.t>=next){frames.push(S.snapshot());next+=every}}
  if(every>0)frames.push(S.snapshot());
  const st=S.state;return {version:VERSION,learned:opts.learned!==false&&!!EXP?expInfo():{loaded:false,updated:null,mode:null},stage:{key:S.level.key,name:S.level.name||S.level.key},skill:opts.skill||'ace',seed:opts.seed==null?null:opts.seed,result:summary(st),
    members:st.ops.filter(o=>!o.escort).map(o=>({id:o.i,name:o.name,start:P2(o.home)})),frames,events:S.events()}}

// ---------- 何回も回して比べる ----------
function evaluate(level,opts){opts=opts||{};const N=opts.runs||20,seed0=opts.seed||1;let down=0,mem=0,T=0,kinds={};
  for(let i=0;i<N;i++){const S=session(level,Object.assign({},opts,{seed:seed0+i}));while(!S.done&&S.state.t<(opts.maxSeconds||600))S.step(1);const r=S.result();down+=r.down;mem+=r.members;T+=r.seconds;kinds[r.kind]=(kinds[r.kind]||0)+1}
  return {runs:N,skill:opts.skill||'ace',learned:opts.learned!==false&&!!EXP?expInfo().updated:null,downRate:r3(down/Math.max(1,mem)),avgSeconds:r3(T/N),results:kinds}}

return {version:VERSION,doctrine,roles,stages,validate,session,run,evaluate,loadExp,useExp,expInfo,skills:Object.keys(CQB.SKILL)};
});
