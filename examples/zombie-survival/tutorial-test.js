// チュートリアルの流れを画面なしで確かめる：node examples/zombie-survival/tutorial-test.js [種]
const path=require('path');const Ace=require(path.join(__dirname,'..','..','game','ace.js'));const B=require('./blocks.js');const Sv=require('./survival.js');const ET=require(path.join(__dirname,'..','..','game','env-tactics.js'));
const g=Sv.create(Ace,B,{seed:+(process.argv[2]||1),EnvTactics:ET});
const WP=[[8.5,3],[8.5,1.7],[8.5,1.0],[19.6,1.0],[19.6,1.8],[19.6,4],[18.8,6],[17,6],[16.5,7.6],[11.2,7.6],[10.8,5.6]];let wi=0,lastHint='';
while(g.t<120&&g.phase==='play'){const P=g.player;let inp={};
  const zs=g.zombies.filter(z=>z.alive&&z.state==='hunt'&&g.G.los(P.pos,z.pos)&&Math.hypot(z.pos[0]-P.pos[0],z.pos[1]-P.pos[1])<10);
  if(g.waveDone&&!g.zombies.some(z=>z.alive&&z.lure)&&!g.gateOpen){const w=WP[wi];if(w){const dx=w[0]-P.pos[0],dy=w[1]-P.pos[1];if(Math.hypot(dx,dy)<.25)wi++;else inp={right:dx>.1,left:dx<-.1,down:dy>.1,up:dy<-.1}}inp.interact=true}
  if(zs.length){inp.aim=zs[0].pos;inp.fire=true}
  g.step(1/30,inp);if(g.hint!==lastHint){console.log(g.t.toFixed(1),'【'+g.hint+'】');lastHint=g.hint}}
console.log(g.log.filter(l=>l.kind!=='why'&&!/道が見つか/.test(l.msg)).map(l=>l.t.toFixed(1)+' '+l.msg).join('\n'));
console.log('phase',g.phase,'t',g.t.toFixed(1),'gate',g.gateOpen,'player',g.player.pos.map(v=>v.toFixed(1)),'hp',g.player.hp,g.gaps&&Object.keys(g.gaps));
