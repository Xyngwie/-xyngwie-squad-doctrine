// 外のゲームとの窓口：地形・遮蔽・入口・隊員・敵を、特定の地図や画面に頼らない形（World v1）で受け取る。
// ゲーム本体（engine.js）の地図の形へ変換するだけで、描画や画面の作りには触らない。
// 座標はメートル、y は下向き。部屋と通路は軸にそろった長方形の組み合わせで表す。
(function(root,factory){
  if(typeof module!=='undefined'&&module.exports)module.exports=factory();
  else root.World=factory();
})(typeof self!=='undefined'?self:this,function(){
'use strict';
const VERSION=1,EPS=.05;
const near=(a,b)=>Math.abs(a-b)<EPS;
const clone=o=>JSON.parse(JSON.stringify(o));

// ---------- 形の確かめ ----------
function check(w){const err=[];if(!w||typeof w!=='object')return['World がオブジェクトではない'];
  if(!Array.isArray(w.size)||w.size.length!==2)err.push('size は [幅, 奥行き]（メートル）');
  if(!w.rooms||typeof w.rooms!=='object'||!Object.keys(w.rooms).length)err.push('rooms が要る（部屋が1つ以上）');
  if(!w.doors||typeof w.doors!=='object')err.push('doors が要る');
  if(!w.squad||!Array.isArray(w.squad.start)||!w.squad.start.length)err.push('squad.start が要る（隊員の出発点の並び）');
  if(err.length)return err;
  for(const id in w.rooms){const r=w.rooms[id].rect;if(!Array.isArray(r)||r.length!==4||!(r[2]>r[0]&&r[3]>r[1]))err.push('部屋'+id+': rect は [x0,y0,x1,y1]（x0<x1, y0<y1）')}
  for(const c of w.corridors||[])if(!Array.isArray(c)||c.length!==4||!(c[2]>c[0]&&c[3]>c[1]))err.push('corridors の長方形は [x0,y0,x1,y1]');
  for(const id in w.doors){const d=w.doors[id];
    if(!Array.isArray(d.at))err.push('ドア'+id+': at（ドアの真ん中の位置）が要る');
    else if(!w.rooms[d.into])err.push('ドア'+id+': into の部屋 '+d.into+' がない');
    else if(!edgeOf(w.rooms[d.into].rect,d.at))err.push('ドア'+id+': at が部屋 '+d.into+' の壁の上にない');
    if(d.from&&d.from!=='corridor'&&!w.rooms[d.from])err.push('ドア'+id+': from の部屋 '+d.from+' がない（通路なら corridor）')}
  (w.threats||[]).forEach((e,i)=>{if(!e.kind)err.push('threats['+i+']: kind が要る（guard / cover / patrol）');if(e.door&&!w.doors[e.door])err.push('threats['+i+']: ドア '+e.door+' がない');if(e.room&&e.room!=='corridor'&&e.room!=='hall'&&!w.rooms[e.room])err.push('threats['+i+']: 部屋 '+e.room+' がない（通路なら corridor）')});
  return err}

// ドアが部屋のどの壁にあるか：部屋の中へ向かう向きを返す
function edgeOf(r,p){const[x0,y0,x1,y1]=r,[x,y]=p,inX=x>x0-EPS&&x<x1+EPS,inY=y>y0-EPS&&y<y1+EPS;
  if(near(x,x0)&&inY)return[1,0];if(near(x,x1)&&inY)return[-1,0];if(near(y,y0)&&inX)return[0,1];if(near(y,y1)&&inX)return[0,-1];return null}

// ---------- 通路の外壁を自動で作る ----------
// 通路の長方形の辺のうち、部屋の辺やほかの通路と重ならない所を壁にする
function subtract(iv,cuts){let out=[iv];for(const c of cuts){const nx=[];for(const[a,b]of out){if(c[1]<=a+EPS||c[0]>=b-EPS){nx.push([a,b]);continue}if(c[0]>a+EPS)nx.push([a,c[0]]);if(c[1]<b-EPS)nx.push([c[1],b])}out=nx}return out.filter(([a,b])=>b-a>EPS)}
function corridorWalls(w){const R=Object.values(w.rooms).map(r=>r.rect),C=w.corridors||[],out=[];
  C.forEach((c,ci)=>{const[x0,y0,x1,y1]=c;
    const edges=[{fix:'y',v:y0,a:x0,b:x1,side:-1},{fix:'y',v:y1,a:x0,b:x1,side:1},{fix:'x',v:x0,a:y0,b:y1,side:-1},{fix:'x',v:x1,a:y0,b:y1,side:1}];
    for(const e of edges){const cuts=[];
      // 部屋の辺と重なる所は部屋の壁があるので作らない
      for(const r of R){if(e.fix==='y'){if(near(r[1],e.v)||near(r[3],e.v))cuts.push([Math.max(e.a,r[0]),Math.min(e.b,r[2])])}else{if(near(r[0],e.v)||near(r[2],e.v))cuts.push([Math.max(e.a,r[1]),Math.min(e.b,r[3])])}}
      // ほかの通路の中へ続く所は開いている
      C.forEach((o,oi)=>{if(oi===ci)return;if(e.fix==='y'){const yy=e.v+e.side*.1;if(yy>o[1]&&yy<o[3])cuts.push([Math.max(e.a,o[0]),Math.min(e.b,o[2])])}else{const xx=e.v+e.side*.1;if(xx>o[0]&&xx<o[2])cuts.push([Math.max(e.a,o[1]),Math.min(e.b,o[3])])}});
      for(const[a,b]of subtract([e.a,e.b],cuts.filter(z=>z[1]>z[0])))out.push(e.fix==='y'?[[a,e.v],[b,e.v]]:[[e.v,a],[e.v,b]])}});
  return out}

// ---------- World v1 → ゲーム本体の地図 ----------
function toLevel(w,opt){opt=opt||{};const bad=check(w);if(bad.length)throw new Error('World の形が正しくない:\n- '+bad.join('\n- '));
  const rooms={},doors={};for(const id in w.rooms)rooms[id]={name:w.rooms[id].name||id,r:w.rooms[id].rect.slice()};
  for(const id in w.doors){const d=w.doors[id],n=edgeOf(w.rooms[d.into].rect,d.at);doors[id]={c:d.at.slice(),n,to:d.into,from:!d.from||d.from==='corridor'?'hall':d.from};
    if(d.open)doors[id].leaf=false;if(d.width)doors[id].gap=d.width/2;if(d.watch)doors[id].watch=d.watch.slice()}
  const st=w.squad.start,teams=[];for(let i=0;i<st.length;i+=2){const sp=st.slice(i,i+2).map(p=>p.slice());if(sp.length<2)sp.push([sp[0][0]+.7,sp[0][1]]);teams.push({spawn:sp,plan:[],names:(w.squad.names||[]).slice(i,i+2).length===2?w.squad.names.slice(i,i+2):undefined})}
  teams.forEach((t,k)=>{if(!t.names)t.names=[(k+1)+'α',(k+1)+'β']});
  const enemies=(w.threats||[]).map(e=>{const o=clone(e);if(o.at&&!o.pos)o.pos=o.at;delete o.at;if(o.room==='corridor')o.room='hall';return o});
  const extra=(w.walls||[]).map(s=>[s[0].slice(),s[1].slice()]).concat(w.autoWalls===false?[]:corridorWalls(w));
  const L={key:w.key||'world',name:w.name||'外の地図',sub:w.sub||'World v'+VERSION+'から読み込んだ地図',W:w.size[0],H:w.size[1],tmax:w.timeLimit||Math.max(60,Object.keys(rooms).length*45),
    rooms,halls:(w.corridors||[]).map(c=>c.slice()),extra,doors,obst:(w.obstacles||[]).map(r=>r.slice()),teams,enemies,rules:Object.assign({doorPass:true},w.rules||{})};
  if(opt.hostEnemies||w.hostEnemies){L.enemies=[];L.noReinf=true}else if(w.reinforcements===false)L.noReinf=true;
  return L}

// ---------- ゲーム本体の地図 → World v1（見本づくりと確かめ用）----------
function fromLevel(L){const w={version:VERSION,key:L.key,name:L.name,size:[L.W,L.H],rooms:{},corridors:(L.halls||[]).map(c=>c.slice()),doors:{},walls:(L.extra||[]).map(s=>[s[0].slice(),s[1].slice()]),autoWalls:false,obstacles:(L.obst||[]).map(r=>r.slice()),
    squad:{start:[].concat(...L.teams.map(t=>t.spawn.map(p=>p.slice())))},threats:clone(L.enemies||[]),timeLimit:L.tmax};
  for(const id in L.rooms)w.rooms[id]={name:L.rooms[id].name,rect:L.rooms[id].r.slice()};
  for(const id in L.doors){const d=L.doors[id];w.doors[id]={at:d.c.slice(),into:d.to,from:d.from==='hall'?'corridor':d.from};if(d.leaf===false)w.doors[id].open=true;if(d.gap)w.doors[id].width=d.gap*2;if(d.watch)w.doors[id].watch=d.watch.slice()}
  return w}

return {version:VERSION,check,toLevel,fromLevel,corridorWalls};
});
