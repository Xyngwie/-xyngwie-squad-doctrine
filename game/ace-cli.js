#!/usr/bin/env node
// エースの窓口をコマンドラインから使う
//   node game/ace-cli.js doctrine                     エースのドクトリンを JSON で出す
//   node game/ace-cli.js roles 8                      8人の役の割り振り
//   node game/ace-cli.js stages                       使えるステージの一覧
//   node game/ace-cli.js run sq4 --seed 1 --every 0.25 --out run.json   1回まるごと回して記録を書き出す
//   node game/ace-cli.js run my-map.json --seed 1     自分の地図（ステージの形の JSON）で回す
//   node game/ace-cli.js eval sq8 --runs 30 --skill vet   何回も回して倒れる割合と時間を出す
//   node game/ace-cli.js why sq4 --seed 1             だれが何をなぜしたかを、読んで分かる言葉で出す（Markdown）
//   node game/ace-cli.js check sq8 --runs 20          ドクトリンどおりに動いたか（決まりごとに守れた割合）
//   node game/ace-cli.js compare sq4 --seed 1 --old 前の版のフォルダ   同じ場面で前の版と判断を比べる
//   自分の地図は World v1 の JSON（size・rooms・doors・squad が入ったもの）でも渡せます
'use strict';
const fs=require('fs'),path=require('path');const Ace=require(path.join(__dirname,'ace.js'));
const a=process.argv.slice(2),cmd=a[0];const opt=k=>{const i=a.indexOf('--'+k);return i>0?a[i+1]:null};
function level(x){if(!x)throw new Error('ステージのキーか JSON ファイルを指定してください');if(/\.json$/i.test(x))return JSON.parse(fs.readFileSync(x,'utf8'));return x}
function out(obj){const f=opt('out'),s=JSON.stringify(obj,null,opt('compact')?0:1);if(f){fs.writeFileSync(f,s);console.error('書き出し: '+f)}else console.log(s)}
const o={seed:opt('seed')!=null?+opt('seed'):undefined,skill:opt('skill')||'ace',every:opt('every')!=null?+opt('every'):undefined,runs:opt('runs')!=null?+opt('runs'):undefined,flash:opt('noflash')?false:undefined,learned:a.includes('--base')?false:undefined,hard:a.includes('--hard')||undefined};
try{
  if(cmd==='doctrine')out(Ace.doctrine());
  else if(cmd==='roles')out(Ace.roles(+(a[1]||4)));
  else if(cmd==='stages')out(Ace.stages());
  else if(cmd==='validate'){const e=Ace.validate(level(a[1]));if(e.length){console.log(e.join('\n'));process.exit(1)}console.log('ok')}
  else if(cmd==='run'){const r=Ace.run(level(a[1]),o);console.error(JSON.stringify(r.result));out(r)}
  else if(cmd==='eval')out(Ace.evaluate(level(a[1]),o));
  else if(cmd==='why'){const r=Ace.explain(level(a[1]),o);const f=opt('out');if(f){fs.writeFileSync(f,r.text);console.error('書き出し: '+f)}else console.log(r.text)}
  else if(cmd==='check'){const r=Ace.conformance(level(a[1]),o);if(opt('json'))out(r);else{console.log('ドクトリンどおりに動いたか（'+r.runs+'回、'+r.skill+'）　平均 '+Math.round(r.score*100)+'%');for(const c of r.checks)if(c.checked)console.log('- '+c.name+'：'+Math.round(c.rate*100)+'%（'+c.kept+'/'+c.checked+'）　'+c.rule)}}
  else if(cmd==='compare'){const d=opt('old');if(!d)throw new Error('--old に前の版の game フォルダを指定してください');const Old=require(path.resolve(d,'ace.js'));const r=Ace.compare(level(a[1]),Object.assign({},o,{other:Old}));
    const K={clear:'制圧',missed:'取り残し',retreat:'撤退',fail:'失敗',timeout:'時間切れ'};console.log('前の版：'+(K[r.result.before.kind]||r.result.before.kind)+' '+Math.round(r.result.before.seconds)+'秒　今の版：'+(K[r.result.now.kind]||r.result.now.kind)+' '+Math.round(r.result.now.seconds)+'秒');
    if(r.same)console.log('判断は最後まで同じでした');else if(r.splitAt)console.log('最初に分かれた所（'+r.splitAt.t+'秒）\n  前の版：'+(r.splitAt.before||'（なし）')+'\n  今の版：'+(r.splitAt.now||'（なし）'));
    for(const c of r.doctrine)if(c.now!=null||c.before!=null)console.log('- '+c.name+'：前 '+(c.before==null?'-':Math.round(c.before*100)+'%')+' → 今 '+(c.now==null?'-':Math.round(c.now*100)+'%'))}
  else{console.log('使い方: node game/ace-cli.js doctrine | roles N | stages | validate <ステージ> | run <ステージ> [--seed N --every 秒 --skill ace|vet|rookie --base（覚えた値を使わない） --hard（高難度） --out file] | eval <ステージ> | why <ステージ> | check <ステージ> | compare <ステージ> --old フォルダ [--runs N --skill ...]');process.exit(cmd?1:0)}
}catch(e){console.error(e.message);process.exit(1)}
