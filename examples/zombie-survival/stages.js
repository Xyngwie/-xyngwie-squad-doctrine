// 物語の3つの面：大型スーパー・病院・軍施設。地図（World v1）と、段階（phases）ごとの決まり。
// 分隊へは「持ち場を守る」任務（posts）を渡し直すことで、ついて行く・分かれる・塀の上から援護する、を表す（分隊モジュールは変えない）。
// 段階：goal（画面に出す目的）、at（行き先の印）、cold（途中からやり直すときの置き場所）、enter（始まり）、tick（毎コマ。true で次へ）
(function(root,factory){if(typeof module!=='undefined'&&module.exports)module.exports=factory();else root.STAGES=factory()})(typeof self!=='undefined'?self:this,function(){
'use strict';
const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),IN=(p,r)=>p[0]>=r[0]&&p[0]<=r[2]&&p[1]>=r[1]&&p[1]<=r[3];
const spread=(r,n,rnd)=>Array.from({length:n},()=>[r[0]+rnd()*(r[2]-r[0]),r[1]+rnd()*(r[3]-r[1])]);
// 分隊モジュールの地図には部屋が1つ以上要るので、使わない小部屋を隅に置く
const DUMMY={rooms:{ZZ:{name:'',rect:[39.2,29.2,39.8,29.8],hidden:true}},doors:{ZZ:{at:[39.5,29.2],into:'ZZ'}}};
// 床のしるし●●●○：仲間が先に3つの丸へ立ち、空いた丸に自分が立つと面が終わる
const dots=at=>[0,1,2,3].map(i=>[at[0]+i*1.15,at[1]]);

// ---------- 第2章 大型スーパー：踏み台とソロ ----------
const market={version:1,key:'st2',stage:true,name:'大型スーパー',size:[40,30],hostEnemies:true,timeLimit:1500,rooms:DUMMY.rooms,doors:DUMMY.doors,
  corridors:[[2,13,21,29],[13,11.8,17,13.2],[2,2,27,12],[12,.8,16,2.2],[23,11.8,26,13.2],[22,13,27.5,29],[30,2,39,24]],
  obstacles:[[5,16,18,17],[5,19,18,20],[5,22,18,23],[5,25,18,26],[4,4,8,5.6],[19,3,21.4,4.2],[33,8,36,11],[30,17,33.6,18],[35.4,13.6,39,14.6],[34.6,18.8,36,20.6]],
  up:[[27.5,2,29.5,14],[27.5,16,29.5,29],[29.4,25,39,29]],
  areas:[{rect:[2,13,21,29],floor:'tile',name:'店内'},{rect:[22,13,27.5,29],floor:'soil',name:'園芸売り場'}],
  labels:[{at:[11.5,14.6],text:'大型スーパー'},{at:[5,11.3],text:'搬入口'},{at:[24.8,28.4],text:'園芸売り場'},{at:[36,3],text:'資材置き場'}],
  fences:[{id:'shutter',seg:[[13,12.5],[17,12.5]],solid:true,on:false,kind:'shutter'},{id:'garden',seg:[[23,12.5],[26,12.5]],solid:true,kind:'shutter'}],
  marks:[{at:[18.5,27.8]},{at:[19,8.4]},{at:[28.5,18.5],v:true}],
  prints:[[19.6,24,Math.PI/2],[19.6,21,Math.PI/2],[19.6,18,Math.PI/2],[15,10,Math.PI/2],[20,7.4,Math.PI],[28.5,21.5,-Math.PI/2],[28.5,24,-Math.PI/2]],
  veils:{garden:{rect:[21.6,12.6,27.6,29.2],text:'3人の姿は見えない'}},
  player:[15,27.8],squad:{start:[[13.6,27.6],[16.4,27.6],[15,26.9]]},
  devices:[{kind:'gas',rect:[19,3,21.4,4.2]}],
  loot:[[3.4,18,'ammo'],[19.6,20.4,'med'],[11,21,'res'],[11,27.4,'ammo'],[4,24,'res'],[10,10.6,'ammo'],[3,3,'res'],[37.6,5,'res'],[31.4,20.5,'ammo'],[37.4,17,'ammo'],[37,22.4,'med']],
  phases:[
   {id:'store',goal:'店を抜けて、奥の搬入口へ',at:[15,9.4],
    enter(g,x){for(const p of [[4,17.8],[9,18],[14,21],[3.4,24],[19.6,17.6],[8,24],[12,14.6],[17,14.8],[6.4,14.4],[16.4,21],[19.8,23.6],[3.2,20.6],[12.4,18],[16,24]])x.zombie(p,'dormant',{hp:3})},
    tick(g,x){if(x.downed().length&&g.player.pos[1]<16){x.goal('倒れた仲間を起こそう',x.downed()[0].pos);return false}x.goal('店を抜けて、奥の搬入口へ',[15,9.4]);if(g.player.pos[1]>=10.8)return false;x.goal('3人がそろうのを待とう',[15,8]);return x.allIn([2,2,27,11.3])}},
   {id:'boost',goal:'行き止まりだ！　群れを押しとどめろ',at:[22,7],cold:{player:[15,9.5],squad:[[14,9],[16,9],[15,8.4]]},
    enter(g,x){x.fence('shutter',true);x.shake(.4);g.stg.v={n:0,t:1.2};const M=x.alive(),b=M.slice().sort((p,q)=>D(p.pos,[26.2,7])-D(q.pos,[26.2,7]))[0];g.booster=b?b.name:'1α';
      const o=M.filter(m=>m.name!==g.booster).map(m=>m.name);x.fix({[g.booster]:{p:[26.4,7],look:[20,6]},[o[0]]:{p:[24.4,5.2],look:[14,3]},[o[1]]:{p:[24.4,9],look:[14,4]}});
      x.bubble(g.booster,'下がれ、閉じこめられた！',2.4,'back');x.hint('シャッターが落ちた！　北の門から群れが来る',3.2)},
    tick(g,x,dt){const v=g.stg.v,m=x.mem(g.booster);v.t-=dt;if(v.t<=0&&v.n<7){v.n++;v.t=2.4;for(const p of spread([12.6,1.2,15.4,1.9],4,g.rnd))x.zombie(p,'hunt',{hp:3,speed:1.6})}
      if(v.n>=4&&m&&D(m.pos,[26.4,7])<1.6){x.goal('踏み台になってくれる。塀の上へ！',[26.2,7]);if(x.every('bst',3.2))x.bubble(g.booster,'乗って！',2.8,'boost',{p:[28.5,7]});
        if(D(g.player.pos,m.pos)<2.4)x.act('踏み台で上がる',[27,7],()=>{x.climb([28.3,7],g.booster);v.up=true})}
      return v.up}},
   {id:'solo',goal:'ひとりで先へ。塀の上を進もう',at:[28.5,13.3],cold:{player:[28.3,7],up:true,squad:[[24.6,16],[25.6,17],[24,17.6]],on:['shutter'],off:['garden']},
    enter(g,x,cold){x.fence('garden',false);x.safe(true);g.stg.v={t:0,down:false,n:0};const N=x.names();
      x.fix({[N[0]]:{p:[23.4,24],look:[24.6,14]},[N[1]]:{p:[25,26.4],look:[24.6,14]},[N[2]]:{p:[26.4,24],look:[24.6,14]}});
      if(!cold){x.bubble(g.booster,'こっちは大丈夫、行って！',2.6,'safe',{p:[28.5,13]});x.hint('3人は園芸売り場へ下がった。塀の上はゾンビが届かない',4)}
      for(const p of [[32,6],[37,9.6],[31.4,12.6],[37.6,12],[32.4,15.4],[37.8,19],[34.6,12.4],[31.2,9]])x.zombie(p,'dormant',{hp:3,deep:true})},
    tick(g,x,dt){const v=g.stg.v,P=g.player;v.t+=dt;if(v.t>3.5)x.veil('garden',true);
      if(v.t>5&&x.every('far',3.4))x.sound([24.6+g.rnd()*2,20+g.rnd()*6],g.rnd()<.7?'ダダダッ':'ドン！');
      if(!v.down){x.goal(P.pos[1]>10?'塀がくずれている。下へ':'ひとりで先へ。塀の上を進もう',[28.5,13.3]);if(P.up&&P.pos[1]>11.6)x.act('とび下りる',[30.6,14.4],()=>{x.drop([30.9,14.4]);v.down=true;x.hint('ひとりだ。寝ているゾンビは、撃つと起きる',4)});return false}
      // ひとりの間、ときどき2体ずつ奥から来る（自分だけで片づける）
      v.w=(v.w==null?2.5:v.w)-dt;if(v.w<0&&v.n<4){v.n++;v.w=6;x.wave([[37.6,2.8],[38,16.6],[31.2,22.8]],3,1.6)}
      x.goal('足場へ。3人は、この向こうにいる',[34.5,23.4]);if(D(P.pos,[34.5,23.4])<1.7)x.act('足場に上がる',[34.5,24.6],()=>{x.climb([34.5,25.8]);v.top=true});return v.top}},
   {id:'cover',goal:'上から撃って、3人を助けろ！',at:[28.6,23],cold:{player:[34.5,25.8],up:true,squad:[[23.4,24],[25,26.4],[26.4,24]],on:['shutter'],off:['garden']},
    enter(g,x){x.veil('garden',false);x.safe(true);x.clearZombies();g.stg.v={k:0,t:0};for(const p of spread([22.6,13.6,26.8,21],18,g.rnd))x.zombie(p,'hunt',{hp:5,speed:.6});
      const N=x.names();x.fix({[N[0]]:{p:[23.4,26],look:[24,16]},[N[1]]:{p:[25,27.4],look:[24.6,16]},[N[2]]:{p:[26.6,26],look:[26,16]}});for(const n of N)x.slow(n,.1);
      x.hint('いた！　3人が囲まれている。塀の上から撃て',3.5)},
    tick(g,x,dt){const v=g.stg.v,P=g.player,left=g.zombies.filter(z=>z.alive&&IN(z.pos,[21.5,11,28,29.5])).length;
      if(!v.ladder){if(left>2){if(P.pos[0]<30&&!v.on){v.on=true}x.goal('上から撃って、3人を助けろ！（あと'+(left-2)+'体）',[28.6,23]);return false}
        x.goal('はしごを下ろして、引き上げよう',[28.6,26.4]);if(P.up&&D(P.pos,[28.6,26.4])<2.2)x.act('はしごを下ろす',[27.5,26.4],()=>{v.ladder=true;v.t=.8;g.ladder=[27.5,26.4];x.hint('ひとりずつ、上へ',2.5)});return false}
      const N=x.names().filter(n=>n!==g.booster).concat(x.names().includes(g.booster)?[g.booster]:[]);v.t-=dt;
      if(v.k<N.length&&v.t<=0){const n=N[v.k],Q=dots([34.4,27]);v.k++;v.t=.95;x.lift(n,[28.7,26.4],{p:Q[v.k-1],look:[33,24]});if(v.k===N.length)x.bubble(n,'よし、全員いるな',2.2,'praise')}
      if(v.k>=N.length&&v.t<=0){x.end([34.4,27]);return x.onDot()}
      return false}}]};

// ---------- 第3章 病院：クレーンで2人ずつに ----------
const hospital={version:1,key:'st3',stage:true,name:'病院',size:[40,30],hostEnemies:true,timeLimit:1500,
  rooms:{RA:{name:'病室',rect:[2,12,10,18]},RB:{name:'病室',rect:[2,18,10,23]},RN:{name:'詰所',rect:[2,8,10,12]}},
  doors:{a:{at:[10,15.4],into:'RA',open:true,width:1.6},b:{at:[10,20.6],into:'RB',open:true,width:1.6},n:{at:[5,12],into:'RN',from:'RA',open:true,width:1.6},m:{at:[10,10],into:'RN',open:true,width:1.6}},
  corridors:[[14,24,26,29],[18,22.8,22,24.2],[14,9,26,23],[12.8,14,14.2,17],[10,8,13,23],[10,6.8,13,8.2],[2,2,38,7],[27,6.8,30,8.2],[27,8,30,23],[25.8,14,27.2,17]],
  obstacles:[[10,12.4,13,13.4],[3,13.4,4,15.6],[6.4,13,7.4,15],[3,16.4,5,17.4],[3,19.4,4,21.6],[6.4,20.6,7.4,22.6],[3.6,9.6,6.4,10.4],[15.2,25.4,16.4,27.6],[23.6,25.4,24.8,27.6],[15.2,19.6,17,21],[23.4,11,25,12.4],[7,2.4,8.6,3.2],[33,5.8,34.8,6.6]],
  areas:[{rect:[14,24,26,29],floor:'tile',name:'玄関'},{rect:[10,8,13,23],floor:'tile'},{rect:[27,8,30,23],floor:'tile'},{rect:[2,2,38,7],floor:'tile'},{rect:[14,9,26,23],floor:'soil'}],
  labels:[{at:[20,28.4],text:'病院　玄関'},{at:[17,22.4],text:'中庭（増築工事）'},{at:[4.4,6.4],text:'北の廊下'}],
  fences:[{id:'fw',seg:[[10,7.5],[13,7.5]],solid:true,kind:'shutter'},{id:'fe',seg:[[27,7.5],[30,7.5]],solid:true,kind:'shutter'},{id:'rubble',seg:[[18,23.4],[22,23.4]],solid:true,on:false,kind:'rubble'}],
  marks:[{at:[20.6,24.9]},{at:[3.2,8.7],set:true}],
  prints:[[20,21,Math.PI/2],[20,18.4,Math.PI/2],[17,16,0],[11.5,15.4,0],[8.4,14,Math.PI/2],[6.6,11.2,Math.PI/2],[9,9.2,Math.PI]],
  crane:{rect:[19,9,21,24.4]},
  veils:{east:{rect:[21.2,8.2,30.2,23.6],text:'2人の姿は見えない'}},
  player:[20,28],squad:{start:[[18.4,27.8],[21.6,27.8],[20,26.9]]},
  devices:[],
  loot:[[14.8,24.8,'ammo'],[25.2,28.2,'res'],[15,10,'ammo'],[3,22.4,'med'],[8.8,22,'ammo'],[2.8,17.6,'res'],[8.8,17.2,'ammo'],[8.8,8.8,'med'],[11.4,9,'ammo'],[2.8,4.4,'ammo'],[37,3,'res']],
  phases:[
   {id:'yard',goal:'中庭を抜けて、左の扉へ',at:[13.6,15.5],
    enter(g,x){g.stg.v={};for(const p of [[16,24.8],[24,25],[18,18],[23,20],[22,12],[16.6,12],[24.6,16],[19.6,14.6],[21.4,10.4],[15.4,17.4],[21,25.2]])x.zombie(p,'dormant',{hp:3})},
    tick(g,x,dt){const v=g.stg.v,P=g.player;if(!g.crane&&P.pos[1]<19.4&&P.pos[1]>9&&x.allIn([14,9,26,22.6])){g.crane={t:0};x.hint('上を見て！　クレーンが倒れてくる！',2.2);const M=x.alive();if(M[0])x.bubble(M[0].name,'下がれ！',1.8,'back')}
      if(!g.crane)return false;g.crane.t+=dt;if(g.crane.t<1.7)return false;
      // 倒れた：自分と、いちばん近い1人が左。残る2人は右
      const M=x.alive().slice().sort((a,b)=>D(a.pos,P.pos)-D(b.pos,P.pos));g.buddy=M[0]?M[0].name:'1α';v.fallen=true;return true}},
   {id:'pair',goal:'2人で左の扉から、詰所へ',at:[13.6,15.5],cold:{player:[17,16],crane:true,on:['rubble']},
    enter(g,x,cold){const P=g.player;if(!g.buddy||!x.names().includes(g.buddy))g.buddy=x.names()[0];x.dropCrane();x.fence('rubble',true);if(P.pos[0]>18.5||P.pos[1]>23)P.pos=[18.2,Math.max(10,Math.min(21.6,P.pos[1]))];
      const O=x.names().filter(n=>n!==g.buddy),S={};S[g.buddy]=[Math.min(17.4,P.pos[0]-.8),Math.max(10.4,Math.min(18.6,P.pos[1]+.9))];S[O[0]]=[22.6,14.4];S[O[1]]=[23.4,16.6];
      for(const z of g.zombies)if(z.alive&&IN(z.pos,[18.4,8.8,21.6,24.6]))z.alive=false;
      x.safe(O);x.fix({[O[0]]:{p:[22.4,14],look:[24.4,20]},[O[1]]:{p:[22.6,16.4],look:[25,18]}},S);g.stg.v={t:0,O,b:0};
      if(!cold)x.hint('クレーンで分かれてしまった。こっちは2人だけだ',3.6);
      for(const p of [[11.4,20.6],[11.6,10],[8,14.4],[4.6,14.4],[8.6,16.6],[8,19.4],[5,19.4],[8.2,11.2],[5.6,16.2],[8.8,13],[12.2,16.8],[4.4,8.8]])x.zombie(p,'dormant',{hp:3})},
    tick(g,x,dt){const v=g.stg.v,P=g.player;v.t+=dt;
      if(!v.w&&v.t>1.2){v.w=1;x.bubble(v.O[0],'こっちは大丈夫、行って！',3,'safe',{p:[28.5,9]})}
      if(v.w===1&&v.t>4){v.w=2;x.fix({[v.O[0]]:{p:[28.4,10.4],look:[28.4,20]},[v.O[1]]:{p:[28.6,12.4],look:[28.6,21]}})}
      if(v.w===2&&v.t>9)x.veil('east',true);
      // 2人だけの間は、廊下と中庭から来る（前は自分、後ろは相棒）
      if(!v.am&&P.pos[0]<13){v.am=true;x.wave([[11.5,21.6],[11.5,8.8]],5,1.5)}
      if(!v.am2&&IN(P.pos,[2,12,9.4,18])){v.am2=true;x.wave([[11.5,20],[16,20.6]],5,1.6)}
      const inN=IN(P.pos,[2,8,10,12]),b=x.mem(g.buddy);x.goal(inN?'呼び出しボタンで、2人に知らせよう':IN(P.pos,[2,12,10,18])?'奥の扉から詰所へ':P.pos[0]<13?'廊下はふさがっている。病室を通ろう':'2人で左の扉から、詰所へ',inN?[3.2,11.2]:IN(P.pos,[2,12,10,18])?[5,11.2]:P.pos[0]<13?[8.8,15.4]:[11.8,15.4]);
      if(inN&&!v.back){v.back=true;for(const p of spread([10.6,17,12.4,20],8,g.rnd))x.zombie(p,'hunt',{hp:3,speed:1.7});if(b)x.bubble(g.buddy,'後ろは任せろ！',2.4,'cover')}
      if(v.t>12&&x.every('far',6))x.sound([33,12+g.rnd()*6],g.rnd()<.6?'ダダッ':'ドン！');
      if(inN&&D(P.pos,[3.2,11.2])<1.8){if(b)x.act('呼び出しを押す',[2.6,11.4],()=>{v.rung=true});}
      if(x.downed().length)x.goal('倒れた相棒を起こそう',x.downed()[0].pos)
      return v.rung}},
   {id:'pincer',goal:'廊下をはさみ撃ち！　扉から北へ',at:[11.5,6],cold:{player:[8.6,10],crane:true,on:['rubble']},
    enter(g,x,cold){if(!g.buddy||!x.names().includes(g.buddy))g.buddy=x.names()[0];const O=x.names().filter(n=>n!==g.buddy);x.dropCrane();x.safe(O);g.stg.v={t:0,O};g.lamp={t:0,at:[[14,2.3],[20,2.3],[26,2.3],[28.5,8.6]]};
      const S={[O[0]]:[28.4,9.4],[O[1]]:[28.8,10.6]};if(cold)S[g.buddy]=[7.6,10.6];x.fix({[O[0]]:{p:[28.2,9.2],look:[28.4,7]},[O[1]]:{p:[29,10],look:[28.6,7]}},S);
      x.goal('……2回、光った。2人の返事だ！',null);for(const p of spread([14,2.6,26,6.4],22,g.rnd)){const z=x.zombie(p,'hunt',{hp:5,speed:1.05});z.hold=true}},
    tick(g,x,dt){const v=g.stg.v;v.t+=dt;if(v.t<3)return false;
      if(!v.open){v.open=true;x.veil('east',false);x.fence('fw',false);x.fence('fe',false);x.shake(.25);for(const z of g.zombies)z.hold=false;x.fix({[v.O[0]]:{p:[31.4,3.6],look:[20,4]},[v.O[1]]:{p:[31.4,5.6],look:[20,5]}});x.hint('防火扉が開いた。両側から、いっせいに！',3)}
      const left=g.zombies.filter(z=>z.alive&&z.state==='hunt').length;
      if(!v.won&&left>0){x.goal('廊下をはさみ撃ち！（あと'+left+'体）',[11.5,5.4]);if(v.t>60)for(const z of g.zombies)if(z.alive&&z.pos[1]>8.4&&z.state==='hunt'&&D(z.pos,g.player.pos)>14)z.alive=false;return false}
      if(!v.won){v.won=true;x.fix({});x.bubble(v.O[0],'よし、全員いるな',2.4,'praise')}
      x.end([18.3,4.6]);return x.onDot()}}]};

// ---------- 第4章 軍施設：今度は自分が踏み台 ----------
const base={version:1,key:'st4',stage:true,name:'軍施設',size:[40,30],hostEnemies:true,timeLimit:1500,rooms:DUMMY.rooms,doors:DUMMY.doors,
  corridors:[[2,14,38,29],[18,11.8,22,14.2],[2,7,38,12]],
  obstacles:[[6,18.4,10,20.4],[30,18.4,34,20.4],[13,20,18,20.9],[22,20,27,20.9],[4,24,7,25],[33,24.4,36,25.4]],
  up:[[2,12,18,14],[22,12,38,14]],wallTop:[2,12,38,14],
  areas:[{rect:[2,7,38,12],floor:'soil'}],
  labels:[{at:[20,28.4],text:'軍施設　門前'}],
  house:[2,1,38,6.2],
  fences:[{id:'gate',seg:[[18,13],[22,13]],solid:true,kind:'gate'}],
  marks:[{at:[20.6,16.6]}],
  prints:[[20,15.6,Math.PI/2],[20,18,Math.PI/2],[20,22.4,Math.PI/2],[20,25,Math.PI/2]],
  player:[20,28],squad:{start:[[18.4,27.8],[21.6,27.8],[20,26.9]]},
  devices:[{kind:'car',rect:[6,18.4,10,20.4]},{kind:'car',rect:[30,18.4,34,20.4]}],
  loot:[[12,26,'ammo'],[28,26,'ammo'],[4,16,'ammo'],[36,16,'med'],[20,23,'res'],[36,27,'res'],[4,27.6,'med']],
  phases:[
   {id:'plaza',goal:'明かりの見える門へ',at:[20,16],
    enter(g,x){g.stg.v={};for(const p of [[8,16],[14,17],[17,22.6],[24,23],[28,17],[33,16.4],[36,21],[4,21],[11,22.6],[29,23],[20,22.4],[15,25],[25,26],[34,27]])x.zombie(p,'dormant',{hp:3})},
    tick(g,x){return g.player.pos[1]<19&&Math.abs(g.player.pos[0]-20)<7&&x.near(3,8)}},
   {id:'lift',goal:'門が開かない。塀ぎわで踏み台になろう',at:[25,15.2],cold:{player:[20,17],squad:[[19,16.4],[21,16.4],[22,17.4]]},
    enter(g,x){g.stg.v={k:0,t:0};x.hint('門が閉まっている。今度は、自分が踏み台になる番だ',4);x.wave([[2.8,18],[2.8,26]],5,1.3);x.wave([[37.2,18],[37.2,26]],5,1.3)},
    tick(g,x,dt){const v=g.stg.v,N=x.names().filter(n=>!g.upM[n]),Q=[[24,13],[28,13],[16,13]];v.t-=dt;
      if(x.downed().length){x.goal('倒れた仲間を、先に起こそう',x.downed()[0].pos);return false}
      if(!N.length)return v.t<=0;x.goal('塀ぎわで踏み台になろう（あと'+N.length+'人）',[25,15]);
      if(v.t<=0&&D(g.player.pos,[25,15])<2)x.act('踏み台になる',[25,14.4],()=>{const n=N.includes(g.booster)&&N.length>1?N.find(q=>q!==g.booster):N[0];v.t=1.1;g.duck=.8;x.lift(n,[25,13.2],{p:Q[v.k%3],look:[Q[v.k%3][0],22]});v.k++;
        x.wave([[2.8,17+g.rnd()*8]],3,1.5);x.wave([[37.2,17+g.rnd()*8]],3,1.5)});
      return false}},
   {id:'hold',goal:'門が開くまで、持ちこたえろ',at:null,cold:{player:[20,16],lifted:[[24,13],[28,13],[16,13]]},
    enter(g,x){g.stg.v={t:45,w:0,a:6,nx:.5};x.safe(true);x.hint('3人が塀の上から守ってくれる。門の前で耐えよう',4);const N=x.names();x.bubble(N[0],'上から援護する、任せろ！',2.6,'cover')},
    tick(g,x,dt){const v=g.stg.v;if(v.t>0){v.t-=dt;g.count=Math.max(0,v.t);x.goal('門が開くまで、持ちこたえろ',null);v.nx-=dt;v.a-=dt;
        if(v.nx<=0&&v.t>5){v.nx=5.6;const S=[[2.8,16+g.rnd()*10],[37.2,16+g.rnd()*10],[8+g.rnd()*24,28.2]];x.wave([S[v.w%3]],6,1.6);if(v.w>1)x.wave([S[(v.w+1)%3]],5,1.9);v.w++}
        if(v.a<=0){v.a=7;const p=[18.6+g.rnd()*2.8,15.4];x.loot(p,'ammo');x.bubble(x.names()[v.w%x.names().length],'弾がある',2.2,'ammo',{p})}
        if(v.t<13&&!v.lever){v.lever=true;const N=x.names();const o=N.filter(n=>n!==g.booster);x.fix({[o[0]]:{p:[23,10],look:[20,12]}},null,true);x.sound([20,12],'ガタン')}
        if(v.t<=0){g.count=null;x.fence('gate',false);x.shake(.5);x.hint('門が、内側から開いた！',3);x.bubble(x.names()[0],'中へ、急いで！',2.6,'move',{p:[20,10]})}return false}
      const P=g.player;if(!v.in){x.goal('門の中へ！',[20,10]);if(P.pos[1]<11.2){v.in=true;x.fence('gate',true);x.shake(.3);x.safe(true);g.dawn=0;g.invul=true;const Q=dots([18.3,9.4]),N=x.names();x.unlift({[N[0]]:Q[0],[N[1]]:Q[1],[N[2]]:Q[2]});for(const z of g.zombies)if(z.pos[1]<12)z.alive=false}return false}
      g.dawn=Math.min(1,(g.dawn||0)+dt*.5);x.end([18.3,9.4]);return x.onDot()}}]};

return {story:[null,market,hospital,base],market,hospital,base,dots};
});
