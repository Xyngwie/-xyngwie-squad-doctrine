// チュートリアルの流れを画面なしで確かめる：node examples/zombie-survival/tutorial-test.js [種]
const path=require('path');const Ace=require(path.join(__dirname,'..','..','game','ace.js'));const B=require('./blocks.js');const Sv=require('./survival.js');const ET=require(path.join(__dirname,'..','..','game','env-tactics.js'));
const g=Sv.create(Ace,B,{seed:+(process.argv[2]||1),EnvTactics:ET});
// 通路の道筋（ページが点線で見せる道と同じ）：小部屋→細い通路→出口（13.1,2.7）→倉庫の中→扉
const WP=[[8.5,2.3],[8.5,1.0],[13.1,1.0],[13.1,2.7],[11,4.4],[10.7,5.5]];let wi=0,lastHint='';
let tGate=null;
while(g.t<120&&g.phase==='play'){const P=g.player;let inp={};
  const zs=g.zombies.filter(z=>z.alive&&z.state==='hunt'&&g.G.los(P.pos,z.pos)&&Math.hypot(z.pos[0]-P.pos[0],z.pos[1]-P.pos[1])<10);
  if(g.t>3&&!g.gateOpen){const w=WP[wi];if(w){const dx=w[0]-P.pos[0],dy=w[1]-P.pos[1],l=Math.hypot(dx,dy);if(l<.3)wi++;else inp={move:[dx/l,dy/l]}}inp.interact=true}
  else if(g.gateOpen){const lead=g.squadView().find(m=>m.alive&&m.pos);if(lead){const dx=lead.pos[0]-P.pos[0],dy=lead.pos[1]-P.pos[1],l=Math.hypot(dx,dy);if(l>2.5)inp.move=[dx/l,dy/l]}}
  if(P.mag<=0)inp.reload=true;if(P.hp<=2)inp.heal=true;
  if(zs.length){inp.aim=zs[0].pos;inp.fire=true}
  g.step(1/30,inp);if(g.gateOpen&&tGate==null)tGate=g.t;if(g.hint!==lastHint){console.log(g.t.toFixed(1),'【'+g.hint+'】');lastHint=g.hint}}
console.log(g.log.filter(l=>l.kind!=='why'&&!/道が見つか/.test(l.msg)).map(l=>l.t.toFixed(1)+' '+l.msg).join('\n'));
console.log('phase',g.phase,'t',g.t.toFixed(1),'gate',g.gateOpen,'player',g.player.pos.map(v=>v.toFixed(1)),'hp',g.player.hp,g.gaps&&Object.keys(g.gaps));
// 扉を開けてチュートリアルを終える（夜明けの画面へ進む）ところまで行かなければ失敗にする
const ok=tGate!=null&&g.phase==='shop';console.log(ok?'OK：'+tGate.toFixed(1)+'秒で扉を開け、'+g.t.toFixed(1)+'秒で夜明けの画面へ':'失敗：扉を開けてチュートリアルを終えられなかった');process.exit(ok?0:1);
