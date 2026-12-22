// 隊員の微調整を回数で積む（毎日の自動アクションから動く）
// 1. 今の経験（exp.json）から始めて、各ステージを何回も回し、ドアごとの選び方を結果から選び直す
// 2. 隊員ごとの調整値（我慢強さ・止まって撃つ・並ぶ位置のずれ）を少しだけ動かした候補を作る
// 3. 同じ乱数の場面を今の経験と候補で回して比べ、倒れる割合・取り残し・失敗・全体の損失のどれも悪くならなかったステージだけ候補を採用する
// 4. 結果を history.jsonl に1行ずつ足し、HISTORY.md を書き直す
'use strict';
const fs=require('fs'),path=require('path');
const DIR=__dirname,C=require(path.join(DIR,'engine.js')),LEVELS=require(path.join(DIR,'levels.js'));
const arg=k=>{const i=process.argv.indexOf('--'+k);return i>0?process.argv[i+1]:null};
const SCALE=+(arg('scale')||process.env.SCALE||1),ONLY=(arg('stages')||process.env.STAGES||'all'),RUN=process.env.GITHUB_RUN_ID||'local';
const PLAN=JSON.parse(fs.readFileSync(path.join(DIR,'tune.json'),'utf8'));
const expPath=path.join(DIR,'exp.json'),exp=fs.existsSync(expPath)?JSON.parse(fs.readFileSync(expPath,'utf8')):{d:{},m:{},rounds:{}};
// 2026-12-21 直列チェーンを既定にしたので、統計と学習はここから新しく始める（神宮さんのOK）。ペアの形で積んだ値は exp.pairArchive に残す
const DAY0=new Date(Date.now()+9*3600e3).toISOString().slice(0,10);
if(exp.mode!=='chain'){exp.pairArchive={d:exp.d||{},m:exp.m||{},obs:exp.obs||{},rounds:exp.rounds||{},updated:exp.updated||null};exp.d={};exp.m={};exp.obs={};exp.rounds={};exp.mode='chain';exp.since=DAY0}
exp.d=exp.d||{};exp.m=exp.m||{};exp.rounds=exp.rounds||{};exp.obs=exp.obs||{};
// exp.d はページと採用済みの選び方が使う値、exp.obs はこれまでの結果をすべて積んだ観察。観察は毎回積み、使う値は比べて悪くならないときだけ入れ替える
function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const clone=o=>JSON.parse(JSON.stringify(o));
function play(L,e,learn,seed){const st=C.newGame(L,{skill:PLAN.skill||['vet','vet'],growth:{},exp:e,learn,cxSquad:true},seed==null?null:rng(seed));let n=0;while(!st.res&&n<60*600){C.step(st);n++;if(C.ready(st))C.signal(st)}if(!st.res)st.res={kind:'timeout',d:0,w:0};return st}
function score(L,e,seeds){if(L.defense){let T=0,K=0,Wn=0,Sv=0;for(const s of seeds){const st=play(L,e,'eval',s);T+=st.res.t;K+=st.res.k;if(st.res.win){Wn++;Sv+=st.res.saved}}const N=seeds.length;return{t:T/N,k:K/N,win:Wn/N,saved:Sv/N,dead:1,hurt:0,clear:0,missed:0,fail:1,loss:-(T/N)/300-(K/N)/600-Wn/N*2-Sv/N/8}}
  let dead=0,hurt=0,ops=0,clear=0,missed=0,fail=0,t=0,tf=0,tfn=0,rr=0,rh=0;const kd={};for(const s of seeds){const st=play(L,e,'eval',s);let dd=0;for(const o of st.ops){ops++;if(!o.alive){dead++;dd++}else if(o.hp<2)hurt++}
    // 妨害などの入るステージ：状況カード（または混ざった要素）ごとに倒れる割合を積む（いちばん悪いものを「床」として見る）
    if(st.hz)for(const k of(st.hz.card?['card:'+st.hz.card]:st.hz.kinds)){const x=kd[k]=kd[k]||{d:0,n:0};x.d+=dd;x.n+=st.ops.length}/* 状況カードのステージはカードごと */const k=st.res.kind;if(k==='clear')clear++;else if(k==='missed')missed++;else fail++;t+=st.res.t||0;if(st.res.tipFresh!=null){tf+=st.res.tipFresh;tfn++}rr+=st.res.rootRes||0;rh+=st.res.rootHurt||0}
  const N=seeds.length,kinds={};let worst=null;for(const k in kd){kinds[k]=+(kd[k].d/kd[k].n).toFixed(3);if(worst==null||kinds[k]>worst)worst=kinds[k]}
  return{kinds,worst,dead:dead/ops,hurt:hurt/ops,clear:clear/N,missed:missed/N,fail:fail/N,t:t/N,tipFresh:tfn?+(tf/tfn).toFixed(3):null,rootRes:+(rr/N).toFixed(2),rootHurt:+(rh/N).toFixed(2),loss:dead/ops+.4*hurt/ops+.6*missed/N+1*fail/N}}
const pct=x=>(x*100).toFixed(1)+'%';
const rows=[];const day=new Date(Date.now()+9*3600e3).toISOString().slice(0,10);
for(const P of PLAN.stages){if(ONLY!=='all'&&!ONLY.split(',').includes(P.key))continue;const L=LEVELS.find(l=>l.key===P.key);if(!L){console.log('ステージが見つからない',P.key);continue}
  const chain=C.cxWant?C.cxWant(L,{cxSquad:true}):!L.defense;const t0=Date.now(),train=chain?0:Math.max(1,Math.round(P.train*SCALE)),evalN=Math.max(4,Math.round(P.eval*SCALE));
  // 候補：今の経験の写しから始める
  const cand=clone(exp);cand.m[L.key]=cand.m[L.key]||{};const base0={pat:0,stop:0,lat:0,res:0,nr:0,dly:0,spd:0,hzr:0,hzd:0,hzs:0};if(exp.obs[L.key])cand.d[L.key]=clone(exp.obs[L.key]);
  // 隊員ごとの調整値を少し動かす（1回に半分ほどの隊員だけ、小さく）
  const r0=rng((Date.now()&0xffffff)^0x5bd1e995);
  L.teams.forEach((T,ti)=>T.spawn.forEach((_,j)=>{if(r0()<.5)return;const k=ti+':'+j,m=cand.m[L.key][k]=Object.assign({},base0,cand.m[L.key][k]||{});
    // 妨害などの入るステージでは、警報への反応（hzr）・避ける距離の余裕（hzd）・煙幕を置く位置（hzs）も動かす
    const keys=L.defense?['stop','res','nr']:L.hz?['stop','dly','spd','hzr','hzd','hzs']:chain?['stop','dly','spd']:['pat','stop','lat'],which=keys[r0()*keys.length|0],step={pat:.05,stop:.05,lat:.06,res:10,nr:1,dly:.05,spd:.15,hzr:.05,hzd:.5,hzs:.05}[which],lim={pat:.3,stop:.3,lat:.25,res:40,nr:3,dly:.15,spd:.45,hzr:.3,hzd:4,hzs:.2}[which];m[which]=Math.max(-lim,Math.min(lim,+(m[which]+(r0()<.5?-step:step)).toFixed(3)))}));
  // 建物の形ごとの入り方（2人目の間・入る速さ・確認にかける時間）も少しずつ動かす。形の学びはステージをまたいで使う（2026-12-22 ランダム配置にしたので、ドアの名前ではなく形で覚える）
  exp.s=exp.s||{};cand.s=cand.s||{};const shapeKeys=[];
  if(chain&&!L.defense&&!L.hz&&C.shapeSig){const sigs={};for(const sd of[11,23,37,51]){const g=C.newGame(L,{skill:['vet','vet'],growth:{},cxSquad:true},rng(sd+(Date.now()%9973)));for(const id in g.L.doors){const k=C.shapeSig(g.L,g.L.doors[id]);if(k)sigs[k]=1}}
    const ks=Object.keys(sigs);for(let i=0;i<Math.min(4,ks.length);i++){const k=ks[r0()*ks.length|0],which=['dly','spd','sr'][r0()*3|0],step={dly:.05,spd:.15,sr:2}[which],lim={dly:.15,spd:.45,sr:6}[which],v=cand.s[k]=Object.assign({dly:0,spd:0,sr:0},cand.s[k]||{});v[which]=Math.max(-lim,Math.min(lim,+(v[which]+(r0()<.5?-step:step)).toFixed(3)));shapeKeys.push(k)}}
  // 退路役・通路役の立ち位置（来た道を戻る距離・曲がり角を探す範囲・通路役がドアから離れる距離）も動かす。ステージをまたいで使う
  exp.p=exp.p||{};cand.p=Object.assign({rgBack:5,rgMax:9,chOut:1.3},cand.p||{});let posKey=null;
  if(chain&&!L.defense&&!L.hz&&r0()<.6){posKey=['rgBack','rgMax','chOut'][r0()*3|0];const st0={rgBack:1,rgMax:1.5,chOut:.3}[posKey],lm={rgBack:[2,9],rgMax:[4,14],chOut:[.8,3]}[posKey];cand.p[posKey]=Math.max(lm[0],Math.min(lm[1],+(cand.p[posKey]+(r0()<.5?-st0:st0)).toFixed(2)))}
  // 回数を重ねて、ドアごとの選び方を候補の上で学ぶ
  for(let r=0;r<train;r++){const st=play(L,cand,true,null);C.learn(cand,st)}
  // 同じ場面で比べる
  const seeds=Array.from({length:evalN},(_,i)=>(Date.now()%100000)*131+i*7919);
  const cur=score(L,exp,seeds),nw=score(L,cand,seeds),eps=1e-9,adopt=L.defense?(nw.win>cur.win+eps||nw.win>=cur.win-eps&&nw.t>=cur.t-eps&&nw.k>=cur.k-eps):nw.loss<=cur.loss+eps&&nw.dead<=cur.dead+eps&&nw.missed<=cur.missed+eps&&nw.fail<=cur.fail+eps&&(nw.worst==null||cur.worst==null||nw.worst<=cur.worst+.02);// 妨害ありは、いちばん悪い要素の倒れる割合も2ポイント以上は悪くしない
  exp.obs[L.key]=cand.d[L.key];exp.rounds[L.key]=cand.rounds[L.key];
  if(adopt){exp.d[L.key]=cand.d[L.key];exp.m[L.key]=cand.m[L.key];for(const k of new Set(shapeKeys))exp.s[k]=cand.s[k];if(posKey)exp.p=Object.assign({},exp.p,{[posKey]:cand.p[posKey]})}
  const row={day,run:RUN,mode:'chain',stage:L.key,name:L.name||L.key,train,evalN,before:cur,after:nw,adopted:adopt,rounds:exp.rounds[L.key]||0,shapes:[...new Set(shapeKeys)],pos:posKey?{[posKey]:cand.p[posKey]}:null,sec:Math.round((Date.now()-t0)/1000)};rows.push(row);
  if(L.defense)console.log(L.key,'回した回数',train,'比べた場面',evalN,'耐えた秒数',cur.t.toFixed(0),'→',nw.t.toFixed(0),'倒した人数',cur.k.toFixed(0),'→',nw.k.toFixed(0),'帰還',pct(cur.win),'→',pct(nw.win),adopt?'採用':'不採用（今のまま）',row.sec+'秒');
  else console.log(L.key,L.hz&&nw.worst!=null?'いちばん悪いカード '+pct(cur.worst)+' → '+pct(nw.worst):'','回した回数',train,'比べた場面',evalN,'倒れる割合',pct(cur.dead),'→',pct(nw.dead),'取り残し',pct(cur.missed),'→',pct(nw.missed),adopt?'採用':'不採用（今のまま）',row.sec+'秒')}
// 編隊戦（fleet.js、航空機どうし・船舶どうし）：縦一列の隊の値（間隔・先読み・攻めの重みなど）を少し動かした候補を、今の値と東西入れ替えで戦わせる。
// 候補が勝ち越し、しかも「ばらばらに追う」相手への勝ち越し数を今より2以上は落とさないときだけ採用する
if(PLAN.fleet){const F=require(path.join(DIR,'fleet.js'));exp.fleet=exp.fleet||{};
  for(const P of PLAN.fleet){if(ONLY!=='all'&&!ONLY.split(',').includes(P.key))continue;const S=F.STAGES[P.key];if(!S){console.log('編隊戦のステージが見つからない',P.key);continue}
    const t0=Date.now(),cur=Object.assign({},exp.fleet[P.key]||{}),cand=Object.assign({},cur),M=require(path.join(DIR,'hazards.js')).CAT.move[require(path.join(DIR,'hazards.js')).CAT.unit[S.unit].move],base=Object.assign({},F.KNOB0[M.dom]||F.KNOB0.air,cur);
    const r0=rng((Date.now()&0xffffff)^0x2c1b3c6d),STEP={sp:.05,stag:.03,hz:.2,aggr:.1,react:.1,tail:.1,nudge:2,warn:3,free:.2},keys=Object.keys(STEP);
    for(let i=0;i<2;i++){const k=keys[r0()*keys.length|0],lim=F.KLIM[k];cand[k]=+Math.max(lim[0],Math.min(lim[1],(cand[k]!=null?cand[k]:base[k])+(r0()<.5?-STEP[k]:STEP[k]))).toFixed(3)}
    const n=Math.max(2,Math.round(P.eval*SCALE)),sd=(Date.now()%100000)*131;
    const h2h=F.duel(P.key,{mode:'col',k:cand},{mode:'col',k:cur},n,sd),cc=F.duel(P.key,{mode:'col',k:cand},{mode:'chase'},n,sd+7),bc=F.duel(P.key,{mode:'col',k:cur},{mode:'chase'},n,sd+7);
    const adopt=h2h.w>h2h.l&&(cc.w-cc.l)>=(bc.w-bc.l)-2;if(adopt)exp.fleet[P.key]=cand;
    const row={day,run:RUN,mode:'fleet',stage:P.key,name:S.name,evalN:n,before:{k:cur,chase:[bc.w,bc.l]},after:{k:cand,chase:[cc.w,cc.l]},h2h:[h2h.w,h2h.l,h2h.d],adopted:adopt,sec:Math.round((Date.now()-t0)/1000)};rows.push(row);
    console.log(P.key,'候補 対 今の値',h2h.w+'勝'+h2h.l+'敗','ばらばらに追う相手に',bc.w+'-'+bc.l,'→',cc.w+'-'+cc.l,adopt?'採用':'不採用（今のまま）',JSON.stringify(cand),row.sec+'秒')}}
exp.updated=day;fs.writeFileSync(expPath,JSON.stringify(exp));
fs.appendFileSync(path.join(DIR,'history.jsonl'),rows.map(r=>JSON.stringify(r)).join('\n')+(rows.length?'\n':''));
// HISTORY.md：ステージごとの最新と推移
const all=fs.readFileSync(path.join(DIR,'history.jsonl'),'utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l));
const by={};for(const r of all)if(r.mode==='chain')(by[r.stage]=by[r.stage]||[]).push(r);
let md='# 隊員の微調整の記録\n\n毎日の自動アクションが、各ステージを回してドアごとの選び方と隊員ごとの調整値を学び、同じ場面で今の値と比べて悪くならなかったときだけ採用します。数字は中堅の隊員での「倒れる割合」です。墜落機の防衛（負け前提）だけは「耐えた秒数・倒した人数・帰還できた割合」で、帰還の割合が上がったとき、または帰還の割合を落とさずに秒数も人数も下がらなかったときに採用します。\n\n';
md+='| ステージ | 学んだ回数 | 最新の倒れる割合 | 取り残し | 先端の元気さ | 根元の予備・負傷者 | 採用した日の数 / 回した日の数 |\n|---|---|---|---|---|---|---|\n';
for(const k of Object.keys(by)){const R=by[k],last=R[R.length-1],best=last.adopted?last.after:last.before;if(best.t!=null&&best.k!=null&&best.dead===1&&best.fail===1){md+=`| ${last.name} | ${last.rounds} | 耐えた ${best.t.toFixed(0)}秒・倒した ${best.k.toFixed(0)}人・帰還 ${pct(best.win||0)} | － | － | － | ${R.filter(r=>r.adopted).length} / ${R.length} |\n`;continue}md+=`| ${last.name} | ${last.rounds} | ${pct(best.dead)} | ${pct(best.missed)} | ${best.tipFresh!=null?pct(best.tipFresh):'－'} | ${best.rootRes!=null&&best.tipFresh!=null?best.rootRes+'人・'+best.rootHurt+'人':'－'} | ${R.filter(r=>r.adopted).length} / ${R.length} |\n`}
md+='\n## 日ごとの推移\n\n2026-12-21 から直列チェーンの隊員で回し、統計と学習をそこから新しく始めました。それより前の行はペアの形の記録で、参考に残しています（値は exp.json の pairArchive）。\n\n| 日付 | 形 | ステージ | 今の値 | 候補 | 採用 |\n|---|---|---|---|---|---|\n';
const fmt=x=>x.dead===1&&x.fail===1&&x.k!=null?x.t.toFixed(0)+'秒・'+x.k.toFixed(0)+'人・帰還'+pct(x.win||0):pct(x.dead);
for(const r of all.filter(r=>r.mode!=='fleet').slice(-120).reverse())md+=`| ${r.day} | ${r.mode==='chain'?'直列チェーン':'ペア'} | ${r.name} | ${fmt(r.before)} | ${fmt(r.after)} | ${r.adopted?'採用':'見送り'} |\n`;
const fl=all.filter(r=>r.mode==='fleet');if(fl.length){md+='\n## 編隊戦（航空機どうし・船舶どうし）\n\n縦一列の隊の値を少し動かした候補を今の値と戦わせ、勝ち越して、しかも「ばらばらに追う」相手への成績を落とさないときだけ採用します。\n\n| 日付 | ステージ | 候補 対 今の値 | ばらばらに追う相手に（今→候補、勝-負） | 採用 | 採用した値 |\n|---|---|---|---|---|---|\n';
  for(const r of fl.slice(-60).reverse())md+=`| ${r.day} | ${r.name} | ${r.h2h[0]}勝${r.h2h[1]}敗 | ${r.before.chase.join('-')} → ${r.after.chase.join('-')} | ${r.adopted?'採用':'見送り'} | ${r.adopted?Object.entries(r.after.k).map(([k,v])=>k+' '+v).join('、'):'－'} |\n`}
fs.writeFileSync(path.join(DIR,'HISTORY.md'),md);
