// ゲームのページを1枚にまとめる：ui.html に分隊モジュール（game/ の .js）とゲームの .js を埋め込んで index.html を作る
// node examples/zombie-survival/build.js [--trial]   --trial は試し版（一時停止の画面から、どの章・どの会話へも飛べる）
const fs=require('fs'),path=require('path'),D=__dirname,G=path.join(D,'..','..','game');
const r=f=>fs.readFileSync(f,'utf8');
const exp=fs.existsSync(path.join(G,'exp.json'))?r(path.join(G,'exp.json')).trim():'null';
const libs=[
  '// ---- 分隊モジュール（game/）：中身は書き換えずにそのまま読む ----',
  r(path.join(G,'hazards.js')),r(path.join(G,'engine.js')),r(path.join(G,'levels.js')),r(path.join(G,'world.js')),
  'window.ACE_EXP='+exp+';',r(path.join(G,'ace.js')),r(path.join(G,'env-tactics.js')),
  '// ---- このゲーム ----',r(path.join(D,'blocks.js')),r(path.join(D,'sprites.js')),r(path.join(D,'voices.js')),r(path.join(D,'cast.js')),r(path.join(D,'stages.js')),r(path.join(D,'story.js')),r(path.join(D,'survival.js'))].join('\n');
if(/<\/script/i.test(libs))throw new Error('埋め込むコードに </script が入っている');
fs.writeFileSync(path.join(D,'index.html'),r(path.join(D,'ui.html')).replace('/*LIBS*/',()=>libs).replace('/*TRIAL*/',()=>process.argv.includes('--trial')?'const TRIAL=true;':'const TRIAL=false;'));
console.log('index.html を作った',Math.round(fs.statSync(path.join(D,'index.html')).size/1024)+'KB');
