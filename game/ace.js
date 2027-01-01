// エースの動きを外から呼び出す窓口（Ace API）
// Node: const Ace=require('./ace.js')   ブラウザ: engine.js・levels.js のあとに <script src="ace.js"> を読むと window.Ace
// 中身はゲーム本体（engine.js）そのもの。エースの隊員で直列チェーン（タクティカルリンク）のドクトリンどおりに動かし、
// その結果を「値（doctrine）」「役の割り振り（roles）」「1回まるごとの記録（run）」「1コマずつの動き（session）」で返す。
(function(root,factory){
  if(typeof module!=='undefined'&&module.exports){let E=null,W=null;try{E=require('./exp.json')}catch(e){}try{W=require('./world.js')}catch(e){}module.exports=factory(require('./engine.js'),require('./levels.js'),E,W)}
  else root.Ace=factory(root.CQB,root.LEVELS,root.ACE_EXP||null,root.World||null);
})(typeof self!=='undefined'?self:this,function(CQB,LEVELS,EXP0,WORLD){
'use strict';
const VERSION='1.2.0';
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
    perimeter:{rule:'作戦目標を終えたら周辺警戒2人を残し、ほかは近くの作戦に加わる。周辺警戒は死守せず応援を呼び、5m下がって撃ち続ける。止まっていれば見える距離40m、距離による命中の下がりなし'},
    walk:{rule:'急がない移動では、壁や遮蔽物の手が届く所（0.8m以内）を選んで歩く。真ん中は重み3、壁ぎわは重み1。出っ張った角のすぐそばと、まだ確かめていない部屋の入口の前は通りにくくして少し離れる。近道の1.25倍＋1mより長くなるなら近道を歩く。突入・手当て・引き継ぎ・撤退・負傷者・撃ち合いの最中は近道'}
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
function getLevel(x){if(x&&typeof x==='object'&&x.size&&x.squad&&WORLD)return WORLD.toLevel(x);if(typeof x==='string'){const L=LEVELS.find(l=>l.key===x);if(!L)throw new Error('ステージが見つからない: '+x+'（Ace.stages() で一覧）');return clone(L)}if(x&&typeof x==='object')return clone(x);throw new Error('ステージのキーか、ステージの形のオブジェクトを渡してください')}
function validate(L){const err=[];if(!L||typeof L!=='object')return['ステージがオブジェクトではない'];
  for(const k of['key','W','H','rooms','doors','teams','enemies'])if(L[k]==null)err.push('欠けている項目: '+k);
  if(err.length)return err;
  for(const id in L.doors){const d=L.doors[id];if(!Array.isArray(d.c)||!Array.isArray(d.n))err.push('ドア'+id+': c（中心）と n（部屋へ向かう向き）が要る');if(!L.rooms[d.to])err.push('ドア'+id+': to の部屋 '+d.to+' がない')}
  for(const id in L.rooms){const r=L.rooms[id];if(!Array.isArray(r.r)||r.r.length!==4)err.push('部屋'+id+': r は [x0,y0,x1,y1]')}
  L.teams.forEach((t,i)=>{if(!Array.isArray(t.spawn)||!t.spawn.length)err.push('teams['+i+']: spawn が要る');(t.plan||[]).forEach(p=>{const d=typeof p==='string'?p:p.door;if(d&&!L.doors[d])err.push('teams['+i+']: plan のドア '+d+' がない')})});
  L.enemies.forEach((e,i)=>{if(!e.kind)err.push('enemies['+i+']: kind が要る（guard / cover / patrol など）');if(e.door&&!L.doors[e.door])err.push('enemies['+i+']: ドア '+e.door+' がない');if(e.room&&e.room!=='hall'&&!L.rooms[e.room]&&!(L.regions||{})[e.room])err.push('enemies['+i+']: 部屋 '+e.room+' がない')});
  return err}

// ---------- 判断の記録（読んで分かる言葉で）----------
const ROLE_JA={room_clear:'突入',entry_member:'突入',doorway_watch:'先端',door_watch:'戸口',corridor_hold:'通路',retreat_guard:'退路',reserve:'予備',wounded:'負傷',medic:'衛生',watch:'見張り',forward_threat_watch:'見張り',retreat_cover:'撤退の援護',retreat_move:'撤退で下がる',home_lead:'帰り道の先頭',home_mid:'帰り道の間',home_rear:'しんがり',home_set:'帰着'};
const ROLE_WHY={room_clear:'部屋に最初に入り、入口から見えない隅を先に確かめるため',entry_member:'部屋に入って隅を確かめるため',doorway_watch:'突入の相棒として少し遅れて入り、反対側の隅を受け持つため',door_watch:'ドアの外に立ち、突入した2人の背中と部屋の中を見るため',corridor_hold:'通路の先から敵が来て、突入する組の横を突かないよう押さえるため',retreat_guard:'来た道（帰り道）を確保し、後ろから来る増援を止めるため',reserve:'槍の柄としてすぐ後ろで待ち、倒れた人の役を引き継ぐため',wounded:'負傷したので前を離れ、槍の最後尾（石づき）で手当てを待つため',medic:'負傷者の手当てをするため',watch:'受け持ちの方向を見張るため',forward_threat_watch:'先の通路から来る敵を見張るため',retreat_cover:'撤退：その場で外向きに撃てるよう構え、下がる仲間を援護するため',retreat_move:'撤退：援護の後ろまで下がるため',home_lead:'作戦が終わったので、前を見ながら帰り道の先頭を歩くため',home_mid:'帰り道で、まだ誰も見ていない横を見るため',home_rear:'帰り道の最後尾として、来た方を見るため',home_set:'スタート地点に着いたので、来た方を向いて待つため'};
const LOOK_JA={front:'前',left:'左',right:'右',rear:'後ろ',run:'前を向いて走る'};
function placeName(st,p){const r=CQB.roomOf(st.L,p);if(r!=='hall'&&st.L.rooms[r])return st.L.rooms[r].name||r;let best=null;for(const id in st.L.doors){const d=st.L.doors[id],dd=Math.hypot(d.c[0]-p[0],d.c[1]-p[1]);if(dd<3&&(!best||dd<best.d))best={id,d:dd}}return best?'ドア'+best.id+'の前':'通路'}
const PLAIN=[[/リンク：根元から剥離/g,'リンク：人が足りないので、根元の役（退路側）から外した'],[/中間の支え（補給・バックアップ）/g,'中継の場所（弾の受け渡しと控えの集まる所）'],[/リンク：直列1本/g,'リンク：1本の列（槍）で進む'],[/チェーン：/g,'役の並び（根元→穂先）：']];
function plain(m){for(const[a,b]of PLAIN)m=m.replace(a,b);return m}
function chainOf(st,o){return (st.cxs||[]).find(X=>X.units.includes(o))}
// その場で待っている理由（チェーンの段階ごと）。動きの記録（「◯◯へ動く」）のあと3秒以上止まったら、なぜ待っているかを残す
const WAIT_WHY={stack:'ドアの前で、組の仲間が並び終えるのを待つ。そろってから一緒に入るため',open:'閃光弾が炸裂するのを待つ。炸裂の直後に入るため',clear:'部屋の確認が終わるのを待つ。中の仲間の受け持ちを邪魔しないため',medic:'負傷者の手当てが終わるのを待つ。手当て中の仲間を守るため'};
function tracker(st){const prev=new Map(),out=[];let li=0,nextT=0,idle=null;const still=new Map();const rec=(o,kind,text)=>out.push({t:r3(st.t),who:o?o.name:null,id:o?o.i:null,role:o?(ROLE_JA[o.cxRole]||null):null,kind,text});
  function tick(){/* ゲーム本体が書いた出来事（撤退・負傷・道に迷った等）もそのまま入れる */for(;li<st.logs.length;li++){const l=st.logs[li];if(/閃光弾が炸裂/.test(l.m))continue;out.push({t:r3(l.t),who:null,id:null,role:null,kind:'出来事',text:plain(l.m)})}
    if(st.t<nextT)return;nextT=st.t+.25;
    /* 手の空いたチェーンばかりで、見つけた敵がまだ生きているとき、ゲーム本体は最大15秒その場で待ってから引き上げる（cxIdle）。動かない理由を残す */
    if(st.cxIdle!=null&&idle==null&&!st.res){for(const o of st.ops)if(!o.escort&&o.alive)rec(o,'動き',o.name+'はその場で待つ。今は受け持つ部屋がなく、見つけた敵がまだ倒れていないので、出てくるのを最大15秒待ってから引き上げるため')}
    idle=st.cxIdle;
    if(st.cxIdle==null&&!st.res)for(const o of st.ops){if(o.escort||!o.alive)continue;const w=still.get(o);
      if(!w||Math.hypot(o.pos[0]-w.p[0],o.pos[1]-w.p[1])>.15){still.set(o,{p:o.pos.slice(),t:st.t,done:false});continue}
      if(w.done||st.t-w.t<3||o.inop&&st.t<o.inop.until)continue;const X=chainOf(st,o),why=X&&WAIT_WHY[X.phase];if(!why)continue;
      w.done=true;rec(o,'動き',o.name+'（'+(ROLE_JA[o.cxRole]||'')+'）は'+why)}
    for(const o of st.ops){if(o.escort)continue;const P=prev.get(o),dest=o.path&&o.path.length?o.path[o.path.length-1]:null,dk=dest?dest.map(v=>Math.round(v)).join(','):'-';
      const cur={role:o.cxRole||null,alive:o.alive,hp:o.hp,dk,look:o.lookSec||null,pk:!!o.rgPk,lost:!!o.cxLost};prev.set(o,cur);if(!P){if(cur.role){const X=chainOf(st,o);rec(o,'役',o.name+'は'+(ROLE_JA[cur.role]||cur.role)+'になった。'+(ROLE_WHY[cur.role]||'')+(X?'（'+X.name+'）':''))}continue}
      if(P.alive&&!o.alive){rec(o,'状態',o.name+'が倒れた（'+placeName(st,o.pos)+'）');continue}
      if(!o.alive)continue;
      if(P.hp>=2&&o.hp<2)rec(o,'状態',o.name+'が負傷した（'+placeName(st,o.pos)+'）');
      if(cur.role!==P.role&&cur.role){const X=chainOf(st,o),j=ROLE_JA[cur.role]||cur.role,was=P.role?(ROLE_JA[P.role]||P.role):null;
        rec(o,'役',o.name+'は'+(was&&was!==j?was+'から':'')+j+'になった。'+(ROLE_WHY[cur.role]||'')+(X?'（'+X.name+'）':''));continue}
      if(cur.pk&&!P.pk){rec(o,'動き',o.name+'（'+(ROLE_JA[cur.role]||'')+'）は背中の壁の角から逆側をのぞく。いつも見ている方の反対からも敵が来ないか確かめるため');continue}
      if(cur.lost&&!P.lost){rec(o,'動き',o.name+'は道が見つからないので、リンクを一旦抜けて来た道を戻る');continue}
      if(cur.look!==P.look&&cur.look&&(st.cxPhase==='home'||st.cxPhase==='retreat')){rec(o,'向き',o.name+'は'+LOOK_JA[cur.look]+(cur.look==='run'?'。後ろは仲間が見ているため':'を見る。まだ誰も見ていない向きだから'));continue}
      if(dest&&cur.dk!==P.dk&&!cur.pk&&!P.pk){const where=placeName(st,dest);if(where!==placeName(st,o.pos)||Math.hypot(dest[0]-o.pos[0],dest[1]-o.pos[1])>2.5)rec(o,'動き',o.name+'（'+(ROLE_JA[cur.role]||'')+'）は'+(o.path.wall?'壁ぎわを通って':'')+where+'へ動く。'+(ROLE_WHY[cur.role]||''))}}}
  return {tick,list:()=>out}}

// ---------- ドクトリンどおりに動いたか（成功率ではなく、決まりを守れた割合）----------
const CHECKS=[
  {key:'pair_entry',name:'突入は2人で入る',rule:'1人目が部屋に入ってから2.5秒以内に、2人目が同じ部屋に入る'},
  {key:'seen_inside',name:'部屋は中から見て確かめる',rule:'部屋を片づけたと言うとき、部屋の9割以上を部屋の中から見ている'},
  {key:'healthy_tip',name:'穂先は元気な隊員',rule:'突入・先端として部屋に入る隊員は、元気な隊員がいるかぎり負傷していない'},
  {key:'door_guard',name:'突入中は戸口を押さえる',rule:'2人が部屋の中にいる間、戸口役がそのドアから4m以内にいる（戸口役がいる組だけ）'},
  {key:'rear_watch',name:'退路役は増援の来る方を見る',rule:'止まっている退路役が、来た道か増援の入口の方を向いている'},
  {key:'rear_wall',name:'退路役は背中に壁',rule:'4人の組で、止まっている退路役の背中側に壁や遮蔽物がある'},
  {key:'no_clip',name:'壁を抜けない',rule:'隊員の歩いた区間が壁を横切らない'},
  {key:'wounded_close',name:'負傷者は槍から離さない',rule:'攻めている間の負傷者が、穂先の4人から10m以内にいる'},
  {key:'shaft_close',name:'柄は穂先を支える',rule:'攻めている間の予備が、穂先の4人から7m以内にいる'},
  {key:'rear_covered',name:'下がるときは後ろを見る',rule:'撤退中・帰り道で、誰かが後ろを見ている'},
  {key:'cover_inop',name:'戦えない仲間の向きを代わりに見る',rule:'少しの間戦えない隊員がいるとき、8m以内の仲間がその隊員の向いていた方を見ている（外のゲームから知らせが来たときだけ）'}];
const TIP=['room_clear','doorway_watch','door_watch','corridor_hold','entry_member'];
function auditor(st){const C={};for(const c of CHECKS)C[c.key]={ok:0,n:0};const add=(k,ok)=>{C[k].n++;if(ok)C[k].ok++};const prevPos=new Map(),prevRoom=new Map(),firstIn={},cleared={};let nextT=0;const wsAll=()=>st.wsND||(st.wsND=null);
  const ang=(a,b)=>{let d=Math.abs(((a-b)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI);return d};
  function tick(){const W=st.L.walls;
    for(const o of st.ops){if(!o.alive||o.escort){prevPos.delete(o);continue}const pp=prevPos.get(o);if(pp&&Math.hypot(pp[0]-o.pos[0],pp[1]-o.pos[1])>.02){let hit=false;for(const[a,b]of W){const cr=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);if(cr(a,b,pp)*cr(a,b,o.pos)<0&&cr(pp,o.pos,a)*cr(pp,o.pos,b)<0){hit=true;break}}if(st.t>=nextT||hit)add('no_clip',!hit)}prevPos.set(o,o.pos.slice());
      const rm=CQB.roomOf(st.L,o.pos),pr=prevRoom.get(o);prevRoom.set(o,rm);
      if(rm!=='hall'&&pr!==rm&&!(st.cleared||{})[rm]&&!st.cxPhase){const f=firstIn[rm];if(!f){firstIn[rm]={t:st.t,by:o,done:false};const X=chainOf(st,o),healthy=X&&X.units.some(u=>u.alive&&u.hp>=2);if(['room_clear','doorway_watch','entry_member'].includes(o.cxRole))add('healthy_tip',o.hp>=2||!healthy)}
        else if(!f.done&&f.by!==o){f.done=true;add('pair_entry',st.t-f.t<=2.5);if(['room_clear','doorway_watch','entry_member'].includes(o.cxRole)){const X=chainOf(st,o),healthy=X&&X.units.some(u=>u.alive&&u.hp>=2);add('healthy_tip',o.hp>=2||!healthy)}}}}
    for(const rm in firstIn){const f=firstIn[rm];if(!f.done&&st.t-f.t>2.5){f.done=true;const alone=st.ops.filter(u=>u.alive&&!u.escort).length<2;if(!alone)add('pair_entry',false)}}
    for(const rm in (st.cleared||{})){if(cleared[rm])continue;cleared[rm]=1;const C2=st.L.cells.map((c,i)=>[c,i]).filter(([c])=>c.room===rm);if(!C2.length||!st.seenIn)continue;const sn=C2.filter(([c,i])=>st.seenIn[i]).length/C2.length;add('seen_inside',sn>=.9)}
    if(st.t<nextT)return;nextT=st.t+.5;
    for(const o of st.ops){if(!o.alive||!o.inop||st.t>=o.inop.until)continue;const a=o.inop.face0!=null?o.inop.face0:(o.inop.face0=o.face);add('cover_inop',st.ops.some(u=>u!==o&&u.alive&&Math.hypot(u.pos[0]-o.pos[0],u.pos[1]-o.pos[1])<8&&ang(u.face,a)<Math.PI/4))}
    const tip=st.ops.filter(o=>o.alive&&TIP.includes(o.cxRole)),dTip=o=>tip.length?Math.min(...tip.map(t=>Math.hypot(t.pos[0]-o.pos[0],t.pos[1]-o.pos[1]))):0;
    if(!st.cxPhase){for(const X of st.cxs||[]){const inR=X.units.filter(u=>u.alive&&u.cxIn&&['room_clear','doorway_watch'].includes(u.cxRole));const dw=X.units.find(u=>u.alive&&u.cxRole==='door_watch');const tk=X.tasks&&X.tasks[X.ti],D=tk&&tk.door&&st.L.doors[tk.door];if(inR.length>=2&&dw&&D)add('door_guard',Math.hypot(dw.pos[0]-D.c[0],dw.pos[1]-D.c[1])<=4)}
      for(const o of st.ops){if(!o.alive||o.escort)continue;
        if(o.cxRole==='retreat_guard'&&!(o.path&&o.path.length)&&!o.rgPk){const ex=(st.exDoors||[]).map(d=>d.in),tg=[o.home].concat(ex);add('rear_watch',tg.some(q=>ang(o.face,Math.atan2(q[1]-o.pos[1],q[0]-o.pos[0]))<75*Math.PI/180));if(st.ops.length<=5)add('rear_wall',CQB.backCov(st,o.pos,o.face)>=.43)}
        if(o.cxRole==='wounded'&&tip.length)add('wounded_close',dTip(o)<=10);if(o.cxRole==='reserve'&&tip.length)add('shaft_close',dTip(o)<=7)}}
    else{const mv=st.ops.filter(o=>o.alive&&!o.escort&&o.path&&o.path.length);if(mv.length>1){const far=mv.reduce((a,b)=>Math.hypot(b.pos[0]-b.home[0],b.pos[1]-b.home[1])>Math.hypot(a.pos[0]-a.home[0],a.pos[1]-a.home[1])?b:a),pd=Math.atan2(far.path[0][1]-far.pos[1],far.path[0][0]-far.pos[0]);add('rear_covered',st.ops.some(o=>o.alive&&ang(o.face,pd+Math.PI)<Math.PI/4)||(st.cxPhase==='retreat'&&st.ops.some(o=>o.alive&&o.cxRole==='retreat_cover')))}}}
  function report(){return CHECKS.map(c=>({key:c.key,name:c.name,rule:c.rule,checked:C[c.key].n,kept:C[c.key].ok,rate:C[c.key].n?r3(C[c.key].ok/C[c.key].n):null}))}
  return {tick,report,raw:C}}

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
  const st=CQB.newGame(L,cfg,opts.seed==null?null:mulberry(opts.seed));let li=0,di=0,si=0;const auto=opts.autoSignal!==false,T=tracker(st),A=auditor(st);
  const S={level:L,state:st,
    step(sec){const n=Math.max(1,Math.round((sec==null?DT:sec)/DT));for(let i=0;i<n&&!st.res;i++){CQB.step(st);if(auto&&CQB.ready(st))CQB.signal(st);T.tick();A.tick()}return snapshot(st)},
    decisions(){const L2=T.list(),out=L2.slice(di);di=L2.length;return out},
    allDecisions(){return T.list().slice()},
    doctrine(){return A.report()},
    // 外のゲームが敵を動かすとき：敵の位置と生死を入れる（AIも射撃もこちらではしない）
    setEnemies(list){for(const h of list||[]){let e=st.en.find(x=>x.host&&x.hostId===h.id);if(!e){e={kind:h.kind||'guard',label:h.label||'敵',room:CQB.roomOf(st.L,h.pos),pos:h.pos.slice(),face:h.face||0,path:[],i:st.en.length,alive:h.alive!==false,alert:true,alertAt:0,apt:null,stun:0,tgt:null,react:0,cool:0,moving:false,seenBy:0,host:true,hostId:h.id};st.en.push(e)}e.pos=h.pos.slice();if(h.face!=null)e.face=h.face;e.alive=h.alive!==false;e.room=CQB.roomOf(st.L,e.pos)}return st.en.filter(e=>e.host).length},
    // 外のゲームの決まりで、隊員が少しの間戦えないとき（リロード・弾詰まり・戸口で挟まった等）。what を省けば撃てない・動けない・見られないの全部
    disable(memberId,opt){opt=opt||{};const o=st.ops.find(u=>u.i===memberId);if(!o||!o.alive)return false;CQB.stopOp(st,o,opt.seconds==null?2:opt.seconds,opt.what||['fire','move','look'],opt.why||null);return true},
    // 外のゲームで隊員が撃たれたとき
    hit(memberId,opt){const o=st.ops.find(u=>u.i===memberId);if(!o||!o.alive)return false;o.hp-=(opt&&opt.damage)||1;o.hitT=st.t;if(o.hp<=0){o.alive=false;o.tgt=null;st.logs.push({t:st.t,m:o.name+'が撃たれて倒れた','c':'bad'})}else st.logs.push({t:st.t,m:o.name+'が撃たれて負傷','c':'bad'});return true},
    // 隊員が外の敵へ撃った記録（当たったかは外のゲームが決める）
    shots(){const L2=st.hostShots||[],out=L2.slice(si);si=L2.length;return out},
    // 隊員ごとの、いまの動き（外のゲームの体に写すための指示）
    orders(){const D=T.list();return st.ops.filter(o=>!o.escort).map(o=>{let why=null;for(let k=D.length-1;k>=0;k--)if(D[k].id===o.i){why=D[k].text;break}return{id:o.i,name:o.name,alive:o.alive,role:o.cxRole||null,roleLabel:ROLE_JA[o.cxRole]||null,pos:P2(o.pos),moveTo:o.path&&o.path.length?P2(o.path[0]):null,dest:o.path&&o.path.length?P2(o.path[o.path.length-1]):null,face:r3(o.face),fireAt:o.tgt&&o.tgt.alive?(o.tgt.host?o.tgt.hostId:st.en.indexOf(o.tgt)):null,cannot:o.inop&&st.t<o.inop.until?{fire:o.inop.fire,move:o.inop.move,look:o.inop.look,until:r3(o.inop.until)}:null,coversFor:o.coverFor&&st.t<o.coverFor.until?o.coverFor.o.i:null,why}})},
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
    members:st.ops.filter(o=>!o.escort).map(o=>({id:o.i,name:o.name,start:P2(o.home)})),frames,events:S.events(),decisions:S.allDecisions(),doctrine:S.doctrine()}}

// ---------- 読んで分かる説明 ----------
function fmtT(t){const m=Math.floor(t/60),s=Math.floor(t%60);return m+':'+String(s).padStart(2,'0')}
function explain(level,opts){opts=Object.assign({every:0},opts||{});const R=run(level,opts);const lines=R.decisions.map(d=>fmtT(d.t)+'  '+d.text);
  const res=R.result,kind={clear:'制圧',missed:'取り残し',retreat:'撤退',fail:'失敗',timeout:'時間切れ'}[res.kind]||res.kind;
  return {result:R.result,doctrine:R.doctrine,text:'# '+R.stage.name+'（シード'+(R.seed==null?'なし':R.seed)+'・'+R.skill+'）\n\n結果：'+kind+'、'+Math.round(res.seconds)+'秒、'+res.members+'人中'+res.down+'人が倒れた\n\n## 何をなぜしたか\n\n'+lines.join('\n')+'\n\n## ドクトリンどおりに動いたか\n\n'+R.doctrine.filter(c=>c.checked).map(c=>'- '+c.name+'：'+c.kept+'/'+c.checked+'（'+Math.round(c.rate*100)+'%）'+'　'+c.rule).join('\n')+'\n'}}

// ---------- 同じ場面で前の版と比べる ----------
// other は別の版の Ace（例：require('旧版/ace.js')）。同じステージ・同じシードで回し、判断が最初に分かれた所と、守り具合の差を返す
function compare(level,opts){opts=opts||{};const other=opts.other;if(!other)throw new Error('opts.other に比べる相手の Ace を渡してください');const o2=Object.assign({},opts,{every:0});delete o2.other;
  /* 前の版がまだ判断の記録を持たないときは、その版の状態にこちらの記録係を付けて回す */
  const runOther=()=>{const S=other.session(level,o2);if(S.allDecisions)return other.run(level,o2);const st=S.state,T=tracker(st),Au=auditor(st);while(!S.done&&st.t<(o2.maxSeconds||600)){S.step(DT);T.tick();Au.tick()}return{result:S.result(),decisions:T.list(),doctrine:Au.report()}};
  const A=run(level,o2),B=runOther();const key=d=>(d.who||'')+'|'+d.text.replace(/[0-9.]+/g,'#');const ka=A.decisions.map(key),kb=B.decisions.map(key);let i=0;while(i<ka.length&&i<kb.length&&ka[i]===kb[i])i++;
  const dA=Object.fromEntries((A.doctrine||[]).map(c=>[c.key,c])),dB=Object.fromEntries((B.doctrine||[]).map(c=>[c.key,c]));
  return {same:i===ka.length&&i===kb.length,splitAt:i<Math.max(ka.length,kb.length)?{index:i,t:(A.decisions[i]||B.decisions[i]).t,now:A.decisions[i]?A.decisions[i].text:null,before:B.decisions[i]?B.decisions[i].text:null}:null,
    result:{now:A.result,before:B.result},doctrine:CHECKS.map(c=>({name:c.name,now:dA[c.key]?dA[c.key].rate:null,before:dB[c.key]?dB[c.key].rate:null}))}}

// ---------- 何回も回して、決まりを守れた割合を数える ----------
function conformance(level,opts){opts=opts||{};const N=opts.runs||20,seed0=opts.seed||1,tot={};for(const c of CHECKS)tot[c.key]={ok:0,n:0};const kinds={};
  /* opts.with に別の版の Ace を渡すと、その版の動きをこちらの決まりで数える（前の版と比べるとき） */const AX=opts.with||null,o3=Object.assign({},opts);delete o3.with;
  for(let i=0;i<N;i++){const S=(AX||{session}).session(level,Object.assign({},o3,{seed:seed0+i}));let rep;if(!AX||S.doctrine){while(!S.done&&S.state.t<(opts.maxSeconds||600))S.step(.25);rep=S.doctrine()}else{const Au=auditor(S.state);while(!S.done&&S.state.t<(opts.maxSeconds||600)){S.step(DT);Au.tick()}rep=Au.report()}for(const c of rep){tot[c.key].ok+=c.kept;tot[c.key].n+=c.checked}const k=S.result().kind;kinds[k]=(kinds[k]||0)+1}
  const rows=CHECKS.map(c=>({key:c.key,name:c.name,rule:c.rule,checked:tot[c.key].n,kept:tot[c.key].ok,rate:tot[c.key].n?r3(tot[c.key].ok/tot[c.key].n):null}));const rated=rows.filter(r=>r.rate!=null);
  return {runs:N,skill:opts.skill||'ace',score:rated.length?r3(rated.reduce((a,r)=>a+r.rate,0)/rated.length):null,checks:rows,results:kinds}}

// ---------- 何回も回して比べる ----------
function evaluate(level,opts){opts=opts||{};const N=opts.runs||20,seed0=opts.seed||1;let down=0,mem=0,T=0,kinds={};
  for(let i=0;i<N;i++){const S=session(level,Object.assign({},opts,{seed:seed0+i}));while(!S.done&&S.state.t<(opts.maxSeconds||600))S.step(1);const r=S.result();down+=r.down;mem+=r.members;T+=r.seconds;kinds[r.kind]=(kinds[r.kind]||0)+1}
  return {runs:N,skill:opts.skill||'ace',learned:opts.learned!==false&&!!EXP?expInfo().updated:null,downRate:r3(down/Math.max(1,mem)),avgSeconds:r3(T/N),results:kinds}}

return {version:VERSION,doctrine,roles,stages,validate,session,run,evaluate,explain,compare,conformance,checks:()=>CHECKS.map(c=>Object.assign({},c)),world:WORLD,loadExp,useExp,expInfo,skills:Object.keys(CQB.SKILL)};
});
