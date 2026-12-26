#!/usr/bin/env node
/* おかしい動きの点検（マージ前に毎回回す）
   全ステージ × 熟練度を、決まった場面（シード）で回し、明らかにおかしい動きを拾う。
     node audit.js                 … 全ステージ、新人・中堅・エース、各3場面
     node audit.js --stages sq4,sq8 --runs 5 --skills vet
     node audit.js --json out.json … 結果をファイルにも残す
     node audit.js --base ../old   … 前の版（そのフォルダの engine.js）と同じ場面で比べ、増えた所を出す
   終わりのコード：増えた（--base あり）か、壁抜け・NaN・止まったままが見つかれば 1。
   拾うもの（どれもドクトリンの良し悪しではなく「明らかなバグ」）：
     壁抜け       … 1歩のあいだに壁の線を横切った（ゲームが隊員を一度に1m以上動かした時、たとえば回収のヘリへ乗せる時は数えない）
     地図の外     … 部屋・通路・開けた場所のどこにもいない（2秒以上）
     止まったまま … 行き先があるのに、止まりの知らせも待ちの指示もなく 8秒以上ほとんど動かない
     突入役が2人  … 同じチェーンで突入役が2人いる（1秒以上）
     役の取り違え … チェーンの持ち場の役と、その隊員の役が食い違う（3秒以上、引き継ぎ中は除く）
     役が空く     … 部屋に入る前（stack/open）なのに、突入役か先端役が倒れた隊員か空のまま（5秒以上）
     全員が固まる … 作戦中なのに、だれも 20秒動かない（防衛訓練は守って動かないのが正しいので見ない）
     時間切れ     … 作戦の制限時間まで終わらなかった
     NaN          … 位置が数でなくなった
*/
const path=require('path');
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i>0?process.argv[i+1]:d};
const DIR=__dirname,BASE=arg('base',null);
const SKILLS=(arg('skills','rookie,vet,ace')).split(','),RUNS=+arg('runs',3),SEED0=+arg('seed',1);
const KINDS={wall:'壁抜け',off:'地図の外',stuck:'止まったまま',dupEntry:'突入役が2人',mismatch:'役の取り違え',vacant:'役が空く',frozen:'全員が固まる',timeout:'時間切れ',nan:'NaN'};
const HARD=['wall','nan','stuck'];
function mulberry(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const cross=(p,q,a,b)=>cr(a,b,p)*cr(a,b,q)<0&&cr(p,q,a)*cr(p,q,b)<0;
const inR=(r,p,m)=>p[0]>=r[0]-m&&p[0]<=r[2]+m&&p[1]>=r[1]-m&&p[1]<=r[3]+m;
const d2=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const ROLE_JA={room_clear:'突入',doorway_watch:'先端',door_watch:'戸口',corridor_hold:'通路',retreat_guard:'退路',reserve:'予備',watch:'見張り',forward_threat_watch:'見張り',entry_member:'突入',wounded:'負傷',medic:'手当て'};

function runOne(C,LV,key,skill,seed){
  const L0=LV.find(l=>l.key===key);/* 毎回作り直す地図（make を持つステージ）は、そのまま渡して種から作らせる（JSONで写すと make が消えて固定のひな形になる。自動レビューの指摘） */const st=C.newGame(typeof L0.make==='function'?L0:JSON.parse(JSON.stringify(L0)),{diff:'normal',skill:[skill],growth:{},cxSquad:true},mulberry(seed));
  const L=st.L,ev=[],DT=1/60,tmax=(L.tmax||300)+240;
  const open=!!(L.field||L.open||L.defense||L.hz||L.outdoor);// 開けた場所のある地図は「地図の外」を見ない
  const walk=p=>(L.halls||[]).some(h=>inR(h,p,.35))||Object.values(L.rooms||{}).some(R=>inR(R.r,p,.4))||(L.yard||[]).some(h=>inR(h,p,.35));
  const prev=new Map(),stillSince=new Map(),offSince=new Map(),mmSince=new Map(),last={};let anyMoveT=0,dupSince=null,vacSince=new Map();
  const add=(kind,o,extra)=>{const k=kind+(o?o.name:'');if(last[k]!=null&&st.t-last[k]<4)return;last[k]=st.t;const X=o&&(st.cxs||[]).find(x=>x.units.includes(o));
    ev.push({kind,t:+st.t.toFixed(1),who:o?o.name:null,role:o?(ROLE_JA[o.cxRole]||o.cxRole||o.state):null,phase:X?X.phase:null,pos:o?o.pos.map(v=>+v.toFixed(1)):null,note:extra||null})};
  let n=0;
  while(!st.res&&st.t<tmax&&n<tmax*60+10){C.step(st);n++;if(C.ready&&C.ready(st))C.signal(st);const t=st.t;
    for(const o of st.ops){if(!o.alive){stillSince.delete(o);prev.delete(o);offSince.delete(o)}/* 倒れているあいだの時計を残すと、手当てで持ち直した直後に「止まったまま」と数えてしまう */if(!o.alive||o.escort)continue;
      if(!isFinite(o.pos[0])||!isFinite(o.pos[1])){add('nan',o);continue}
      const p=prev.get(o);
      if(p){if(d2(p,o.pos)>.002)anyMoveT=t;if(d2(p,o.pos)<1)for(const[a,b]of L.walls||[])if(cross(p,o.pos,a,b)){add('wall',o,'壁 '+a.map(v=>+v.toFixed(1)).join(',')+'→'+b.map(v=>+v.toFixed(1)).join(','));break}}
      prev.set(o,o.pos.slice());
      if(!open){if(!walk(o.pos)){if(!offSince.has(o))offSince.set(o,t);else if(t-offSince.get(o)>2)add('off',o)}else offSince.delete(o)}
      // 止まったまま：行き先がある／止まりの知らせなし／待ちの指示なし／伏せ・撃ち合いでない
      const waiting=(o.hp<=0)/* 戦闘不能で手当て待ち */||(o._hold>t)||!!o.hz||(o.proneT>t)||(o.cxPause>t)||(o.inop&&t<o.inop.until)||o.tgt||(o.downT&&t<o.downT)||t<(o.stun||0)||o.state==='hold'||o.state==='over';
      const s=stillSince.get(o);
      if(o.path&&o.path.length&&!waiting){if(!s||d2(s.p,o.pos)>.3)stillSince.set(o,{t,p:o.pos.slice()});else if(t-s.t>8)add('stuck',o,'行き先まで'+d2(o.pos,o.path[o.path.length-1]).toFixed(1)+'m'+(process.env.AUDITDBG?' hp'+o.hp+' st'+o.state+' sp'+o.cxSp+' since'+s.t.toFixed(1)+' blk'+(o.blk||0).toFixed(2)+' p0'+JSON.stringify(o.path[0].map(v=>+v.toFixed(2)))+' n'+o.path.length+' los'+C.los(st.L.wg,o.pos,o.path[0])+' rrT'+(o.rrT||0).toFixed(1)+' stepWall'+(st.flags.stepWall||0)+' cxCas'+o.cxCas+' yq'+!!o.yieldQ+' hz'+!!st.hz+' cut'+(o._cut||0).toFixed(1):''))}else stillSince.delete(o)}
    for(const X of st.cxs||[]){if(X.status&&X.status!=='ACTIVE')continue;const U=X.units.filter(u=>u.alive);
      const ent=U.filter(u=>u.cxRole==='room_clear'&&!(u.inop&&t<u.inop.until));/* 止まっている隊員は役の名を持ったまま代わりが入るので数えない */if(ent.length>1){if(dupSince==null)dupSince=t;else if(t-dupSince>1)add('dupEntry',ent[1],ent.map(u=>u.name).join('と'))}else dupSince=null;
      const N=X.chain&&X.chain.nodes||[];
      if(!['stack','open','clear'].includes(X.phase)||X.task5||st.cxPhase){for(const nd of N)mmSince.delete(nd)/* このチェーンの分だけ消す（自動レビューの指摘） */}/* 撤退・帰り道では役を付け替えるのが正しいので見ない */else for(const nd of N){const u=nd.unit;if(!u||!u.alive||u.cxCas||u.cxRole==='wounded'||u.takeFor||u.cxLost){mmSince.delete(nd);continue}
        if(u.cxRole!==nd.role){if(!mmSince.has(nd))mmSince.set(nd,t);else if(t-mmSince.get(nd)>3)add('mismatch',u,'持ち場は'+(ROLE_JA[nd.role]||nd.role))}else mmSince.delete(nd)}
      if(['stack','open'].includes(X.phase))for(const r of['room_clear','doorway_watch']){const nd=N.find(m=>m.role===r);const bad=nd&&nd.state!=='VACATED_DRIFTED'&&(!nd.unit||!nd.unit.alive);
        const k=X.name+r;if(bad){if(!vacSince.has(k))vacSince.set(k,t);else if(t-vacSince.get(k)>5)add('vacant',null,(ROLE_JA[r])+'の持ち場（'+(X.name||'')+'）')}else vacSince.delete(k)}}
    if(!L.defense&&!st.res&&st.ops.some(o=>o.alive)&&t-anyMoveT>20&&t>25){add('frozen',null);anyMoveT=t}}
  if(!st.res||st.res.kind==='timeout')add('timeout',null,'制限'+(L.tmax||'?')+'秒');
  return{ev,kind:st.res?st.res.kind:'unfinished',t:+st.t.toFixed(0)}}

function audit(dir,stages){const C=require(path.join(dir,'engine.js')),LV=require(path.join(dir,'levels.js'));const out={};
  for(const key of stages){if(!LV.find(l=>l.key===key))continue;for(const sk of SKILLS){const S=out[key+'/'+sk]={runs:[],count:{}};
    for(let i=0;i<RUNS;i++){const sd=SEED0+i;let r;try{r=runOne(C,LV,key,sk,sd)}catch(e){r={ev:[{kind:'nan',t:0,note:'エラー：'+String(e.message).slice(0,80)}],kind:'error',t:0}}
      r.seed=sd;S.runs.push(r);for(const e of r.ev)S.count[e.kind]=(S.count[e.kind]||0)+1}
    if(!process.env.QUIET)process.stderr.write(key+'/'+sk+' '+JSON.stringify(S.count)+'\n')}}
  return out}

const LVnow=require(path.join(DIR,'levels.js'));
const stages=(arg('stages',null)||LVnow.filter(l=>!l.drill).map(l=>l.key).join(',')).split(',');
const now=audit(DIR,stages),base=BASE?audit(path.resolve(BASE),stages):null;
const tot=R=>{const t={};for(const k in R)for(const kk in R[k].count)t[kk]=(t[kk]||0)+R[k].count[kk];return t};
const T=tot(now),TB=base?tot(base):null,common=base?Object.keys(now).filter(k=>base[k]):null,pick=(R,ks)=>{const o={};for(const k of ks)o[k]=R[k];return o},TC=base?tot(pick(now,common)):null;
console.log('おかしい動きの点検（'+SKILLS.join('・')+'、各'+RUNS+'場面）');
for(const k of Object.keys(KINDS))console.log('- '+KINDS[k]+'：'+(T[k]||0)+'件'+(TB?'（前の版 '+(TB[k]||0)+'件）':''));
console.log('\nステージごと（0件の所は省く）');
for(const s in now){const c=now[s].count,cs=Object.keys(c),b=base&&base[s]?base[s].count:null;/* 前の版にないステージ（足した・名前を変えた）は「前の版になし」と出す（自動レビューの指摘） */if(!cs.length&&!(b&&Object.keys(b).length))continue;
  console.log('- '+s+'：'+(cs.map(k=>KINDS[k]+c[k]).join('、')||'なし')+(base?(b?'（前の版：'+(Object.keys(b).map(k=>KINDS[k]+b[k]).join('、')||'なし')+'）':'（前の版にないステージ）'):''))}
console.log('\n例（種類ごとに最大3件）');
for(const k of Object.keys(KINDS)){let shown=0;for(const s in now)for(const r of now[s].runs)for(const e of r.ev){if(e.kind!==k||shown>=3)continue;shown++;
  console.log('- '+KINDS[k]+'：'+s+' 場面'+r.seed+' '+e.t+'秒 '+(e.who?e.who+'（'+(e.role||'')+(e.phase?'・'+e.phase:'')+'）':'')+(e.pos?' 位置'+e.pos.join(','):'')+(e.note?' '+e.note:''))}}
if(arg('json',null))require('fs').writeFileSync(arg('json'),JSON.stringify({skills:SKILLS,runs:RUNS,now,base},null,1));
let bad=false;if(base){for(const k of Object.keys(KINDS))if((TC[k]||0)>(TB[k]||0))bad=true;/* 前の版にないステージは、壁抜け・NaN・止まったままがあれば失敗 */for(const k of Object.keys(now))if(!base[k])for(const h of HARD)if(now[k].count[h])bad=true}else for(const k of HARD)if(T[k])bad=true;
process.exit(bad?1:0);
