// 妨害・車両・火砲・航空機・船舶（ツーマンセル突入の追加要素）
// どの兵器も「移動方法（MOVE）」と「効果範囲（AREA）」と、それを届ける「武器（WEAPON）」の組み合わせで表す。
// 兵器ごとの処理は書かない。新しい兵器（未来の兵器も）は下の CAT にデータを足すだけで入る。設計の説明は HAZARDS.md。
// 隊員の対応も兵器の名前ではなく効果の性質（警報があるか、装甲が抜けるか、視線を切るか、通れないか、通信を切るか）で決める。
var HZM=(function(){
'use strict';
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],mul=(a,k)=>[a[0]*k,a[1]*k],len=a=>Math.hypot(a[0],a[1]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1],ang=a=>Math.atan2(a[1],a[0]);
const norm=a=>{const l=len(a)||1;return[a[0]/l,a[1]/l]},perp=a=>[-a[1],a[0]];
const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
const D2R=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

// ====================================================================
// 型（どれもデータ。省いた項目は既定値）
// MOVE（移動方法）
//   dom   : 'foot' 徒歩 | 'ground' 地上の車両 | 'water' 水上 | 'air' 空中
//   v     : 最高速度 m/s      acc : 加速 m/s²（0なら即座）      turn : 旋回 度/s
//   alt   : 普段の高さ m（0 地上、3以上で低い遮蔽の上から見える、10以上で屋根のない所はすべて見える）
//   jump  : {d 一回の跳躍の距離 m, t かかる秒, h 跳躍中の高さ m, cd 次まで秒, fuel 使う持続}  跳躍・急加速・ブースト
//   fuel  : {max 持続の秒数, regen 1秒に戻る量}  ブースト・燃料・電池（無ければ無制限）
//   size  : 車体の半径 m（0より大きいと視線と弾を止め、隊員の遮蔽になる）
//   terr  : 地形の札ごとの速さの倍率 {mud:.3, water:0, wire:'crush'|'cut'|'stop'}（無い札は効果範囲の slow をそのまま使う）
//   vmin  : 最低速度 m/s（止まれない機体。航空機・船・走り続ける車両の縦列）
//   glat  : 横にかけられる加速度 m/s²（旋回半径 = 速さ²/glat、遅いほど小さく回れる）   bleed : 目いっぱい曲がると1秒に落ちる速さ m/s
// AREA（効果範囲）
//   shape : 'circle'(r) | 'strip'(len,w 進む向きに細長い帯) | 'seg'(線) | 'rect' | 'point'(当たった相手だけ)
//   tag   : 地形の札（mud, water, wire, smoke, jam など。移動方法の terr と組み合わせる）
//   dur   : 残る秒数（0 は一瞬）   grow : 広がりきるまで秒   drift : 風で流れる m/s [x,y]
//   sight : 視線を切る（その中を 1/sight m 以上通る視線は通らない）
//   slow  : 徒歩の速さの倍率      comms : 無線が使えない     block : {cut 切って通るまで秒} 通れない線
//   harm  : {r1 致命の半径, r2 負傷の半径, p1, p2, pen 貫通の強さ, top 上から(屋根の下は防げる)}
// WEAPON（武器：効果範囲を届ける方法）
//   deliv : 'direct' 直接狙う | 'lob' 曲射（見えない所へ。着弾まで flight 秒、warn 秒前に飛来音） | 'pass' 上空を通り過ぎて帯に撃つ | 'place' 投げて置く
//   range, cd 次まで秒, aim 狙う秒, acc 当たる確率, err 着弾のずれ m, flight, warn, salvo {n, gap}, ammo, sel 'near'|'armor'|'cluster', area
//   arc   : 射界 {c 車体の向きからの中心 度, half 片側 度}（無ければ全周。砲塔があれば砲塔が向く範囲）。正面砲・側面砲・後部砲は arc の違いだけ
//   'line': 直線兵器（まっすぐ飛ぶ弾。誘導なし）。射界×射程がそのままキルゾーン（機首の細い円錐、舷側の扇形）。vm 弾の速さ m/s、disp 散布（角度 rad）、
//           aim 狙いを合わせる秒（同じ相手を射界に入れ続けるほど当たる。正面ですれ違うだけでは当たりにくい）、salvo.n 1回に撃つ弾数、dmg 1発の被害。当たる確率は「的の大きさ」と「弾が届くまでに相手が曲がってずれる距離＋散布」の比（fleet.js）
// UNIT（車両・砲台・航空機・船・機体）
//   side 'en'|'op', move, armor 装甲（0 なし、1 軽い、2 中、3 重い。pen が armor 以上で効く。横・後ろからは +1）, hp
//   sight {r, half 片側の角度, turret 砲塔を持つか, rate 砲塔の旋回 度/s}, weapons [武器]
//   profile : 見る向きごとの被弾面積の割合 {front, side, rear, top}（正射影の割合。当たる確率に掛かる。3Dでも高さの差から上下を混ぜる）
//   rt  : 的の大きさ（真横から見た半径 m。profile を掛けて使う）
//   act : 'fleet' 止まれない縦列で戦う（fleet.js） | 'loop' 道を回る | 'escort' 味方の歩兵と並んで進む | 'pass' ときどき上空を通る | 'offmap' 地図の外から撃つ | 'call' 呼ばれたら来る | 'hunt' 間合いを取って追う
// ====================================================================
const CAT={
 move:{
  foot:{dom:'foot',v:1.6},
  wheeled:{dom:'ground',v:6,acc:2,turn:40,size:1.4,terr:{mud:.3,water:0,wire:'stop'}},
  tracked:{dom:'ground',v:4.5,acc:1.5,turn:30,size:1.8,terr:{mud:.75,water:0,wire:'crush'}},
  boat:{dom:'water',v:5,acc:1.5,turn:35,size:1.2},
  jet:{dom:'air',v:70,alt:300},
  rotor:{dom:'air',v:22,alt:40},
  battery:{dom:'air',v:0,alt:0},// 地図の外の砲台（動かない）
  // 未来の例：超高機動の装甲人型機（作品の機体ではなく汎用の型）。速く、急に向きを変え、跳躍とブーストで回避する
  // 宇宙の例：平面の船を立体にしたもの。alt を3つ目の座標として持つ（ステージにはまだ置いていない。型で表せることの見本）
  void:{dom:'air',v:30,acc:4,turn:15,alt:0,size:6,fuel:{max:600,regen:0}},
  // 止まれない機体（縦一列で戦う。fleet.js）：旋回半径は速さ²/glat。戦闘機は巡航で約700m、艦は約730m
  fighter:{dom:'air',v:230,vmin:110,acc:12,glat:75,bleed:16,alt:3000},
  warship:{dom:'water',v:16,vmin:5,acc:.12,glat:.35,bleed:.06},
  agile:{dom:'ground',v:14,acc:25,turn:220,alt:0,size:1.3,jump:{d:18,t:.45,h:8,cd:2.5,fuel:6},fuel:{max:30,regen:1.5},terr:{mud:.8,water:.5,wire:'crush'}}
 },
 area:{
  mud:{shape:'rect',tag:'mud',slow:.45,label:'泥濘',col:'rgba(110,80,45,.55)'},
  water:{shape:'rect',tag:'water',slow:.25,label:'水（渡渉）',col:'rgba(40,90,150,.55)'},
  wire:{shape:'seg',tag:'wire',block:{cut:6},label:'有刺鉄線',col:'#b9a27a'},
  smoke:{shape:'circle',tag:'smoke',r:3.2,grow:2.5,dur:35,drift:[.08,0],sight:.7,label:'煙幕',col:'rgba(200,205,210,.55)'},
  jam:{shape:'circle',tag:'jam',r:12,dur:0,comms:true,label:'通信障害',col:'rgba(170,110,220,.9)'},
  bullet:{shape:'point',harm:{p1:1,pen:0}},
  mgBurst:{shape:'point',harm:{p1:1,pen:1}},
  he:{shape:'circle',r:0,harm:{r1:1.6,r2:4.5,p1:.6,p2:.35,pen:3}},
  atHit:{shape:'point',harm:{p1:1,pen:3,r1:1.2,r2:2.5,p2:.3}},
  mortar:{shape:'circle',r:0,harm:{r1:4,r2:11,p1:.55,p2:.3,pen:2,top:1}},
  strafe:{shape:'strip',len:34,w:4,harm:{r1:2,r2:4,p1:.5,p2:.2,pen:2,top:1}},
  bomb:{shape:'strip',len:24,w:10,harm:{r1:5,r2:9,p1:.75,p2:.3,pen:4,top:1}},
  smokeShell:{shape:'circle',r:0,harm:null,then:'smoke'},
  rocketPod:{shape:'circle',r:0,harm:{r1:2.5,r2:6,p1:.5,p2:.3,pen:3}}
 },
 weapon:{
  rifle:{deliv:'direct',range:45,cd:.6,aim:.4,acc:.22,area:'bullet',sel:'near'},
  mg:{deliv:'direct',range:55,cd:.5,aim:.3,acc:.2,area:'mgBurst',sel:'near'},
  cannon:{deliv:'direct',range:70,cd:7,aim:1.4,acc:.75,err:.8,flight:.2,area:'he',sel:'armor'},
  at:{deliv:'direct',range:60,cd:4,aim:2.5,acc:.75,err:1.5,flight:.4,area:'atHit',sel:'armor',ammo:2},
  smokeNade:{deliv:'place',range:18,cd:10,flight:.8,area:'smokeShell',ammo:1},
  mortar:{deliv:'lob',range:999,cd:26,flight:9,warn:1.6,err:13,errMin:4,salvo:{n:3,gap:3.5},area:'mortar',sel:'cluster'},
  strafe:{deliv:'pass',warn:3,area:'strafe',sel:'cluster'},
  bomb:{deliv:'pass',warn:4,area:'bomb',sel:'unit'},
  // 宇宙艦の例：正面砲と左右の舷側砲は射界（arc）の違いだけ
  spinal:{deliv:'direct',range:400,cd:12,aim:3,acc:.5,flight:1,arc:{c:0,half:8},area:'he',sel:'armor'},
  broadL:{deliv:'direct',range:250,cd:4,aim:1,acc:.35,flight:.8,arc:{c:-90,half:50},area:'he',sel:'near'},
  broadR:{deliv:'direct',range:250,cd:4,aim:1,acc:.35,flight:.8,arc:{c:90,half:50},area:'he',sel:'near'},
  // 遠くから撃つ型（広い野原で使う）：射程と見える距離だけが違う
  mgLong:{deliv:'direct',range:250,cd:.6,aim:.5,acc:.14,area:'mgBurst',sel:'near'},
  cannonLong:{deliv:'direct',range:400,cd:8,aim:2,acc:.6,err:2,flight:.5,area:'he',sel:'armor'},
  strafeFar:{deliv:'pass',warn:5,area:'strafe',sel:'cluster'},
  // 直線兵器（誘導なし）：機首の機関砲は細い円錐、艦砲は左右の扇形がキルゾーン
  gunNose:{deliv:'line',range:900,cd:.1,aim:1.5,acc:.8,vm:1000,disp:.004,arc:{c:0,half:3},dmg:1},
  gunBroadL:{deliv:'line',range:9000,cd:8,aim:24,salvo:{n:6},acc:.5,vm:760,disp:.0025,arc:{c:-90,half:60},dmg:1},
  gunBroadR:{deliv:'line',range:9000,cd:8,aim:24,salvo:{n:6},acc:.5,vm:760,disp:.0025,arc:{c:90,half:60},dmg:1},
  rockets:{deliv:'direct',range:55,cd:6,aim:.8,acc:.6,err:2.5,flight:.6,area:'rocketPod',sel:'cluster'}
 },
 unit:{
  tank:{name:'戦車',side:'en',move:'tracked',armor:3,hp:2,profile:{front:.55,side:1,rear:.6,top:.9},sight:{r:60,half:55,turret:1,rate:40},weapons:['mg','cannon'],act:{kind:'loop',pause:4}},
  tankFar:{name:'戦車（遠くから）',side:'en',move:'tracked',armor:3,hp:2,profile:{front:.55,side:1,rear:.6,top:.9},sight:{r:400,half:55,turret:1,rate:40},weapons:['mgLong','cannonLong'],act:{kind:'loop',pause:8}},
  gunshipFar:{name:'攻撃機（遠くから進入）',side:'en',move:'rotor',armor:1,hp:4,weapons:['strafeFar'],act:{kind:'pass',first:[20,40],every:[45,65],len:220}},
  apc:{name:'味方の装甲車',side:'op',move:'wheeled',armor:2,hp:2,profile:{front:.6,side:1,rear:.6,top:.8},sight:{r:45,half:180},weapons:['mg'],act:{kind:'escort',lead:7,near:10}},
  boat:{name:'哨戒艇',side:'en',move:'boat',armor:1,hp:6,profile:{front:.35,side:1,rear:.4,top:.7},sight:{r:50,half:180},weapons:['mg'],act:{kind:'loop',pause:2}},
  battery:{name:'迫撃砲（地図の外）',side:'en',move:'battery',armor:9,hp:1,weapons:['mortar'],act:{kind:'offmap',first:[12,30]}},
  gunship:{name:'攻撃機（掃射）',side:'en',move:'rotor',armor:1,hp:4,weapons:['strafe'],act:{kind:'pass',first:[18,40],every:[40,60],len:70}},
  cas:{name:'味方の航空支援',side:'op',move:'jet',armor:9,hp:1,weapons:['bomb'],act:{kind:'call',delay:30,uses:2,danger:6,cd:15,len:120}},
  // 宇宙艦の例：細長い船体は正面から見ると小さく（front .2）、横から見ると大きい（side 1）
  frigate:{name:'宇宙艦（見本）',side:'en',move:'void',armor:3,hp:6,profile:{front:.2,side:1,rear:.25,top:.7},sight:{r:500,half:180},weapons:['spinal','broadL','broadR'],act:{kind:'loop',pause:0}},
  // 止まれない縦列で戦う機体（fleet.js）。side は編隊ごとに決める
  fighter:{name:'戦闘機',move:'fighter',hp:3,rt:5,profile:{front:.1,side:1,rear:.25,top:1},weapons:['gunNose'],act:{kind:'fleet'}},
  warship:{name:'艦（直線砲）',move:'warship',hp:14,rt:28,profile:{front:.25,side:1,rear:.3,top:1},weapons:['gunBroadL','gunBroadR'],act:{kind:'fleet'}},
  // 未来の例：超高機動の装甲人型機。重い装甲（対戦車でしか抜けない）、跳躍で対戦車を避け、間合いを取って撃つ
  mech:{name:'高機動の装甲人型機',side:'en',move:'agile',armor:3,hp:3,profile:{front:.5,side:.6,rear:.5,top:.4},sight:{r:65,half:110},weapons:['mg','rockets'],act:{kind:'hunt',stand:24,strafe:.6}}
 },
 // 混ぜ方の単位（キット）：置く場所は地形から選ぶ（どのステージでも使える）。slot はステージが用意した道や水路
 kit:{
  mud:{name:'泥濘',items:[{zone:'mud',place:'outdoor',n:[2,4],size:[2.5,7]}]},
  wire:{name:'有刺鉄線',items:[{zone:'wire',place:'cross',n:[1,2]}]},
  jam:{name:'通信障害',items:[{zone:'jam',place:'map',n:[1,1],r:[.3,.45]}]},
  smokeScreen:{name:'敵の煙幕',items:[{zone:'smoke',place:'outdoor',n:[2,3],at:[6,45]}]},
  mortar:{name:'迫撃砲',items:[{unit:'battery'}]},
  gunship:{name:'攻撃機の掃射',items:[{unit:'gunship'}]},
  tank:{name:'敵の戦車',items:[{unit:'tank',slot:'armorLoop'}],needs:'armorLoop'},
  apc:{name:'味方の装甲車',items:[{unit:'apc',slot:'road'}],needs:'road'},
  boat:{name:'水路と哨戒艇',items:[{zone:'water',slot:'water'},{unit:'boat',slot:'waterPath'}],needs:'water'},
  cas:{name:'味方の航空支援',items:[{unit:'cas'}]},
  tankFar:{name:'敵の戦車（遠くから）',items:[{unit:'tankFar',slot:'farLoop'}],needs:'farLoop'},
  gunshipFar:{name:'攻撃機（遠くから進入）',items:[{unit:'gunshipFar'}]},
  mech:{name:'高機動の装甲人型機',items:[{unit:'mech',slot:'armorLoop'}],needs:'armorLoop'}
 },
 // 隊員の持ち物（何人に1つ）
 issue:{smokeNade:{every:2},at:{every:4}}
};
const ref=(kind,x)=>typeof x==='string'?CAT[kind][x]:x;

// ====================================================================
let H=null;// エンジンから渡される道具（視線・歩ける場所・乱数・記録）
const R=()=>H.rnd();
const span=v=>Array.isArray(v)?v[0]+R()*(v[1]-v[0]):v;
const ispan=v=>Array.isArray(v)?Math.floor(v[0]+R()*(v[1]-v[0]+1)):v;
function inRect(r,p,m){m=m||0;return p[0]>r[0]-m&&p[0]<r[2]+m&&p[1]>r[1]-m&&p[1]<r[3]+m}
// 屋根の下か（閉じた部屋は屋根あり、塹壕は屋根なし、通路は L.hz.roofed に載っていれば屋根あり）
function cover(st,p){const L=st.L;for(const id in L.rooms){const Rm=L.rooms[id];if(!Rm.open&&inRect(Rm.r,p))return Rm.kind==='trench'?'trench':'roof'}
  const hs=L.halls||[];for(let i=0;i<hs.length;i++)if(inRect(hs[i],p))return(L.hz.roofed||[]).includes(i)?'roof':'open';return'open'}
const outdoor=(st,p)=>cover(st,p)!=='roof';
function segCircle(p,q,c,r){const d=sub(q,p),f=sub(p,c),a=dot(d,d)||1e-9,b=2*dot(f,d),cc=dot(f,f)-r*r,disc=b*b-4*a*cc;if(disc<=0)return 0;const s=Math.sqrt(disc),t1=clamp((-b-s)/(2*a),0,1),t2=clamp((-b+s)/(2*a),0,1);return(t2-t1)*Math.sqrt(a)}
function segX(a,b,c,d){const r=sub(b,a),s=sub(d,c),den=r[0]*s[1]-r[1]*s[0];if(Math.abs(den)<1e-9)return null;const t=((c[0]-a[0])*s[1]-(c[1]-a[1])*s[0])/den,u=((c[0]-a[0])*r[1]-(c[1]-a[1])*r[0])/den;return t>=0&&t<=1&&u>=0&&u<=1?{t,u}:null}
function zoneR(st,z){return z.r*(z.a.grow?clamp((st.t-z.t0)/z.a.grow,.15,1):1)}
function inZone(st,z,p){if(st.t<z.t0||z.t1!=null&&st.t>z.t1)return false;if(z.a.shape==='circle')return len(sub(p,z.c))<zoneR(st,z);if(z.a.shape==='rect')return inRect(z.rect,p);return false}
function zonesAt(st,p,f){return st.hz.zones.filter(z=>(!f||f(z.a))&&inZone(st,z,p))}

// ---------- 準備 ----------
function init(st,helpers){H=helpers;const L=st.L,spec=L.hz;
  const hz=st.hz={zones:[],units:[],pend:[],fx:[],danger:[],kinds:[],c:{},grp:{},obsT:-9,obs:[],note:[]};
  hz.wsLow=H.grid(L.walls.slice(0,L.walls.length-4*L.obst.length));
  // 学んだ値（隊員ごと）：hzr 警報への反応の速さ、hzd 避ける距離の余裕、hzs 煙幕を置く位置（脅威までの割合）
  for(const o of st.ops){const M=st.cfg.learn===false?null:((((st.cfg.exp||{}).m||{})[L.key]||{})[o.hTeam+':'+o.hj]);o.hzP={r:clamp((M&&M.hzr)||0,-.3,.3),d:clamp((M&&M.hzd)||0,-2,4),s:clamp((M&&M.hzs)||0,-.2,.2)}}
  // 持ち物を配る
  const iss=Object.assign({},CAT.issue,spec.issue||{});
  for(const w in iss){const I=iss[w];if(!I)continue;const W=ref('weapon',w);for(const o of st.ops){if(o.i%I.every===(I.every-1)){o.kit=o.kit||{};o.kit[w]=I.ammo!=null?I.ammo:W.ammo||1}}}
  // 混ぜる要素を選ぶ（固定のものと、毎回くじで選ぶもの）
  let kits=(spec.fixed||[]).slice();
  // 状況カード：歩兵どうしの戦いに、各側0〜1つの支援を決めたカードを1枚引き、天候・地形の重ねを0〜2枚足す
  if(spec.cards&&!st.cfg.hzKits){const cs=spec.cards,c=st.cfg.hzCard?cs.find(x=>x.id===st.cfg.hzCard)||cs[0]:cs[Math.floor(R()*cs.length)];hz.card=c.id;hz.cardName=c.name;hz.cardKits=c.kits.slice();kits=kits.concat(c.kits);
    if(spec.layers&&st.cfg.hzLayers!==false){const bag=spec.layers.pool.slice(),n=ispan(spec.layers.k||[0,2]);for(let i=0;i<n&&bag.length;i++){const j=Math.floor(R()*bag.length);kits.push(bag[j]);bag.splice(j,1)}}}
  if(spec.mix){const pool=spec.mix.pool.filter(k=>{const K=CAT.kit[k.id||k];return K&&(!K.needs||(spec.slots||{})[K.needs])}),n=ispan(spec.mix.k||[2,3]);const bag=pool.slice();
    for(let i=0;i<n&&bag.length;i++){let tw=bag.reduce((s,k)=>s+(k.w||1),0),x=R()*tw,j=0;for(;j<bag.length-1;j++){x-=bag[j].w||1;if(x<=0)break}kits.push(bag[j].id||bag[j]);bag.splice(j,1)}}
  if(st.cfg.hzKits)kits=st.cfg.hzKits.slice();// 画面や試験で中身を指定するとき
  for(const id of kits){const K=CAT.kit[id];if(!K)continue;hz.kinds.push(id);for(const it of K.items)place(st,it)}
  const extra=hz.kinds.filter(k=>!(hz.cardKits||[]).includes(k)&&!(spec.fixed||[]).includes(k)).map(k=>CAT.kit[k].name);
  if(hz.card||hz.kinds.length)H.log(st,'この回の状況：'+(hz.cardName?hz.cardName+(extra.length?'＋'+extra.join('・'):''):hz.kinds.map(k=>CAT.kit[k].name).join('・')),'info')}

// 地形から置き場所を選ぶ
function outdoorRects(st){const L=st.L,out=[];for(const id in L.rooms){const Rm=L.rooms[id];if(Rm.open)out.push(Rm.r)}(L.halls||[]).forEach((h,i)=>{if(!(L.hz.roofed||[]).includes(i))out.push(h)});return out}
function pickIn(r,m){return[r[0]+m+R()*Math.max(0,r[2]-r[0]-2*m),r[1]+m+R()*Math.max(0,r[3]-r[1]-2*m)]}
const nearSpawn=(st,p,d)=>st.ops.some(o=>len(sub(o.home,p))<d);
function place(st,it){const L=st.L,hz=st.hz,n=ispan(it.n||1),slots=L.hz.slots||{};
  for(let k=0;k<n;k++){
   if(it.zone){const a=ref('area',it.zone);const z={a,t0:0,t1:null};
    if(it.at){z.t0=span(it.at);if(a.dur)z.t1=z.t0+a.dur}else if(a.dur)z.t1=a.dur;
    if(it.slot){const s=slots[it.slot];if(!s)continue;z.rect=s.slice()}
    else if(it.place==='outdoor'){const rs=outdoorRects(st);if(!rs.length)continue;const r=rs[R()*rs.length|0],w=span(it.size||[3,5]),h=span(it.size||[3,5]);let c;for(let g=0;g<20;g++){c=pickIn(r,.5);if(!nearSpawn(st,c,3))break}
      if(a.shape==='rect')z.rect=[Math.max(r[0],c[0]-w/2),Math.max(r[1],c[1]-h/2),Math.min(r[2],c[0]+w/2),Math.min(r[3],c[1]+h/2)];else{z.c=c;z.r=a.r||3}}
    else if(it.place==='map'){z.c=[R()*L.W,R()*L.H];z.r=span(it.r||[.3,.4])*Math.min(L.W,L.H)}
    else if(it.place==='cross'){// 通路や通りを横切る線（細い向きに張る）、開けた所では進む向き（北）に直角の線
      const rs=outdoorRects(st).concat((L.halls||[]).filter((h,i)=>(L.hz.roofed||[]).includes(i)));if(!rs.length)continue;let ok=false;
      for(let g=0;g<25&&!ok;g++){const r=rs[R()*rs.length|0],w=r[2]-r[0],h=r[3]-r[1];
        if(Math.max(w,h)/Math.min(w,h)>2.2&&Math.min(w,h)<6){if(w>h){const x=r[0]+w*(.2+.6*R());z.seg=[[x,r[1]+.02],[x,r[3]-.02]]}else{const y=r[1]+h*(.2+.6*R());z.seg=[[r[0]+.02,y],[r[2]-.02,y]]}}
        else{const y=r[1]+h*(.35+.35*R()),l=Math.min(w-1,span([12,22])),x=r[0]+.5+R()*Math.max(0,w-1-l);z.seg=[[x,y],[x+l,y]]}
        const mid=mul(add(z.seg[0],z.seg[1]),.5);ok=!nearSpawn(st,mid,3)&&!st.ops.some(o=>segDist(z.seg,o.home)<1.2)}
      if(!ok)continue;z.gaps=[]}
    if(it.r&&z.r==null)z.r=span(it.r);if(z.r==null&&a.r)z.r=a.r;
    hz.zones.push(z)}
   if(it.unit){const U=Object.assign({},ref('unit',it.unit));const M=ref('move',U.move);const u={U,M,side:U.side,name:U.name,hp:U.hp,alive:true,vel:[0,0],hdg:0,aim:0,alt:M.alt||0,fuel:M.fuel?M.fuel.max:0,jumpCd:0,cool:{},aimT:{},ammo:{},act:Object.assign({},U.act),i:hz.units.length,hitT:-9};
    for(const w of U.weapons||[]){const W=ref('weapon',w);u.cool[w]=0;u.ammo[w]=W.ammo!=null?W.ammo:1e9}
    if(it.slot){const s=slots[it.slot];if(!s)continue;u.path=s.map(p=>p.slice());u.pos=u.path[0].slice();u.wp=1%u.path.length;u.hdg=u.path.length>1?ang(sub(u.path[1],u.path[0])):-Math.PI/2;u.aim=u.hdg}
    else u.pos=null;
    const A=u.act;if(A.first!=null)A.next=span(A.first);if(A.kind==='call')A.left=A.uses;
    hz.units.push(u)}}}
// 見る向き：相手の向き（hdg）と高さの差から、正面・側面・後ろ・上の混ざり方を出し、被弾面積の割合（profile）を掛け合わせる。2Dでも3Dでも同じ式
function aspect(u,from,fromAlt){const v=sub(from,u.pos),h=len(v)||1,dz=(fromAlt||0)-(u.alt||0),el=Math.atan2(Math.abs(dz),h),rel=Math.abs(wrap(ang(v)-u.hdg));
  const pr=u.U.profile||{front:1,side:1,rear:1,top:1},c=Math.cos(rel),horiz=c>=0?c*pr.front+(1-c)*pr.side:-c*pr.rear+(1+c)*pr.side;return{expo:Math.cos(el)*horiz+Math.sin(el)*(pr.top!=null?pr.top:pr.side),flank:rel>70*D2R||el>45*D2R}}
function inArc(u,W,p){if(!W.arc)return true;const c=(u.U.sight&&u.U.sight.turret?u.aim:u.hdg)+(W.arc.c||0)*D2R;return Math.abs(wrap(ang(sub(p,u.pos))-c))<=W.arc.half*D2R}
function segDist(s,p){const d=sub(s[1],s[0]),t=clamp(dot(sub(p,s[0]),d)/(dot(d,d)||1),0,1);return len(sub(p,add(s[0],mul(d,t))))}

// ---------- 視線 ----------
// 煙の中を通る視線、車体を横切る視線は通らない（敵味方とも）。高い所からの視線は低い遮蔽を越える
function blocks(st,p,q){const hz=st.hz;for(const z of hz.zones){const a=z.a;if(!a.sight||st.t<z.t0||z.t1!=null&&st.t>z.t1)continue;if(segCircle(p,q,z.c,zoneR(st,z))>=1/a.sight)return true}
  for(const u of hz.units){if(!u.pos||!u.M.size||u.alt>=3)continue;const r=u.M.size*.8;if(len(sub(p,u.pos))<r||len(sub(q,u.pos))<r)continue;if(segCircle(p,q,u.pos,r)>.05)return true}return false}
// 機体から地点が見えるか
function unitSees(st,u,p){if(!u.pos)return false;if(u.alt>=10)return outdoor(st,p)&&!blocks(st,u.pos,p);const ws=u.alt>=3?st.hz.wsLow:st.ws;return H.los(ws,u.pos,p)&&!blocks(st,u.pos,p)}
function sees(st,p,q){return H.los(st.ws,p,q)&&!blocks(st,p,q)}

// ---------- 移動のかけ橋（エンジンの moveAlong から） ----------
function spdMul(st,p,M){let m=1;for(const z of st.hz.zones){const a=z.a;if(a.slow==null||!inZone(st,z,p))continue;const t=M&&M.terr&&M.terr[a.tag];m*=t!=null&&typeof t==='number'?t:a.slow}return m}
function mv(st,o,sp){const hz=st.hz,P=o.hzP||{r:0,d:0,s:0};
  if(o._hold>st.t)return 0;
  // 通信障害：新しい指示（道）が来たとき、無線が使えないので手信号か声で伝わるまで待つ
  if(o.path!==o._pref){const first=o._pref===undefined;o._pref=o.path;if(!first&&o.path.length&&st.t>=(o._commsCd||0)&&zonesAt(st,o.pos,a=>a.comms).length){const mates=st.ops.filter(m=>m!==o&&m.alive&&len(sub(m.pos,o.pos))<25);const voice=mates.some(m=>len(sub(m.pos,o.pos))<6),sign=mates.some(m=>sees(st,m.pos,o.pos));
    const d=(voice?.35:sign?.9:3)+P.r;o._hold=st.t+d;o._commsCd=st.t+d+4;/* 伝わったあとの細かい言い直しは待たない */cnt(st,'comms');if(!voice&&!sign&&tick(st,'commsSay',6))H.say(st,o,['無線が通じない、手信号で','指示が届かない、近くに寄れ']);return 0}}
  sp*=spdMul(st,o.pos,null);if(hz.danger.some(z=>len(sub(o.pos,z.c))<z.r)&&outdoor(st,o.pos))sp*=1.35;// 砲撃される場所は足を速めて抜ける
  // 有刺鉄線：切れ目があれば使い、無ければ切る
  const q=o.path[0];if(!q)return sp;const v=sub(q,o.pos),L=len(v);if(L<1e-6)return sp;const np=add(o.pos,mul(v,Math.min(L,Math.max(sp*H.DT,.3))/L));
  for(const z of hz.zones){if(!z.seg||st.t<z.t0)continue;const x=segX(o.pos,np,z.seg[0],z.seg[1]);if(!x)continue;const wl=len(sub(z.seg[1],z.seg[0])),s=x.u*wl;
    if(z.gaps.some(g=>s>g[0]+.25&&s<g[1]-.25))continue;
    const g=z.gaps.map(g=>[(g[0]+g[1])/2,g]).filter(([c])=>Math.abs(c-s)<8).sort((a,b)=>Math.abs(a[0]-s)-Math.abs(b[0]-s))[0];
    const wd=norm(sub(z.seg[1],z.seg[0])),nn=perp(wd),side=Math.sign(dot(sub(o.pos,z.seg[0]),nn))||1;
    if(g){const c=add(z.seg[0],mul(wd,g[0])),p1=add(c,mul(nn,side*.7)),p2=add(c,mul(nn,-side*.7));if(H.los(st.ws,o.pos,p1)){o.path.unshift(p1,p2);if(o.looks)o.looks.unshift(null,null);o._pref=o.path;return sp}}
    o._cut=(o._cut||0)+H.DT;o.speed=0;if(!o._cutSay){o._cutSay=1;H.say(st,o,['鉄線だ、切る','鉄線、援護してくれ'])}
    if(o._cut>=z.a.block.cut*(o.hp<2?1.4:1)){o._cut=0;o._cutSay=0;z.gaps.push([s-.75,s+.75]);cnt(st,'wireCut');H.log(st,o.name+'が有刺鉄線を切って通り道を作った','info')}return 0}
  return sp}
function spdEn(st,e){return spdMul(st,e.pos,null)}

// ---------- 記録 ----------
function cnt(st,k,n){st.hz.c[k]=(st.hz.c[k]||0)+(n||1)}
function tick(st,k,gap){const hz=st.hz;if(st.t-(hz.note[k]||-99)<gap)return false;hz.note[k]=st.t;return true}

// ---------- 被害 ----------
function hurtOp(st,o,n,why){if(!o.alive)return;o.hp-=n;o.hitT=st.t;cnt(st,'opHit');if(o.hp<=0){o.alive=false;o.tgt=null;o.hz=null;cnt(st,'opDead');cnt(st,'dead:'+why);H.log(st,why+'で'+o.name+'が倒れた','bad');for(const m of o.team.ops)if(m!==o&&m.alive)H.say(st,m,[o.name+'がやられた！',o.name+'ダウン！'])}
  else{H.log(st,why+'で'+o.name+'が負傷','bad');H.say(st,o,['くそ、食らった','負傷、まだ動ける'])}}
function killEn(st,e,why){if(!e.alive)return;e.alive=false;e.tgt=null;cnt(st,'enHz');if(tick(st,'enKill'+why,3))H.log(st,why+'で敵を倒した','good')}
function hurtUnit(st,u,dmg,why){if(!u.alive)return;u.hp-=dmg;u.hitT=st.t;if(u.hp<=0){u.alive=false;u.vel=[0,0];cnt(st,u.side==='en'?'unitKill':'unitLost');H.log(st,why+'で'+u.name+'を'+(u.side==='en'?'撃破':'失った'),u.side==='en'?'good':'bad');if(u.side==='en')H.coach(st,u.name+'を止めた。装甲には抜ける武器と、横か後ろから')}else if(tick(st,'uh'+u.i,1))H.log(st,u.name+'に命中（まだ動く）','info')}
// 守られ方：屋根（上からの効果）、塹壕、伏せ、遮蔽のそば
function prot(st,p,x,a){const c=cover(st,p);let f=1;if(c==='roof')f*=a.harm.top?.08:.25;else if(c==='trench')f*=.35;if(x&&x.proneT>st.t)f*=.5;if(x&&st.L.obst.some(r=>inRect(r,p,1.1)))f*=.75;return f}
function areaDist(a,c,dir,p){if(a.shape==='strip'){const d=norm(dir||[1,0]),v=sub(p,c),al=Math.abs(dot(v,d)),pp=Math.abs(dot(v,perp(d)));return al>a.len/2?1e9:Math.max(0,pp-a.w/2)}return len(sub(p,c))}
function impact(st,P){const a=P.area,hz=st.hz,hm=a.harm;hz.fx.push({p:P.at,t:st.t,r:hm?(hm.r2||1.5):3,a,dir:P.dir});
  if(a.then){const Z=ref('area',a.then);hz.zones.push({a:Z,c:P.at.slice(),r:Z.r,t0:st.t,t1:st.t+(Z.dur||30)});cnt(st,'smoke'+(P.side==='op'?'Op':'En'))}
  if(!hm)return;const who=P.label||'砲撃';
  if(a.shape==='point'){// 当たった相手だけ（外れたときは近くに落ちる）
    if(P.hitOp)hurtOp(st,P.hitOp,1,who);if(P.hitEn)killEn(st,P.hitEn,who);if(P.hitUnit)unitDmg(st,P.hitUnit,hm.pen,P.from,who);if(!hm.r1)return}
  const r1=hm.r1||0,r2=hm.r2||r1;
  for(const o of st.ops){if(!o.alive||o===P.hitOp)continue;const d=areaDist(a,P.at,P.dir,o.pos);if(d>r2)continue;const f=prot(st,o.pos,o,a),p=(d<=r1?hm.p1:hm.p2)*f;if(R()<p)hurtOp(st,o,d<=r1&&R()<.5?2:1,who)}
  for(const e of st.en){if(!e.alive||e===P.hitEn)continue;const d=areaDist(a,P.at,P.dir,e.pos);if(d>r2)continue;const f=prot(st,e.pos,null,a);if(R()<(d<=r1?hm.p1:hm.p2)*f)killEn(st,e,who)}
  for(const u of hz.units){if(!u.alive||!u.pos||u===P.hitUnit||u.alt>=10)continue;const d=areaDist(a,P.at,P.dir,u.pos);if(d<=Math.max(r1,u.M.size||0))unitDmg(st,u,(hm.pen||0)+(hm.top?1:0)-1,P.from,who)}
  if(P.deliv==='lob'||P.deliv==='pass')hz.danger.push({c:P.at.slice(),r:Math.max(12,r2+3),until:st.t+(P.deliv==='lob'?6:1.5),src:P.src})}
function unitDmg(st,u,pen,from,who){let p=pen;if(from&&u.pos&&aspect(u,from,0).flank)p+=1;if(p>=u.U.armor)hurtUnit(st,u,p>u.U.armor?2:1,who)}

// ---------- 撃つ（どの武器も同じ手順） ----------
function fire(st,src,W,wk,tgt,from){const a=ref('area',W.area),hz=st.hz,tp=tgt.pos||tgt,d=len(sub(tp,from));
  const P={area:a,at:null,side:src.U?src.side:src.team?'op':'en',from:from.slice(),deliv:W.deliv,src,label:(src.name||'')+(src.U?'の'+({mg:'機銃',cannon:'主砲',at:'対戦車',rockets:'ロケット',rifle:'射撃'}[wk]||'攻撃'):'')};
  if(src.ammo&&src.ammo[wk]!=null)src.ammo[wk]--;if(src.U)src._shotAt={p:tp.slice(),t:st.t};
  if(W.deliv==='direct'){let p=W.acc*(d>W.range*.6?1-(d-W.range*.6)/(W.range*.8):1);
    if(tgt.team){p*=(tgt.speed>.4?.7:1)*(tgt.proneT>st.t?.5:1)*(H.conceal(st,tgt)?.6:1)}
    else if(tgt.U){if(len(tgt.vel)>1)p*=.8;if(tgt._jumpT>st.t)p*=.25;p*=aspect(tgt,from,src.alt||0).expo}
    const hit=R()<clamp(p,0,1);P.at=hit?tp.slice():add(tp,mul([R()-.5,R()-.5],(W.err||1)*3+1));
    if(hit){if(tgt.team)P.hitOp=tgt;else if(tgt.U)P.hitUnit=tgt;else if(tgt.kind)P.hitEn=tgt}
    if(tgt.team)tgt.shotAt={p:from.slice(),t:st.t};
    P.t=st.t+(W.flight||0);if(!W.flight){impact(st,P);return}hz.pend.push(P);return}
  if(W.deliv==='place'){P.at=tp.slice();P.t=st.t+(W.flight||.8);hz.pend.push(P);return}}

// ---------- 機体ごとの手順（動かし方と撃ち方は型から） ----------
function opsVisibleTo(st,u,W){const out=[];for(const o of st.ops){if(!o.alive)continue;const d=len(sub(o.pos,u.pos));if(d>Math.min(u.U.sight.r,W?W.range:1e9))continue;if(W&&!inArc(u,W,o.pos))continue;
  if(u.U.sight.half<180){const f=u.U.sight.turret?u.aim:u.hdg;if(Math.abs(wrap(ang(sub(o.pos,u.pos))-f))>u.U.sight.half*D2R)continue}if(unitSees(st,u,o.pos))out.push(o)}return out}
function pickTarget(st,u,W){const hz=st.hz;
  if(u.side==='en'){// 味方の車両を先に、次に対戦車を撃った隊員、その次に近い隊員
    if(W.sel==='armor'){const fu=hz.units.filter(x=>x.alive&&x.side==='op'&&x.pos&&x.alt<3&&len(sub(x.pos,u.pos))<W.range&&inArc(u,W,x.pos)&&unitSees(st,u,x.pos));if(fu.length)return fu[0]}
    const vis=opsVisibleTo(st,u,W);if(!vis.length)return null;const at=vis.filter(o=>st.t-(o._atFired||-99)<8);if(at.length)return at[0];
    if(W.sel==='cluster'||W.sel==='armor')return vis.reduce((b,o)=>{const n=vis.filter(x=>len(sub(x.pos,o.pos))<5).length;return!b||n>b.n?{o,n}:b},null).o;
    return vis.reduce((b,o)=>!b||len(sub(o.pos,u.pos))<len(sub(b.pos,u.pos))?o:b,null)}
  // 味方の機体：見えている敵（歩兵、抜ける装甲の機体）
  let best=null,bd=1e9;for(const e of st.en){if(!e.alive)continue;const d=len(sub(e.pos,u.pos));if(d<Math.min(W.range,u.U.sight.r)&&d<bd&&inArc(u,W,e.pos)&&unitSees(st,u,e.pos)){best=e;bd=d}}
  for(const x of hz.units){if(!x.alive||x.side!=='en'||!x.pos||x.alt>=60)continue;const pen=(ref('area',W.area).harm||{}).pen||0;if(pen+1<x.U.armor)continue;const d=len(sub(x.pos,u.pos));if(d<W.range&&d<bd&&inArc(u,W,x.pos)&&unitSees(st,u,x.pos)){best=x;bd=d}}return best}
function drive(st,u,goal,vmax){const M=u.M,DT=H.DT;if(!goal){u.vel=mul(u.vel,Math.max(0,1-(M.acc||5)*DT/(len(u.vel)||1)));}
  else{const v=sub(goal,u.pos),L=len(v);const want=Math.min(vmax*spdMul(st,u.pos,M),L/Math.max(DT,.6));const th=ang(v),dh=wrap(th-u.hdg),tr=(M.turn||360)*D2R*DT;u.hdg+=clamp(dh,-tr,tr);
    const fwd=Math.abs(dh)<60*D2R?want:want*.3;const cur=len(u.vel),acc=(M.acc||50)*DT,nv=cur<fwd?Math.min(fwd,cur+acc):Math.max(fwd,cur-acc*1.5);u.vel=mul([Math.cos(u.hdg),Math.sin(u.hdg)],nv)}
  if(u._jumpT>st.t){u.vel=u._jv.slice()}
  const np=add(u.pos,mul(u.vel,DT));if(M.dom==='ground'&&!(u._jumpT>st.t)&&!H.los(st.ws,u.pos,add(np,mul(norm(u.vel),M.size*.6||0)))){u.vel=[0,0];u.stuck=(u.stuck||0)+DT;return}
  if(M.dom==='water'&&!st.hz.zones.some(z=>z.a.tag==='water'&&inZone(st,z,np))){u.vel=[0,0];return}
  // 地上の機体が鉄線をまたぐ：踏みつぶすか止まる
  if(M.dom==='ground'&&u.alt<3)for(const z of st.hz.zones){if(!z.seg)continue;const x=segX(u.pos,np,z.seg[0],z.seg[1]);if(!x)continue;const w=(M.terr||{}).wire;const s=x.u*len(sub(z.seg[1],z.seg[0]));if(z.gaps.some(g=>s>g[0]&&s<g[1]))continue;if(w==='crush'){z.gaps.push([s-M.size,s+M.size]);if(tick(st,'crush'+u.i,5))H.log(st,u.name+'が有刺鉄線を踏みつぶした','info')}else{u.vel=[0,0];return}}
  u.pos=np;u.pos[0]=clamp(u.pos[0],0,st.L.W);u.pos[1]=clamp(u.pos[1],0,st.L.H)}
function stepUnit(st,u){if(!u.alive)return;const A=u.act,M=u.M,DT=H.DT,hz=st.hz;
  if(M.fuel)u.fuel=Math.min(M.fuel.max,u.fuel+(M.fuel.regen||0)*DT);if(u.jumpCd>0)u.jumpCd-=DT;u.alt=u._jumpT>st.t?(M.jump.h||0):(M.alt||0);
  if(A.kind==='loop'){if(!u.path)return;const g=u.path[u.wp];if(A.wait>st.t)drive(st,u,null,0);else{drive(st,u,g,M.v);if(len(sub(g,u.pos))<1.2){u.wp=(u.wp+1)%u.path.length;A.wait=st.t+(A.pause||0)}}}
  else if(A.kind==='escort'){// 味方の歩兵と並んで進む：近くに歩兵がいなければ待ち、前に出すぎない
    if(!u.path)return;const g=u.path[Math.min(u.wp,u.path.length-1)],near=st.ops.filter(o=>o.alive&&len(sub(o.pos,u.pos))<A.near);const dir=norm(sub(g,u.pos));
    const lead=near.length?Math.min(...near.map(o=>dot(sub(u.pos,o.pos),dir))):99;const threat=hz.units.some(x=>x.alive&&x.side==='en'&&x.pos&&x.U.armor>=2&&len(sub(x.pos,u.pos))<60&&unitSees(st,x,u.pos));
    if(!near.length||lead>A.lead||u.wp>=u.path.length||threat&&near.length<2)drive(st,u,null,0);else{drive(st,u,g,Math.min(M.v,2.2));if(len(sub(g,u.pos))<1.2)u.wp++}}
  else if(A.kind==='hunt'){// 間合いを取り、横へずれ続ける。撃たれた・狙われたら跳ぶ
    if(!u.path)return;const vis=opsVisibleTo(st,u,null);const tgt=vis.length?vis.reduce((b,o)=>!b||len(sub(o.pos,u.pos))<len(sub(b.pos,u.pos))?o:b,null):null;
    if(tgt){u.last=tgt.pos.slice()}let goal;if(u.last){const v=sub(u.pos,u.last),d=len(v)||1,k=(A.stand-d);goal=add(add(u.pos,mul(v,k/d*.8)),mul(perp(norm(v)),A.strafe*8*(Math.floor(st.t/4+u.i)%2?1:-1)))}else{goal=u.path[u.wp];if(len(sub(goal,u.pos))<1.5)u.wp=(u.wp+1)%u.path.length}
    goal=[clamp(goal[0],1,st.L.W-1),clamp(goal[1],1,st.L.H-1)];
    const aimed=st.ops.some(o=>o.alive&&o._atAim===u&&o._atAimT>.8),hit=st.t-u.hitT<.5;
    if(M.jump&&(aimed||hit)&&u.jumpCd<=0&&u.fuel>=(M.jump.fuel||0)){const away=u.last?perp(norm(sub(u.pos,u.last))):[1,0],s=R()<.5?1:-1;u._jv=mul(away,s*M.jump.d/M.jump.t);u._jumpT=st.t+M.jump.t;u.jumpCd=M.jump.cd;u.fuel-=M.jump.fuel||0;cnt(st,'unitJump');if(tick(st,'jmp'+u.i,4))H.log(st,u.name+'が跳んで避けた','bad')}
    drive(st,u,goal,M.v)}
  else if(A.kind==='pass'){// ときどき上空を通る。通る線は、見えている隊員のかたまりの上
    if(!u.run&&st.t>=A.next){const tgt=clusterTarget(st,st.ops.filter(o=>o.alive&&outdoor(st,o.pos)));A.next=st.t+span(A.every||[40,60]);if(tgt){const d=norm([R()-.5,R()-.5]),Lp=A.len||70;u.run={from:sub(tgt,mul(d,Lp/2)),to:add(tgt,mul(d,Lp/2)),t0:st.t,t1:st.t+Lp/M.v,tgt,dir:d,fired:false};u.pos=u.run.from.slice();u.hdg=ang(d);
      const W=ref('weapon',U0(u)),a=ref('area',W.area);hz.pend.push({area:a,at:tgt.slice(),dir:d,t:st.t+Lp/2/M.v,warnT:st.t+Lp/2/M.v-(W.warn||3),side:u.side,from:u.run.from,deliv:'pass',src:u,label:u.name})}}
    if(u.run){const k=(st.t-u.run.t0)/(u.run.t1-u.run.t0);if(k>=1){u.run=null;u.pos=null}else u.pos=add(u.run.from,mul(sub(u.run.to,u.run.from),k))}return}
  else if(A.kind==='offmap'){if(st.t<A.next)return;const W=ref('weapon',U0(u));const obs=observed(st);
    let tgt=clusterTarget(st,obs),blind=false;if(!tgt){const out=st.ops.filter(o=>o.alive&&outdoor(st,o.pos));if(!out.length){A.next=st.t+5;return}tgt=out[R()*out.length|0].pos.slice();blind=true}// 見えていなければ、外にいる隊員のあたりへ当て推量で撃つ（ずれは大きい）
    if(!blind&&u.lastAim&&len(sub(u.lastAim,tgt))<15)u.err=Math.max(W.errMin||3,(u.err||W.err)*.55);else u.err=W.err*(blind?1.6:1);u.lastAim=tgt.slice();
    const n=(W.salvo||{n:1}).n,gap=(W.salvo||{gap:0}).gap;for(let i=0;i<n;i++){const T=st.t+W.flight+i*gap,e=u.err*(i?.6:1),at=add(tgt,mul([R()-.5,R()-.5],2*e));hz.pend.push({area:ref('area',W.area),at,t:T,warnT:T-(W.warn||1.5),side:'en',from:at,deliv:'lob',src:u,label:'迫撃砲'})}
    A.next=st.t+W.cd+R()*6;cnt(st,'salvo');if(tick(st,'mtLog',20))H.log(st,'迫撃砲の発射音（遠く）','bad');return}
  else if(A.kind==='call'){if(u.req&&st.t>=u.req.t){const tg=u.req.tgt,tp=tg.alive?tg.pos.slice():null;u.req=null;if(!tp)return;
      // 危険近接：落とす帯に味方がいれば中止してやり直す
      const W=ref('weapon',U0(u)),a=ref('area',W.area),d=norm([R()-.5,R()-.5]),close=st.ops.some(o=>o.alive&&areaDist(a,tp,d,o.pos)<(a.harm.r2||0)+A.danger);
      if(close){cnt(st,'casAbort');A.left++;/* 中止したら回数は戻す */A.retry=st.t+A.cd;H.log(st,'航空支援：味方が近すぎるので投下を中止、やり直す','bad');H.coach(st,'支援を呼んだら目標から離れろ。危険近接で落とせない');return}
      hz.pend.push({area:a,at:tp,dir:d,t:st.t+W.warn,warnT:st.t,side:'op',from:sub(tp,mul(d,30)),deliv:'pass',src:u,label:'航空支援'});u.run={from:sub(tp,mul(d,60)),to:add(tp,mul(d,60)),t0:st.t,t1:st.t+W.warn*2,dir:d};u.pos=u.run.from.slice();u.hdg=ang(d);H.log(st,'航空支援が進入','info')}
    if(u.run){const k=(st.t-u.run.t0)/(u.run.t1-u.run.t0);if(k>=1){u.run=null;u.pos=null}else u.pos=add(u.run.from,mul(sub(u.run.to,u.run.from),k))}return}
  // 撃つ（直接狙う武器）
  if(!u.pos)return;
  // 砲塔は狙う相手がいないとき、最後に見た相手の方へ向け、それも無ければ見張りながらゆっくり回す（向いていない方の相手を見つけられるように）
  if(u.U.sight&&u.U.sight.turret&&!(u.aimTgt&&Object.values(u.aimTgt).some(t=>t&&t.alive&&st.t-(u._tgtT||0)<.2))){const tr=(u.U.sight.rate||60)*D2R*DT;if(u.seenP&&st.t-u.seenP.t<6)u.aim+=clamp(wrap(ang(sub(u.seenP.p,u.pos))-u.aim),-tr,tr);else u.aim=wrap(u.aim+tr*.5)}
  for(const wk of u.U.weapons||[]){const W=ref('weapon',wk);if(W.deliv!=='direct'||u.ammo[wk]<=0)continue;u.cool[wk]-=DT;const t=pickTarget(st,u,W);if(!t){u.aimT[wk]=0;continue}u._tgtT=st.t;u.seenP={p:t.pos.slice(),t:st.t};
    if(u.U.sight.turret){const want=ang(sub(t.pos,u.pos)),tr=(u.U.sight.rate||60)*D2R*DT;u.aim+=clamp(wrap(want-u.aim),-tr,tr);if(Math.abs(wrap(want-u.aim))>8*D2R){u.aimT[wk]=0;continue}}
    u.aimTgt=u.aimTgt||{};if(u.aimTgt[wk]!==t){u.aimTgt[wk]=t;u.aimT[wk]=0}/* 狙いは武器ごとに持つ（機銃と主砲が別の相手を狙っても打ち消し合わない） */u.aimT[wk]+=DT;if(u.aimT[wk]<W.aim||u.cool[wk]>0)continue;u.cool[wk]=W.cd;u.aimT[wk]=W.aim*.5;fire(st,u,W,wk,t,u.pos)}}
const U0=u=>(u.U.weapons||[])[0];
function clusterTarget(st,list){if(!list.length)return null;let b=null;for(const o of list){const n=list.filter(x=>len(sub(x.pos,o.pos))<8).length;if(!b||n>b.n)b={p:o.pos,n}}return b.p.slice()}
// 敵に見られている隊員（屋根の下は砲撃の的にならない）
function observed(st){const hz=st.hz;if(st.t-hz.obsT<1)return hz.obs;hz.obsT=st.t;const out=[];
  for(const o of st.ops){if(!o.alive||!outdoor(st,o.pos))continue;let seen=false;for(const e of st.en){if(!e.alive)continue;const d=len(sub(e.pos,o.pos));if(d<45&&sees(st,e.pos,o.pos)){seen=true;break}}
    if(!seen)for(const u of hz.units)if(u.alive&&u.side==='en'&&u.pos&&len(sub(u.pos,o.pos))<(u.U.sight?u.U.sight.r:0)&&unitSees(st,u,o.pos)){seen=true;break}if(seen)out.push(o)}
  return hz.obs=out}

// ---------- 隊員の対応（効果の性質で決める） ----------
const RUN=3.0;
function startReflex(st,o,mode,to,until,look,why){const org=o.pos.slice();o.hz={mode,to,until,look,org,why,t0:st.t};cnt(st,why)}
function reflex(st,o){const h=o.hz;if(!h)return false;const DT=H.DT;
  if(h.mode==='prone'){if(st.t>h.until){o.hz=null;return false}o.proneT=st.t+.25;o._hold=Math.max(o._hold||0,st.t+.05);return false}
  if(st.t>h.until&&h.mode!=='ret'){// 脅威が去った：止まっている役なら元の位置へ戻る、動いている役は道の先が見えなければ元の位置を経由
    if(!o.path.length&&len(sub(o.pos,h.org))>.8){h.mode='ret';h.to=h.org;h.until=st.t+12}else{if(o.path.length&&!H.los(st.ws,o.pos,o.path[0])&&H.los(st.ws,o.pos,h.org)){o.path.unshift(h.org);if(o.looks)o.looks.unshift(null);o._pref=o.path}o.hz=null;return false}}
  if(h.mode==='ret'&&(st.t>h.until||len(sub(o.pos,h.to))<.3)){o.hz=null;return false}
  const v=sub(h.to,o.pos),L=len(v),s=RUN*(o.hp<2?.7:1)*spdMul(st,o.pos,null)*DT;
  if(L>.05){o.pos=L<=s?h.to.slice():add(o.pos,mul(v,s/L));o.speed=Math.min(L,s)/DT}else o.speed=0;
  const lk=h.look&&h.mode!=='ret'?ang(sub(h.look,o.pos)):L>.05?ang(v):o.face;o.face+=clamp(wrap(lk-o.face),-10*DT,10*DT);
  if(L<=.05&&h.mode!=='ret')o.proneT=st.t+.25;// 着いたら伏せて待つ
  return true}
// 安全な点を探す：from から離れ、歩けて、今の位置から壁越しでない点
function escape(st,o,from,dist,blockFrom,hideEn){let best=null,bs=-1e9;const known=hideEn?st.en.filter(e=>e.alive&&e.seenBy&&len(sub(e.pos,o.pos))<40):[];const base=ang(sub(o.pos,from));
  for(let k=0;k<16;k++){const a=base+(k%2?1:-1)*Math.ceil(k/2)*(Math.PI/8),r=dist*(k<8?1:.7),p=add(o.pos,[Math.cos(a)*r,Math.sin(a)*r]);if(!H.walkable(st,p)||!H.los(st.ws,o.pos,p))continue;
    let sc=len(sub(p,from))-len(sub(p,o.pos))*.3;if(blockFrom){if(!blockFrom(p))continue;sc+=10}if(cover(st,p)==='roof')sc+=6;else if(cover(st,p)==='trench')sc+=3;if(st.L.obst.some(r=>inRect(r,p,1.1)))sc+=2;for(const e of known)if(sees(st,e.pos,p))sc-=8;if(sc>bs){bs=sc;best=p}}return best}
const NORULE=()=>typeof global!=='undefined'&&global.NOHZR;// 比べる用：隊員の対応ルールを切る
function opRules(st){const hz=st.hz,DT=H.DT;if(NORULE()){for(const o of st.ops)o._atAim=null;return}
  // 1. 警報がある効果（曲射・掃射）：着弾の前に範囲から出る。間に合わなければ伏せる。屋根の下はそのまま
  for(const P of hz.pend){if(P.warnT==null||st.t<P.warnT||P.side==='op'&&P.deliv!=='pass')continue;const a=P.area,hm=a.harm;if(!hm)continue;
    for(const o of st.ops){if(!o.alive||o.hz&&o.hz.mode!=='ret'&&o.hz.P===P)continue;if(st.t<P.warnT+o.S.react*.8+o.hzP.r)continue;if(cover(st,o.pos)==='roof'&&hm.top)continue;
      const err=P.deliv==='lob'?6:0,d=areaDist(a,P.at,P.dir,o.pos);if(d>(hm.r2||0)+err+1.5)continue;if(o._hzSeen&&o._hzSeen.has(P))continue;(o._hzSeen=o._hzSeen||new Set()).add(P);
      const lethal=d<=(hm.r1||0)+err*.5+1+o.hzP.d*.5,need=(lethal?(hm.r1||0)+err*.5+2:(hm.r2||0)+err+2)+o.hzP.d-d,left=P.t-st.t;let to=null;
      // 致命の範囲にいるときだけ走って出る。外側は伏せる方が、走って体をさらすより被害が少ない（掃射の帯は横へ出る）
      if(!lethal&&a.shape!=='strip'){if(!o.path.length||cover(st,o.pos)==='trench'){startReflex(st,o,'prone',null,P.t+.4,null,'prone');o.hz.P=P}continue}// 動いている者は外側なら足を止めない
      // 帯（掃射・爆撃）：帯の中心からの横のずれ（符号つき）と帯の半分の幅から、致命の範囲の外まで横へ出る距離を出す
      if(a.shape==='strip'){const n=perp(norm(P.dir)),off=dot(sub(o.pos,P.at),n),s=Math.sign(off)||1,left0=P.t-st.t;/* まず負傷の範囲の外まで、間に合わなければ致命の範囲の外まで */for(const r of[(hm.r2||0)+1,(hm.r1||0)+1.5]){const goal=a.w/2+r+Math.max(-1,o.hzP.d),travel=Math.max(0,goal-Math.abs(off)),p=add(o.pos,mul(n,s*travel));if(travel>0&&travel/RUN<=left0&&H.walkable(st,p)&&H.los(st.ws,o.pos,p)){to=p;break}}}
      else to=escape(st,o,P.at,Math.max(2,need),null);
      if(to&&len(sub(to,o.pos))/RUN<=left){startReflex(st,o,'dodge',to,P.t+.6,P.at,'dodge');o.hz.P=P;if(tick(st,'dodgeSay',3))H.say(st,o,P.deliv==='lob'?['砲撃、散れ！','飛来音、離れろ！']:['上だ、横へ逃げろ！','掃射が来る！'])}
      else{startReflex(st,o,'prone',null,P.t+.4,null,'prone');o.hz.P=P;if(tick(st,'proneSay',3))H.say(st,o,['伏せろ！','伏せ！'])}}}
  // 2. 曲射が続く場所：外にいる者は離れて散り、砲撃がやむまで戻らない
  hz.danger=hz.danger.filter(z=>st.t<z.until);
  // 動いている者は止まらずに抜ける（速さは mv で上がる）
  // （止まって見張っている者を散らす対応は、隊の動きが遅れて砲撃を受ける回数が増え、かえって悪かったので切ってある。DISP で戻せる）
  if(typeof global!=='undefined'&&global.DISP)for(const z of hz.danger){for(const o of st.ops){if(!o.alive||o.hz||!outdoor(st,o.pos)||o.path.length)continue;const d=len(sub(o.pos,z.c));if(d>z.r)continue;
    const to=escape(st,o,z.c,Math.min(10,z.r-d+2+o.hzP.d),null,true);if(to){startReflex(st,o,'disperse',to,z.until,z.c,'disperse');if(tick(st,'dispSay',5))H.say(st,o,['間隔を開けろ、一か所に固まるな','散開！'])}}}
  // 3. 抜けない装甲に見られたら視線を切る（抜ける武器を持つ者は、横か後ろから狙う）
  for(const u of hz.units){if(!u.alive||u.side!=='en'||!u.pos||u.U.armor<2)continue;
    for(const o of st.ops){if(!o.alive)continue;const d=len(sub(o.pos,u.pos));
      const at=o.kit&&o.kit.at>0&&ref('area',CAT.weapon.at.area).harm.pen+1>=u.U.armor;
      // 抜ける武器を持つ者は、自分から見えていれば（相手に見られていなくても）狙う
      if(at&&d<CAT.weapon.at.range&&!(o.hz&&o.hz.mode!=='ret')&&sees(st,o.pos,u.pos)){atEngage(st,o,u,d);continue}
      if(d>(u.U.sight?u.U.sight.r:60))continue;if(!unitSees(st,u,o.pos))continue;
      // 近い（40m以内）か、自分やすぐそばが狙われ撃たれているときだけ隠れる。遠くで見えているだけなら足を止めない
      const aimed=Object.values(u.aimTgt||{}).includes(o)||u._shotAt&&st.t-u._shotAt.t<3&&len(sub(u._shotAt.p,o.pos))<8;if(d>40&&!aimed)continue;
      if(o.hz&&o.hz.mode!=='ret'||st.t<(o._hideCd||0))continue;if(cover(st,o.pos)==='roof'&&!H.los(st.ws,u.pos,o.pos))continue;
      const to=escape(st,o,u.pos,6,p=>!unitSees(st,u,p));
      // 隠れたまま動けなくならないよう、隠れたあとは8秒は次へ進む（次の遮蔽まで走る）
      if(to){startReflex(st,o,'hide',to,st.t+10,u.pos,'hide');o._hideCd=st.t+18;if(tick(st,'hideSay'+u.i,6))H.say(st,o,[u.name+'だ、視線を切れ！','装甲、隠れろ！'])}
      else if(throwSmoke(st,o,u.pos)){o._hideCd=st.t+8}else{startReflex(st,o,'prone',null,st.t+2,null,'prone');o._hideCd=st.t+10}}}
  // 対戦車の狙いを外れたら解く
  for(const o of st.ops)if(o._atAim&&(!o._atAim.alive||!o.alive||st.t-(o._atSeen||0)>.3)){o._atAim=null;o._atAimT=0}
  // 4. 直接撃たれて外にいるとき：持っていれば煙幕で視線を切る
  for(const o of st.ops){if(!o.alive||!o.shotAt||st.t-o.shotAt.t>.8||!outdoor(st,o.pos))continue;const d=len(sub(o.shotAt.p,o.pos));if(d<9)continue;throwSmoke(st,o,o.shotAt.p)}
  // 4b. 観測されて曲射を受けている：観測している敵との間に煙幕を張って、砲撃の目を潰す
  if(hz.danger.length&&Math.floor(st.t/.5)!==Math.floor((st.t-DT)/.5))for(const o of observed(st)){if(!hz.danger.some(z=>len(sub(o.pos,z.c))<z.r+12))continue;
    let ob=null,bd=1e9;for(const e of st.en){if(!e.alive)continue;const d=len(sub(e.pos,o.pos));if(d<45&&d<bd&&d>8&&sees(st,e.pos,o.pos)){ob=e;bd=d}}if(ob&&throwSmoke(st,o,ob.pos))cnt(st,'smokeObs')}
  // 5. 柔らかい機体（小銃で抜ける）は撃つ
  if(Math.floor(st.t/.3)!==Math.floor((st.t-DT)/.3))for(const u of hz.units){if(!u.alive||u.side!=='en'||!u.pos||u.U.armor>1||u.alt>=60)continue;const high=u.alt>=10;
    for(const o of st.ops){if(!o.alive||o.tgt||o.hz&&o.hz.mode!=='ret')continue;const d=Math.hypot(len(sub(u.pos,o.pos)),u.alt);if(d>(high?60:40)||(high?!outdoor(st,o.pos):!sees(st,o.pos,u.pos)))continue;if(R()<o.S.hit*.12*(d>20?.6:1)*(high?.4:1)){unitDmg(st,u,1,o.pos,o.name+'の射撃')}if(!u.alive)break}}
  // 6. 呼べる支援を呼ぶ：重い装甲が見えたら、無線が通じる者が呼ぶ
  for(const c of hz.units){if(c.act.kind!=='call'||c.side!=='op'||c.req||c.run||c.act.left<=0||st.t<(c.act.retry||0))continue;
    for(const u of hz.units){if(!u.alive||u.side!=='en'||!u.pos||u.U.armor<2)continue;const caller=st.ops.find(o=>o.alive&&!zonesAt(st,o.pos,a=>a.comms).length&&len(sub(o.pos,u.pos))<(c.act.spot||400)&&sees(st,o.pos,u.pos));/* 見えていれば遠くからでも呼べる（双眼鏡で見つけて座標を送る） */
      if(!caller){if(st.ops.some(o=>o.alive&&len(sub(o.pos,u.pos))<(c.act.spot||400)&&sees(st,o.pos,u.pos))&&tick(st,'casJam',15)){cnt(st,'casJammed');H.log(st,'通信障害で航空支援を呼べない','bad')}continue}
      c.act.left--;c.req={tgt:u,t:st.t+c.act.delay};cnt(st,'casCall');H.say(st,caller,['航空支援を要請、'+u.name+'！','支援を呼んだ、離れておけ']);H.log(st,caller.name+'が'+u.name+'に航空支援を要請（'+c.act.delay+'秒後）','info');break}}}
function throwSmoke(st,o,threat){const hz=st.hz,g=o.team.i+':'+Math.floor(o.i/2);if(!o.kit)return false;const has=st.ops.find(m=>m.alive&&m.kit&&m.kit.smokeNade>0&&len(sub(m.pos,o.pos))<4);if(!has)return false;if(st.t<(hz.grp[g]||0))return false;
  const v=sub(threat,o.pos),d=len(v);if(blocks(st,o.pos,threat))return false;
  if(hz.units.some(u=>u.alive&&u.side==='op'&&u.pos&&u.U.weapons&&(len(sub(u.pos,threat))<45||len(sub(u.pos,o.pos))<40)))return false;/* 味方の車両が近くにいるときは煙を張らない（車両の射線をふさぎ、車体の陰に入る方がよい） */
  const f=clamp(.45+o.hzP.s,.2,.8),p=add(o.pos,mul(v,Math.min(8,d*f)/d));has.kit.smokeNade--;hz.grp[g]=st.t+10;
  fire(st,has,CAT.weapon.smokeNade,'smokeNade',p,has.pos);H.say(st,has,['煙幕を張る！','スモーク！']);if(tick(st,'smkLog',4))H.log(st,has.name+'が煙幕を張って視線を切る','info');return true}
function atEngage(st,o,u,d){const W=CAT.weapon.at;o._atSeen=st.t;if(o._atAim!==u){o._atAim=u;o._atAimT=0;H.say(st,o,['対戦車、狙う！','構える、後方よし！'])}o._hold=st.t+.05;o.face=ang(sub(u.pos,o.pos));o._atAimT+=H.DT;
  const side=Math.abs(wrap(ang(sub(o.pos,u.pos))-u.hdg))>70*D2R;if(!side&&d>35&&u.hp>1&&o._atAimT<W.aim+1.5)return;// 正面で遠いときは少し待って横を取る
  if(o._atAimT<W.aim||st.t<(o._atCd||0))return;o._atCd=st.t+W.cd;o._atAimT=0;o.kit.at--;o._atFired=st.t;cnt(st,'atShot');fire(st,o,Object.assign({},W,{acc:W.acc*(side?1.15:.8)}),'at',u,o.pos);H.log(st,o.name+'が'+u.name+'へ対戦車を撃った'+(side?'（横から）':''),'info');
  // 撃ったら位置がばれるので移る
  const to=escape(st,o,u.pos,6,p=>!unitSees(st,u,p));if(to)startReflex(st,o,'hide',to,st.t+6,u.pos,'hide')}

// ---------- 1コマ ----------
function step(st){const hz=st.hz;
  for(const z of hz.zones){if(z.a.drift&&z.c&&st.t>z.t0)z.c=add(z.c,mul(z.a.drift,H.DT))}
  hz.zones=hz.zones.filter(z=>z.t1==null||st.t<=z.t1+.1);
  for(const u of hz.units)stepUnit(st,u);
  for(let i=hz.pend.length-1;i>=0;i--){const P=hz.pend[i];if(st.t>=P.t){hz.pend.splice(i,1);impact(st,P)}}
  opRules(st);
  hz.fx=hz.fx.filter(f=>st.t-f.t<1.2)}

// ---------- 画面 ----------
function draw(st,cx,S){const hz=st.hz,X=p=>p[0]*S,Y=p=>p[1]*S;cx.save();
  for(const z of hz.zones){if(st.t<z.t0||z.t1!=null&&st.t>z.t1)continue;const a=z.a;
    if(z.rect){cx.fillStyle=a.col;cx.fillRect(X(z.rect),Y(z.rect),(z.rect[2]-z.rect[0])*S,(z.rect[3]-z.rect[1])*S)}
    else if(z.seg){const wl=len(sub(z.seg[1],z.seg[0])),d=norm(sub(z.seg[1],z.seg[0]));let cuts=[[0,wl]];for(const g of z.gaps){const nc=[];for(const[s0,s1]of cuts){if(g[1]<=s0||g[0]>=s1){nc.push([s0,s1]);continue}if(g[0]>s0)nc.push([s0,g[0]]);if(g[1]<s1)nc.push([g[1],s1])}cuts=nc}
      cx.strokeStyle=a.col;cx.lineWidth=Math.max(2,S*.12);cx.setLineDash([S*.25,S*.15]);for(const[s0,s1]of cuts){const p=add(z.seg[0],mul(d,s0)),q=add(z.seg[0],mul(d,s1));cx.beginPath();cx.moveTo(X(p),Y(p));cx.lineTo(X(q),Y(q));cx.stroke()}cx.setLineDash([])}
    else if(z.c){const r=zoneR(st,z);if(a.comms){cx.strokeStyle=a.col;cx.lineWidth=1.5;cx.setLineDash([5,5]);cx.beginPath();cx.arc(X(z.c),Y(z.c),r*S,0,7);cx.stroke();cx.setLineDash([]);if(S>6){cx.fillStyle=a.col;cx.font='12px sans-serif';cx.fillText('通信障害',X(z.c)-24,Y(z.c))}}
      else{const k=z.t1?clamp((z.t1-st.t)/5,0,1):1;cx.fillStyle=a.col.replace(/[\d.]+\)$/,(.55*k)+')');cx.beginPath();cx.arc(X(z.c),Y(z.c),r*S,0,7);cx.fill()}}}
  // 着弾の予告（警報のあるもの）
  for(const P of hz.pend){if(P.warnT==null||st.t<P.warnT)continue;const a=P.area,r=(a.harm&&a.harm.r2)||3;cx.strokeStyle=P.side==='op'?'rgba(120,200,255,.8)':'rgba(255,80,60,.8)';cx.lineWidth=1.5;cx.setLineDash([4,4]);
    if(a.shape==='strip'){const d=norm(P.dir),n=perp(d),hl=a.len/2,hw=a.w/2,c=P.at,pts=[add(add(c,mul(d,hl)),mul(n,hw)),add(add(c,mul(d,hl)),mul(n,-hw)),add(add(c,mul(d,-hl)),mul(n,-hw)),add(add(c,mul(d,-hl)),mul(n,hw))];cx.beginPath();pts.forEach((p,k)=>k?cx.lineTo(X(p),Y(p)):cx.moveTo(X(p),Y(p)));cx.closePath();cx.stroke()}
    else{cx.beginPath();cx.arc(X(P.at),Y(P.at),r*S,0,7);cx.stroke()}cx.setLineDash([])}
  for(const f of hz.fx){const k=1-(st.t-f.t)/1.2;cx.fillStyle=`rgba(255,170,70,${.6*k})`;if(f.a.shape==='strip'&&f.dir){const d=norm(f.dir),n=perp(f.dir&&d),c=f.p,hl=f.a.len/2,hw=f.a.w/2;cx.beginPath();[[1,1],[1,-1],[-1,-1],[-1,1]].forEach(([s,t],i)=>{const p=add(add(c,mul(d,s*hl)),mul(n,t*hw));i?cx.lineTo(X(p),Y(p)):cx.moveTo(X(p),Y(p))});cx.fill()}else{cx.beginPath();cx.arc(X(f.p),Y(f.p),Math.max(3,f.r*S*(1.2-k*.6)),0,7);cx.fill()}}
  // 機体
  for(const u of hz.units){if(!u.pos)continue;const sz=Math.max(u.M.size||1,.9)*S,col=!u.alive?'#555':u.side==='en'?'#d0473b':'#4f9bd9';cx.save();cx.translate(X(u.pos),Y(u.pos));cx.rotate(u.hdg);cx.globalAlpha=u.alt>=10?.6:1;
    if(u.M.dom==='air'){cx.fillStyle=col;cx.beginPath();cx.moveTo(sz*1.2,0);cx.lineTo(-sz,sz*.8);cx.lineTo(-sz*.5,0);cx.lineTo(-sz,-sz*.8);cx.closePath();cx.fill()}
    else{cx.fillStyle=col;cx.fillRect(-sz,-sz*.7,sz*2,sz*1.4);if(u.U.sight&&u.U.sight.turret){cx.rotate(u.aim-u.hdg);cx.fillStyle='#222';cx.fillRect(0,-sz*.12,sz*1.5,sz*.24)}}
    cx.restore();if(u._jumpT>st.t){cx.strokeStyle='rgba(255,255,255,.6)';cx.beginPath();cx.arc(X(u.pos),Y(u.pos),sz*1.6,0,7);cx.stroke()}
    if(S>6){cx.fillStyle=col;cx.font='12px sans-serif';cx.textAlign='center';cx.fillText(u.name+(u.alive?'':'（撃破）'),X(u.pos),Y(u.pos)-sz-4)}}
  for(const o of st.ops){if(!o.alive)continue;if(o._cut>0){cx.strokeStyle='#ffd166';cx.lineWidth=2;cx.beginPath();cx.arc(X(o.pos),Y(o.pos),S*.45,-Math.PI/2,-Math.PI/2+2*Math.PI*Math.min(1,o._cut/6));cx.stroke()}
    if(o._atAim){cx.strokeStyle='rgba(255,210,80,.7)';cx.setLineDash([3,3]);cx.beginPath();cx.moveTo(X(o.pos),Y(o.pos));cx.lineTo(X(o._atAim.pos),Y(o._atAim.pos));cx.stroke();cx.setLineDash([])}}
  cx.restore()}

// 結果のまとめ（調整と記録で使う）
function summary(st){return{card:st.hz.card||null,kinds:st.hz.kinds.slice(),c:Object.assign({},st.hz.c),units:st.hz.units.filter(u=>u.pos||u.act.kind==='offmap').map(u=>({name:u.name,side:u.side,alive:u.alive}))}}
return{CAT,init,step,mv,spdEn,blocks,reflex,draw,summary,kits:()=>Object.keys(CAT.kit)}
})();
if(typeof module!=='undefined')module.exports=HZM;
