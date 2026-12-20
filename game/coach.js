// 毎晩の監督の講評：各ステージを1回ずつ回し、その回の出来事を Gemini に渡して、監督の指摘を作る
// 指示文は ../prompts/coach.md（書き換えれば次の晩から反映）。キーは環境変数 GEMINI_API_KEY（リポジトリの Secrets）から読み、どこにも書き出さない
// キーがないとき・呼べなかったときは何もせず、前の晩の講評をそのまま残す
'use strict';
const fs=require('fs'),path=require('path');
const DIR=__dirname,C=require(path.join(DIR,'engine.js')),LEVELS=require(path.join(DIR,'levels.js'));
const KEY=process.env.GEMINI_API_KEY||'',MOCK=process.env.COACH_MOCK==='1';
const MAX_CALLS=+(process.env.COACH_MAX||10);           // 1晩に呼ぶ回数の上限（無料枠を超えにくい程度）
const MODELS=(process.env.COACH_MODEL||'gemini-2.5-flash,gemini-2.0-flash').split(',');
const PROMPT_PATH=path.join(DIR,'..','prompts','coach.md'),OUT=path.join(DIR,'coach.json');
const ITEMS=['我慢','止まって撃つ','ドア警戒','反応','根元','回収','入れ替え','その他'];
const PLAN=JSON.parse(fs.readFileSync(path.join(DIR,'tune.json'),'utf8'));
const expPath=path.join(DIR,'exp.json'),exp=fs.existsSync(expPath)?JSON.parse(fs.readFileSync(expPath,'utf8')):{d:{},m:{}};
function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const clip=(s,n)=>String(s==null?'':s).replace(/[<>\u0000-\u001f]/g,'').slice(0,n);

function play(L,seed){const st=C.newGame(L,{skill:PLAN.skill||['vet','vet'],growth:{},exp:JSON.parse(JSON.stringify(exp)),learn:'eval'},rng(seed));let n=0;while(!st.res&&n<60*900){C.step(st);n++;if(C.ready(st))C.signal(st)}if(!st.res)st.res={kind:'timeout'};return st}
function summary(L,st){const r=st.res,sk=(PLAN.skill||['vet'])[0],skn={rookie:'新人',vet:'中堅',ace:'エース'}[sk]||sk;
  const head=[`ステージ：${L.name}${L.sub?'（'+L.sub+'）':''}`,`人数：${st.ops.filter(o=>!o.escort).length}人、熟練度：${skn}`];
  if(r.kind==='defense')head.push(`結果：${r.win?'帰還':'全滅'}、${Math.round(r.t)}秒耐えて${r.k}人を倒した、応援の要請${r.called!=null?r.called+'秒':'できず'}、帰還${r.saved||0}/${r.total||0}人`);
  else head.push(`結果：${{clear:'制圧',missed:'取り残し',fail:'失敗',timeout:'時間切れ'}[r.kind]||r.kind}、倒れた${st.ops.filter(o=>!o.alive).length}人、負傷${st.ops.filter(o=>o.alive&&o.hp<2).length}人、${Math.round(r.t||st.t)}秒`);
  const key=/倒れ|被弾|撃たれ|クリア|回収|処置|交代|代わ|組み直|入れ替|引き上げ|下が|根元|取り残|見落|通信機|応援|乗り込|打って出|弾|手榴|全滅|制圧|発見|監督/;
  let ev=st.logs.filter(l=>key.test(l.m)&&!(/「/.test(l.m)&&!/^監督/.test(l.m))).map(l=>l.t.toFixed(1)+'秒 '+l.m);
  if(ev.length>90)ev=ev.slice(0,30).concat(['…（途中は省略）…'],ev.slice(-59));
  const mem=st.ops.filter(o=>!o.escort).map(o=>o.name+':'+(!o.alive?'倒れた':o.hp<2?'負傷':'無傷')).join('、');
  return head.join('\n')+'\n\n出来事：\n'+ev.join('\n')+'\n\n隊員の最後の状態：'+mem}
function parse(txt,names){let j;try{j=JSON.parse(txt)}catch(e){const m=String(txt).match(/\{[\s\S]*\}/);if(!m)return null;try{j=JSON.parse(m[0])}catch(e2){return null}}
  if(!j||typeof j!=='object')return null;const pts=(Array.isArray(j['指摘'])?j['指摘']:[]).slice(0,3).map(p=>({who:names.has(clip(p['隊員'],8))?clip(p['隊員'],8):'',t:Number.isFinite(+p['時刻'])?+(+p['時刻']).toFixed(1):null,where:clip(p['場所'],24),item:ITEMS.includes(p['項目'])?p['項目']:'その他',issue:clip(p['指摘'],90),next:clip(p['次の一手'],90)})).filter(p=>p.issue);
  if(!pts.length)return null;return{sum:clip(j['総評'],60),points:pts,good:clip(j['良かった'],60)}}
async function ask(sys,user){
  if(MOCK)return JSON.stringify({'総評':'試しの講評','指摘':[{'隊員':'1α','時刻':10,'場所':'A','項目':'我慢','指摘':'相方を待たずに出た','次の一手':'合図を待ってから出る'}],'良かった':'隅の確認'});
  for(const model of MODELS){const url=`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const body={systemInstruction:{parts:[{text:sys}]},contents:[{role:'user',parts:[{text:user}]}],generationConfig:{temperature:.8,maxOutputTokens:1200,responseMimeType:'application/json'}};
    if(/2\.5/.test(model))body.generationConfig.thinkingConfig={thinkingBudget:0};
    for(let tr=0;tr<2;tr++){let res;try{res=await fetch(url,{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':KEY},body:JSON.stringify(body)})}catch(e){console.log('  呼び出しに失敗（通信）');await sleep(5000);continue}
      if(res.ok){const d=await res.json();const t=(((d.candidates||[])[0]||{}).content||{}).parts;return t?t.map(p=>p.text||'').join(''):null}
      console.log(`  ${model} が ${res.status} を返した`);if(res.status===429||res.status>=500){await sleep(15000);continue}break}}
  return null}
(async()=>{
  if(!KEY&&!MOCK){console.log('GEMINI_API_KEY がないので、監督の講評は作らない（前の晩の講評を残す）');return}
  const sys=fs.readFileSync(PROMPT_PATH,'utf8');const prev=fs.existsSync(OUT)?JSON.parse(fs.readFileSync(OUT,'utf8')):{stages:{}};
  const out={updated:new Date(Date.now()+9*3600e3).toISOString().slice(0,16).replace('T',' '),model:MOCK?'mock':MODELS[0],stages:prev.stages||{}};
  const day=+new Date().toISOString().slice(0,10).replace(/-/g,'');let calls=0,made=0;
  for(const L of LEVELS){if(calls>=MAX_CALLS)break;if(!(PLAN.stages||[]).some(x=>x.key===L.key))continue;
    const st=play(L,day*7+L.key.length),names=new Set(st.ops.map(o=>o.name));const txt=await ask(sys,summary(L,st));calls++;
    const c=txt&&parse(txt,names);if(c){out.stages[L.key]=Object.assign({day:out.updated,kind:st.res.kind},c);made++;console.log(`${L.name}：講評を作った（指摘${c.points.length}件）`)}else console.log(`${L.name}：講評を作れなかった（前の講評を残す）`);
    if(!MOCK)await sleep(7000)}
  if(made){fs.writeFileSync(OUT,JSON.stringify(out,null,1));console.log(`監督の講評 ${made}/${calls} 件を coach.json に保存`)}
})().catch(e=>{console.log('監督の講評でエラー：'+String(e&&e.message||e).replace(KEY||'\u0000','***'));process.exitCode=0});
