// 妨害・車両などの要素ごとに、隊員の成果がどこまで落ちるかを測る（対応ルールありとなしで比べる）
// node game/hz-eval.js [ステージ] [回数]   例: node game/hz-eval.js hz32 12
'use strict';
const path=require('path'),fs=require('fs');const D=__dirname,C=require(path.join(D,'engine.js')),LEVELS=require(path.join(D,'levels.js')),HZ=require(path.join(D,'hazards.js'));
const key=process.argv[2]||'hz4',N=+(process.argv[3]||10),L=LEVELS.find(l=>l.key===key);
const exp=fs.existsSync(path.join(D,'exp.json'))?JSON.parse(fs.readFileSync(path.join(D,'exp.json'),'utf8')):{d:{},m:{},rounds:{}};
function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function run(kits,rule,seed){global.NOHZR=!rule;const card=kits&&kits.card;const st=C.newGame(L,{skill:['vet','vet'],growth:{},exp,learn:'eval',cxSquad:true,hzKits:card||kits==null?null:kits,hzCard:card||null,hzLayers:card?false:undefined},rng(seed+(+process.env.SEED0||0)));let n=0;while(!st.res&&n<60*900){C.step(st);n++;if(C.ready(st))C.signal(st)}global.NOHZR=false;
  return{dead:st.ops.filter(o=>!o.alive).length/st.ops.length,ok:st.res&&st.res.kind==='clear'?1:0,t:st.t,c:st.hz?st.hz.c:{}}}
const pool=(L.hz.mix?L.hz.mix.pool.map(k=>k.id||k):[]).concat(L.hz.fixed||[]);// 状況カードのステージでは、カードごと（重ねなし）・既定・重ね1枚ずつを並べる
const avg=(a,k)=>a.reduce((s,x)=>s+x[k],0)/a.length,pct=x=>(x*100).toFixed(0)+'%';
let rows=L.hz.cards?L.hz.cards.map(c=>[c.name+'（重ねなし）',{card:c.id}]).concat([['カード＋天候・地形の重ね（ステージの既定）',null]]).concat(L.hz.layers.pool.map(k=>['重ね：'+HZ.CAT.kit[k].name+'（歩兵どうしに）',[k]])):[['なし',[]]].concat(pool.map(k=>[HZ.CAT.kit[k].name,[k]])).concat([['くじで混ぜる（ステージの既定）',null]]);
if(process.argv[4])rows=rows.filter((r,i)=>process.argv[4].split(',').includes(String(i)));// 一部の行だけ（並べて回すとき）
let md=`| 要素 | 倒れる割合（対応ルールあり） | 対応ルールなし | 制圧できた割合 |\n|---|---|---|---|\n`;
for(const[name,kits]of rows){const A=[],B=[];for(let i=0;i<N;i++){A.push(run(kits,true,5000+i));B.push(run(kits,false,5000+i))}
  const line=`| ${name} | ${pct(avg(A,'dead'))} | ${pct(avg(B,'dead'))} | ${pct(avg(A,'ok'))} |`;console.log(line);md+=line+'\n'}
if(!process.argv[4])console.log('\n'+md);
