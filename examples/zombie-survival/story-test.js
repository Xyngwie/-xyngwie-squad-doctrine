// 物語の面を画面なしで通す：node examples/zombie-survival/story-test.js [種] [章 0〜3] [段階]。目的の印へ歩き、近いゾンビを撃ち、出たボタンを押す自動プレイヤーで最後まで行けるかを見る
const path=require('path'),G='../../game/';const Ace=require(path.join(__dirname,G,'ace.js')),ET=require(path.join(__dirname,G,'env-tactics.js')),B=require('./blocks.js'),Sv=require('./survival.js');
const seed=+(process.argv[2]||1),only=process.argv[3]!=null?+process.argv[3]:null,ph0=+(process.argv[4]||0),V=!!process.env.V;
const g=Sv.create(Ace,B,{seed,EnvTactics:ET,tutorial:false});const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function walkTo(P,t){if(P.up){// 塀の上：まっすぐ行けなければ、先に縦へ
    const dx=t[0]-P.pos[0],dy=t[1]-P.pos[1];if(g.block.key==='st2'&&Math.abs(dx)>.3&&P.pos[1]<26.2&&P.pos[0]<29.6)return[0,1];if(g.block.key==='st2'&&P.pos[0]>29.6&&t[0]<29.6)return Math.abs(P.pos[1]-26.2)>.3?[0,Math.sign(26.2-P.pos[1])]:[-1,0];const l=Math.hypot(dx,dy)||1;return[dx/l,dy/l]}
  const F=g.G.flow([t]),i=g.G.cellOf(P.pos);if(!g.G.walk[i]||!g.G.link[i]){let b=null,bd=1e9;for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++){const p=[P.pos[0]+x*.5,P.pos[1]+y*.5],j=g.G.cellOf(p);if(g.G.walk[j]&&g.G.link[j]&&F[j]<1e8&&D(p,P.pos)+F[j]*.5<bd&&g.G.rayStop(P.pos,p)>.9){bd=D(p,P.pos)+F[j]*.5;b=p}}if(b){const l=D(b,P.pos)||1;return[(b[0]-P.pos[0])/l,(b[1]-P.pos[1])/l]}}let bj=-1,bv=F[i];for(let k=0;k<8;k++)if(g.G.link[i]>>k&1){const j=(((i/g.G.GW)|0)+g.G.NB[k][1])*g.G.GW+i%g.G.GW+g.G.NB[k][0];if(F[j]<bv){bv=F[j];bj=j}}
  const q=bj<0?t:[(bj%g.G.GW+.5)*.5,(((bj/g.G.GW)|0)+.5)*.5],l=D(q,P.pos)||1;return[(q[0]-P.pos[0])/l,(q[1]-P.pos[1])/l]}
function bot(){const P=g.player;let near=null,nd=1e9;for(const z of g.zombies){if(!z.alive||z.hold||z.deep&&z.state!=='hunt')continue;const d=D(z.pos,P.pos);if(d<nd&&(P.up?!g.veiled(z.pos):g.G.rayStop(P.pos,z.pos)>=.999)){nd=d;near=z}}
  let mv=[0,0],t=g.goal&&g.goal.at;const down=Object.values(g.downs)[0];if(down&&!P.up&&nd>4)t=down;const lt=!P.up&&g.t%16<8&&g.loot.find(l=>g.G.link[g.G.cellOf(l.pos)]&&D(l.pos,P.pos)<4&&g.G.rayStop(P.pos,l.pos)>.99);if(lt&&nd>3&&!g.endDots)t=lt.pos;
  if(!g.stg){const lead=g.squadView().find(m=>m.alive&&m.pos);if(!t&&lead&&D(lead.pos,P.pos)>2.5)t=lead.pos}
  if(t&&D(t,P.pos)>.35)mv=walkTo(P,t);if(near&&!P.up&&nd<2.2){const c=[P.pos[0]*2-near.pos[0],P.pos[1]*2-near.pos[1]],l=D(c,P.pos)||1;mv=[(c[0]-P.pos[0])/l,(c[1]-P.pos[1])/l]}
  if(g.count!=null&&near&&nd<4.5){const a=Math.atan2(P.pos[1]-near.pos[1],P.pos[0]-near.pos[0])+.6,q=[20,17];mv=[Math.cos(a)*.8+(q[0]-P.pos[0])*.08,Math.sin(a)*.8+(q[1]-P.pos[1])*.08]}
  return{move:mv,aim:near?near.pos:null,fire:!!near&&nd<13,reload:P.mag===0,heal:P.hp<=2,interact:!!g.act}}
// HUMAN=1：人に近い、下手な自動プレイヤー（撃つのは近い相手だけで半分の時間、歩みは遅く、ときどき立ち止まる、ボタンは少し遅れて押す）
const rh=(()=>{let a=seed*7919;return()=>{a=(a*16807)%2147483647;return a/2147483647}})();let hp=0,hs=0,hf=1,ha=0;
function human(){const b=bot();hs-=1/30;if(hs<0){hp=rh()<.28?1:0;hs=hp?.4+rh()*1.1:.8+rh()*2;hf=rh()<.55}const near=b.aim?D(b.aim,g.player.pos):99;const k=near<3?.85:hp?0:.7;b.move=b.move.map(v=>v*k);if(near>8.5||!hf&&near>2.2)b.fire=false;if(b.aim)b.aim=[b.aim[0]+(rh()-.5)*.5,b.aim[1]+(rh()-.5)*.5];ha=b.interact?ha+1/30:0;b.interact=ha>.9;if(b.interact)ha=0;b.heal=g.player.hp<=1||b.heal&&rh()<.02;return b}
let fail=0;for(let ch=only==null?0:only;ch<=(only==null?3:only);ch++){g.jump(ch,ph0);let t0=g.t,ph=-2,tries=0,c0=Date.now(),mx=0;const name=g.block.name;
  while(g.phase!=='shop'&&g.t-t0<(+process.env.MAX||240)){if(g.phase==='over'){tries++;if(V)console.log('  やり直し',g.overWhy,'段階',g.stg&&g.stg.i);if(tries>6)break;g.retry();ph=-2;continue}
    const a=Date.now();g.step(1/30,process.env.HUMAN?human():bot());mx=Math.max(mx,Date.now()-a);const i=g.stg?g.stg.i:-1;if(i!==ph){ph=i;if(V&&g.stg)console.log('  ',(g.t-t0).toFixed(0)+'秒',g.stg.b.phases[i].id,'体力',g.player.hp,'弾',g.pool,'隊員',g.roster.map(m=>m.name+(m.alive?m.hp:'×')).join(' '))}
    if(process.env.VV&&Math.floor(g.t/5)!==Math.floor((g.t-1/30)/5))console.log('     ',(g.t-t0).toFixed(0),g.player.pos.map(v=>v.toFixed(1)).join(),g.player.up?'上':'',g.goal&&g.goal.text,g.goal&&g.goal.at,'敵',g.zombies.filter(z=>z.alive&&z.state==='hunt').length,g.snap.members.map(m=>m.name+m.pos.map(v=>v.toFixed(0))+(m.alive?'':'×')).join(' '))}
  const ok=g.phase==='shop';if(!ok)fail++;console.log((ok?'OK':'失敗')+' 第'+(ch+1)+'章 '+name+'：'+(g.t-t0).toFixed(0)+'秒、やり直し'+tries+'回、弾'+g.pool+'、次の会話',g.sceneNext,'最大1コマ',mx+'ms 平均',((Date.now()-c0)/((g.t-t0)*30)).toFixed(2)+'ms')}
process.exit(fail?1:0);
