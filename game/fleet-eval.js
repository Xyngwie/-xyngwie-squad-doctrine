// 編隊戦（fleet.js）の比べ方：同じ乱数の場面を、東西を入れ替えて2回ずつ回す（西と東の有利不利を消す）
// node game/fleet-eval.js air4 20                      … 既定の比べ方（縦一列 対 縦一列／1機ずつ先読み／ばらばらに追う）
// node game/fleet-eval.js air4 20 '{aggr:1.5}' '{}'     … 縦一列どうしで値だけ変えて比べる
// node game/fleet-eval.js air32 6 'col:8' 'col:1'       … 編隊の数を変えて比べる（モード:編隊の数）
'use strict';
const path=require('path'),F=require(path.join(__dirname,'fleet.js'));
const key=process.argv[2]||'air4',N=+(process.argv[3]||10),S0=+(process.env.SEED0||1000);
const parse=x=>{if(!x)return{mode:'col'};const m=/^(col|solo|chase)(?::(\d+))?(?:\s*(\{.*\}))?$/.exec(x);if(m)return{mode:m[1],groups:+(m[2]||1),k:m[3]?Function('return '+m[3])():{}};return{mode:'col',k:Function('return '+x)()}};
const name=o=>o.mode==='col'?'縦一列'+(o.groups>1?'×'+o.groups:'')+(o.k&&Object.keys(o.k).length?JSON.stringify(o.k):''):o.mode==='solo'?'1機ずつ先読み':'ばらばらに追う';
function duel(X,Y,n){let w=0,l=0,d=0,sx=0,sy=0,T=0,c={front:0,side:0,rear:0,hits:0,shots:0,held:0},lead=0,kills=0;
  for(let i=0;i<n;i++)for(const sw of[0,1]){const st=F.run(key,sw?{A:Y,B:X}:{A:X,B:Y},S0+i*7919);const mx=sw?'B':'A',my=sw?'A':'B';
    if(st.res.win===mx)w++;else if(st.res.win===my)l++;else d++;sx+=st.res[mx];sy+=st.res[my];T+=st.res.t;for(const k in c)c[k]+=st.c[k];for(const e of st.log)if(e.side===mx){kills++;if(e.lead)lead++}}
  const m=2*n;return{w,l,d,sx:sx/m,sy:sy/m,t:T/m,c,lead:kills?lead/kills:0}}
const pairs=process.argv[4]?[[parse(process.argv[4]),parse(process.argv[5]||'col')]]:[[{mode:'col'},{mode:'col'}],[{mode:'col'},{mode:'solo'}],[{mode:'col'},{mode:'chase'}],[{mode:'solo'},{mode:'chase'}]];
const n0=F.STAGES[key].n;
console.log(`| ${F.STAGES[key].name} | 勝ち | 負け | 引分 | 残り（自分／相手、${n0}機中） | 平均の長さ | 命中の向き（正面・横・後ろ） |\n|---|---|---|---|---|---|---|`);
for(const[X,Y]of pairs){const t0=Date.now(),r=duel(X,Y,N),h=r.c.front+r.c.side+r.c.rear||1;
  console.log(`| ${name(X)} 対 ${name(Y)} | ${r.w} | ${r.l} | ${r.d} | ${r.sx.toFixed(1)}／${r.sy.toFixed(1)} | ${r.t.toFixed(0)}秒 | ${(r.c.front/h*100).toFixed(0)}%・${(r.c.side/h*100).toFixed(0)}%・${(r.c.rear/h*100).toFixed(0)}% |`+(process.env.V?` (${((Date.now()-t0)/1000).toFixed(0)}秒)`:''))}
