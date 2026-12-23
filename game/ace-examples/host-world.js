// 外のゲームの例：地図は World v1 で渡し、敵の位置・生死・当たり判定は外のゲームが持つ。
// エースの隊員には「動く先・見る向き・撃つ相手」と、その理由だけを出してもらう。
// node game/ace-examples/host-world.js
const path=require('path');const Ace=require(path.join(__dirname,'..','ace.js'));
const world={version:1,name:'外のゲームの小屋',size:[14,10],
  rooms:{R1:{name:'小屋',rect:[4,1,12,7]}},
  corridors:[[.5,.5,4,9.5],[.5,7,13.5,9.5]],      // 通路の外壁は自動で作られる
  doors:{A:{at:[4,4],into:'R1'},B:{at:[9,7],into:'R1'}},
  obstacles:[[10.3,3.3,11.0,4.9]],
  squad:{start:[[1.4,9],[2.1,9],[1.4,8.3],[2.1,8.3]]},
  hostEnemies:true};                                // 敵は外のゲームが動かす
const S=Ace.session(world,{seed:1,skill:'ace'});
// 外のゲーム側の敵（ここでは簡単な的）
const foes=[{id:'f1',pos:[8,3],alive:true,hp:2},{id:'f2',pos:[6,5.5],alive:true,hp:2}];
let t=0;
while(!S.done&&t<90){S.setEnemies(foes);S.step(1/10);t+=.1;
  for(const sh of S.shots()){const f=foes.find(x=>x.id===sh.at);if(f&&f.alive&&Math.random()<sh.p){f.hp--;if(f.hp<=0)f.alive=false}}  // 当たり判定は外のゲームの決まりで
  if(foes.every(f=>!f.alive)&&t>2)break}
for(const d of S.allDecisions().slice(0,14))console.log(d.t.toFixed(1)+'秒',d.text);
console.log('いまの指示:',JSON.stringify(S.orders().map(o=>({name:o.name,role:o.roleLabel,dest:o.dest,fireAt:o.fireAt}))));
console.log('敵の残り:',foes.filter(f=>f.alive).length);
