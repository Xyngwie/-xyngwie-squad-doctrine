// ゲームのページを1枚にまとめる：ui.html に本体・ステージ・覚えた値を埋め込んで index.html を作る
const fs=require('fs'),path=require('path'),D=__dirname,r=f=>fs.readFileSync(path.join(D,f),'utf8');
const coach=fs.existsSync(path.join(D,'coach.json'))?r('coach.json').trim():'null';
const exp=fs.existsSync(path.join(D,'exp.json'))?r('exp.json').trim():'{}';
fs.writeFileSync(path.join(D,'index.html'),r('ui.html').replace('/*SIM*/',()=>r('hazards.js')+'\n'+r('engine.js')).replace('/*LEVELS*/',()=>r('levels.js')).replace('/*EXP*/null',()=>exp).replace('/*COACH*/null',()=>coach));
console.log('index.html を作った');
// 止まれない縦列の編隊戦（航空機・船舶）の試作ページ：fleet-ui.html に hazards.js と fleet.js を埋め込む
const fk=JSON.stringify((JSON.parse(exp||'{}').fleet)||{});// 毎晩の調整で採用した縦一列の隊の値
fs.writeFileSync(path.join(D,'fleet-index.html'),r('fleet-ui.html').replace('/*FLEET*/',()=>r('hazards.js')+'\n'+r('fleet.js')).replace('/*FLEETK*/null',()=>fk));
console.log('fleet-index.html を作った');
