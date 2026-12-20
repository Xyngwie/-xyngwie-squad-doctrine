// 動作確認：全ステージを1回ずつ回して、どれも終わりまで進むかを見る
const path=require('path'),C=require(path.join(__dirname,'engine.js')),LEVELS=require(path.join(__dirname,'levels.js'));
let bad=0;for(const L of LEVELS){const st=C.newGame(L,{skill:['vet','vet'],growth:{},exp:{d:{},m:{},rounds:{}},learn:true});let n=0;while(!st.res&&n<60*600){C.step(st);n++;if(C.ready(st))C.signal(st)}
  C.learn({},st);if(!st.res){console.log('終わらない',L.key);bad++}else console.log(L.key,st.res.kind,st.t.toFixed(0)+'秒')}
process.exit(bad?1:0);
