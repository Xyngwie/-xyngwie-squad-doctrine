// ゲームのページを1枚にまとめる：ui.html に本体・ステージ・覚えた値を埋め込んで index.html を作る
const fs=require('fs'),path=require('path'),D=__dirname,r=f=>fs.readFileSync(path.join(D,f),'utf8');
const exp=fs.existsSync(path.join(D,'exp.json'))?r('exp.json').trim():'{}';
fs.writeFileSync(path.join(D,'index.html'),r('ui.html').replace('/*SIM*/',()=>r('engine.js')).replace('/*LEVELS*/',()=>r('levels.js')).replace('/*EXP*/null',()=>exp));
console.log('index.html を作った');
