// 画面なしで回して、壊れていないか・どれくらい生き延びるかを見る：node examples/zombie-survival/headless.js [夜の数] [種]
const path=require('path');const Ace=require(path.join(__dirname,'..','..','game','ace.js'));const B=require('./blocks.js');const Survival=require('./survival.js');const EnvTactics=require(path.join(__dirname,'..','..','game','env-tactics.js'));
const nights=+(process.argv[2]||3),seed=+(process.argv[3]||1);
const g=Survival.create(Ace,B,{seed,EnvTactics,tutorial:false,story:false});
// 簡単な自動プレイヤー：隊員の近くにいて、近いゾンビを撃つ
function bot(){const P=g.player;const zs=g.zombies.filter(z=>z.alive&&z.state==='hunt');let near=null,nd=1e9;for(const z of zs){const d=Math.hypot(z.pos[0]-P.pos[0],z.pos[1]-P.pos[1]);if(d<nd&&g.G.los(P.pos,z.pos)){nd=d;near=z}}
 const lead=g.squadView().find(m=>m.alive&&m.pos);let goal=g.phase==='cleared'?g.world.player:lead?lead.pos:P.pos;const it=g.loot.find(l=>Math.hypot(l.pos[0]-P.pos[0],l.pos[1]-P.pos[1])<5&&g.G.los(P.pos,l.pos));if(it&&g.phase!=='cleared')goal=it.pos;
 const dx=goal[0]-P.pos[0],dy=goal[1]-P.pos[1],far=Math.hypot(dx,dy)>(g.phase==='cleared'||it?.2:2.5);
 return {right:far&&dx>.3,left:far&&dx<-.3,down:far&&dy>.3,up:far&&dy<-.3,aim:near?near.pos:null,fire:!!near&&nd<14,reload:P.mag===0,heal:P.hp<=2}}
let last=-1,t0=Date.now();
while(g.phase!=='over'&&g.lv<nights&&g.t<3000){if(g.phase==='shop'){g.buy('heal');g.buy('revive');g.buy('ammo');g.nextNight();continue}g.step(1/30,bot());
 if(g.lv!==last){last=g.lv}}
console.log('夜',g.lv+1,'phase',g.phase,g.overWhy||'','t',g.t.toFixed(0),'倒した',g.kills,'弾',g.pool,'資源',g.res,'体力',g.player.hp,'隊員',g.roster.map(m=>m.name+(m.alive?m.hp:'×')).join(' '),'ms',Date.now()-t0);
console.log('足りない窓口',JSON.stringify(g.gaps));
console.log(g.log.filter(l=>l.kind!=='why').slice(-12).map(l=>l.t.toFixed(0)+' '+l.msg).join('\n'));
console.log('仕掛け',g.log.filter(l=>l.kind==='tactic').length,g.log.filter(l=>l.kind==='tactic').slice(0,4).map(l=>l.t.toFixed(0)+' '+l.msg).join('\n'));
