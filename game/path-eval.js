#!/usr/bin/env node
/* 道の選び方の見比べ：同じ場面（シード）を前と後で回し、歩き方がどう変わったかを数える。成績ではなく「どこを歩いたか」を見るためのもの。
     node path-eval.js --base ../前の版/game --stages sq4,hall --runs 20 --skill vet
     node path-eval.js --flag OLDWALLW      … 前の版のフォルダがないとき、今の版のフラグを立てたものと比べる
   出すもの（どれも1回あたりか割合）：
     壁ぎわ   … 歩いた距離のうち、壁や遮蔽物から0.9m以内だった割合（狭い通路・部屋・開けた所に分ける）
     見られる広さ … 歩いているとき、まわり24方向の見通し（最大20m）の平均。短いほど、遠くから見つかりにくい
     歩いた距離・道の長さ … 1人あたりの歩いた距離と、近道に比べた長さ
     戸口の前 … まだ確かめていない部屋の入口の前（外側2m以内）を、そこに用がないのに歩いた秒数
     射線     … 撃とうとしている隊員の前（射線から0.4m以内）に味方がいた秒数
     歩行中の被弾 … 歩いているときに撃たれた数 */
'use strict';
const path=require('path'),cp=require('child_process'),os=require('os');
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i>0?process.argv[i+1]:d};
function mulberry(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const inR=(r,p,m)=>p[0]>=r[0]-m&&p[0]<=r[2]+m&&p[1]>=r[1]-m&&p[1]<=r[3]+m;
const segD=(p,a,b)=>{const ex=b[0]-a[0],ey=b[1]-a[1],l=ex*ex+ey*ey,t=l?Math.max(0,Math.min(1,((p[0]-a[0])*ex+(p[1]-a[1])*ey)/l)):0;return Math.hypot(p[0]-a[0]-ex*t,p[1]-a[1]-ey*t)};
const cross=(a,d,s,t)=>{const ex=t[0]-s[0],ey=t[1]-s[1],q=d[0]*ey-d[1]*ex;if(Math.abs(q)<1e-9)return null;const x=s[0]-a[0],y=s[1]-a[1],u=(x*ey-y*ex)/q,v=(x*d[1]-y*d[0])/q;return u>0&&v>=0&&v<=1?u:null};
function one(C,LV,key,skill,seed){const L0=LV.find(l=>l.key===key),st=C.newGame(L0,{diff:'normal',skill:[skill],growth:{},cxSquad:true},mulberry(seed)),L=st.L,W=L.walls;
  const R={d:0,sec:0,door:0,line:0,hit:0,hitAll:0,ray:0,rayN:0,zone:{narrow:[0,0],room:[0,0],open:[0,0]},n:st.ops.length,bad:0};const prev=new Map(),hp=new Map();
  const narrow=r=>Math.min(r[2]-r[0],r[3]-r[1])<=3.2,zone=p=>{for(const id in L.rooms){const r=L.rooms[id];if(!r.open&&inR(r.r,p,0))return narrow(r.r)?'narrow':'room'}for(const h of L.halls||[])if(inR(h,p,0))return narrow(h)?'narrow':'room';return'open'};
  const near=p=>{let b=9;for(const[a,c]of W){const d=segD(p,a,c);if(d<b)b=d}return b};
  const tmax=(L.tmax||300)+240;let k=0;const DT=1/60;
  while(!st.res&&st.t<tmax){C.step(st);k++;if(C.ready(st))C.signal(st);
    for(const o of st.ops){if(o.escort)continue;const h=hp.get(o);if(h!=null&&o.hp<h){R.hitAll+=h-o.hp;if(o.speed>.4)R.hit+=h-o.hp}hp.set(o,o.hp)}
    if(k%6)continue;
    for(const o of st.ops){if(!o.alive||o.escort){prev.delete(o);continue}const p=prev.get(o);prev.set(o,o.pos.slice());if(!p)continue;const d=Math.hypot(o.pos[0]-p[0],o.pos[1]-p[1]);if(d<.03||d>1)continue;
      R.d+=d;R.sec+=.1;const z=R.zone[zone(o.pos)],nd=near(o.pos);z[0]+=d;if(nd<=.9)z[1]+=d;
      if(k%30===0){let s=0;for(let i=0;i<24;i++){const a=i/24*2*Math.PI,v=[Math.cos(a),Math.sin(a)];let m=20;for(const[x,y]of W){const u=cross(o.pos,v,x,y);if(u!=null&&u<m)m=u}s+=m}R.ray+=s/24;R.rayN++}
      const e=o.path&&o.path.length?o.path[o.path.length-1]:o.pos;if(!st.cxPhase)for(const D of Object.values(L.doors)){if((st.cleared||{})[D.to]||L.rooms[D.to]&&L.rooms[D.to].open||Math.hypot(e[0]-D.c[0],e[1]-D.c[1])<2.2)continue;const v=[o.pos[0]-D.c[0],o.pos[1]-D.c[1]],a=-(v[0]*D.n[0]+v[1]*D.n[1]),b=Math.abs(-v[0]*D.n[1]+v[1]*D.n[0]);if(a>0&&a<2&&b<.45+a*.4){R.door+=.1;break}}}
    for(const o of st.ops){if(!o.alive||!o.tgt||!o.tgt.alive||o.escort)continue;const T=o.tgt.pos;if(st.ops.some(m=>m!==o&&m.alive&&segD(m.pos,o.pos,T)<.4&&Math.hypot(m.pos[0]-o.pos[0],m.pos[1]-o.pos[1])>.5))R.line+=.1}}
  const f=st.flags||{};R.kind=st.res?st.res.kind:'unfinished';R.t=st.t;R.down=st.ops.filter(o=>!o.alive).length;R.S=f.wwS||0;R.W=f.wwW||0;R.w=f.wwN||0;return R}
if(process.argv[2]==='--job'){const J=JSON.parse(process.argv[3]);if(J.flag)for(const f of J.flag.split(','))global[f]=true;if(J.wwp)global.WWP=J.wwp;const C=require(path.join(J.dir,'engine.js')),LV=require(path.join(J.dir,'levels.js'));const t0=Date.now(),out=[];for(const s of J.seeds)out.push(one(C,LV,J.key,J.skill,s));process.stdout.write(JSON.stringify({key:J.key,skill:J.skill,side:J.side,out,ms:Date.now()-t0}))}
else main();
async function main(){const stages=arg('stages','house,row3,tee,side,hall,chain4,sq4,sq8,sq16,sq32').split(','),runs=+arg('runs',20),seed0=+arg('seed',1),skills=arg('skill','vet').split(','),chunk=+arg('chunk',5),base=arg('base',null),flag=arg('flag',null),wwp=arg('wwp',null);
  const sides=[['前',base?path.resolve(base):__dirname,base?null:flag||'OLDWALLW',null],['後',__dirname,null,wwp?JSON.parse(wwp):null]],jobs=[];
  for(const[side,dir,fl,w]of sides)for(const key of stages)for(const skill of skills)for(let i=0;i<runs;i+=chunk)jobs.push({side,dir,flag:fl,wwp:w,key,skill,seeds:Array.from({length:Math.min(chunk,runs-i)},(_,j)=>seed0+i+j)});
  const res={};await Promise.all(Array.from({length:Math.max(1,+arg('jobs',os.cpus().length))},async()=>{while(jobs.length){const J=jobs.shift();await new Promise((ok,ng)=>cp.execFile(process.execPath,[__filename,'--job',JSON.stringify(J)],{maxBuffer:1e8},(e,so,se)=>{if(e){console.error(J.key,se||e.message);return ok()}const r=JSON.parse(so);(res[r.key]=res[r.key]||{前:[],後:[]})[r.side].push(...r.out);ok()}))}}));
  const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0),pc=(a,b)=>b?Math.round(a/b*100)+'%':'-',row=[];
  const line=(name,A)=>{const n=A.length||1,z=k=>pc(sum(A,r=>r.zone[k][1]),sum(A,r=>r.zone[k][0])),all=pc(sum(A,r=>r.zone.narrow[1]+r.zone.room[1]+r.zone.open[1]),sum(A,r=>r.d)),ops=sum(A,r=>r.n);const K={};for(const r of A)K[r.kind]=(K[r.kind]||0)+1;
    return[name,all,z('narrow'),z('room'),z('open'),(sum(A,r=>r.ray)/(sum(A,r=>r.rayN)||1)).toFixed(1),(sum(A,r=>r.d)/ops).toFixed(1),sum(A,r=>r.S)?(sum(A,r=>r.W)/sum(A,r=>r.S)*100-100).toFixed(0)+'%':'-',(sum(A,r=>r.door)/n).toFixed(1),(sum(A,r=>r.line)/n).toFixed(1),(sum(A,r=>r.hit)/n).toFixed(2),(sum(A,r=>r.hitAll)/n).toFixed(2),pc(sum(A,r=>r.down),ops),(sum(A,r=>r.t)/n).toFixed(0)+'秒',Object.entries(K).map(([k,v])=>k+v).join(' ')]};
  console.log(['','壁ぎわ','狭い通路','部屋','開けた所','見られる広さm','歩いた距離m','選び直した道の伸び','戸口の前(秒)','射線(秒)','歩行中被弾','被弾','倒れた','時間','結果'].join('\t'));
  for(const key of stages)if(res[key])for(const s of['前','後'])console.log(line(key+' '+s,res[key][s]).join('\t'));
  if(stages.length>1)for(const s of['前','後'])console.log(line('合計 '+s,Object.values(res).flatMap(r=>r[s])).join('\t'));
  if(arg('json',null))require('fs').writeFileSync(arg('json'),JSON.stringify(res))}
