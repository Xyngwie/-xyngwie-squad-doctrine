// ピクセルアートのキャラ（自分・AI隊員・ゾンビ）。16×18ドットを8方向×歩き3コマ、コードで1ドットずつ描く。
// 方向は 0=右, 1=右下, 2=下, 3=左下, 4=左, 5=左上, 6=上, 7=右上（画面の y は下向き）。左向きは右向きを左右反転して作る。
// 向きの手がかり：顔と目（下・右下・右）、背中のリュック（上・右上）、銃口の向き（全方向）。
(function(root,factory){if(typeof module!=='undefined'&&module.exports)module.exports=factory();else root.Sprites=factory()})(typeof self!=='undefined'?self:this,function(){
'use strict';
const W=16,H=18;
const PAL={
  ink:'#17191d',skin:'#e2b48c',skinD:'#bf8c66',gun:'#25282e',gunL:'#6b7380',boot:'#1e2024',pants:'#323846',
  helmet:'#55663f',helmetL:'#6e8353',vest:'#3c4535',vestD:'#2f372a',pack:'#6a5536',packD:'#524027',belt:'#26262a',
  hair:'#3b2a1f',band:'#d23b3b',jacket:'#e2852f',jacketD:'#b9631d',
  zskin:'#8fae72',zskinD:'#67844f',zshirt:'#7d5140',zshirtD:'#5c3a2e',zpants:'#3f3c4d',zeye:'#ff4a3a',blood:'#7c1717',zhair:'#2c3326'};
const ACCENT={blue:'#4f86ea',teal:'#33b8aa',purple:'#9a6ae6',orange:'#ffd166'};

function grid(){return Array.from({length:H},()=>new Array(W).fill(null))}
function painter(g,mirror){const set=(x,y,c)=>{if(x<0||y<0||x>=W||y>=H||!c)return;g[y][mirror?W-1-x:x]=c};
  return {set,rect(x0,y0,x1,y1,c){for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)set(x,y,c)},
    line(x0,y0,x1,y1,c,th){const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))||1;for(let i=0;i<=n;i++){const x=Math.round(x0+(x1-x0)*i/n),y=Math.round(y0+(y1-y0)*i/n);set(x,y,c);if(th>1){set(x,y+1,c)}}}}}

// 足：歩きのコマで片足ずつ上げる
function legs(p,base,frame,pal){const L=pal.pants,B=pal.boot;
  if(base==='E'){if(frame===0){p.rect(6,14,9,16,L);p.rect(6,17,9,17,B)}else if(frame===1){p.rect(4,14,6,16,L);p.rect(4,17,6,17,B);p.rect(8,14,10,15,L);p.rect(9,16,11,16,B)}else{p.rect(5,14,7,15,L);p.rect(4,16,6,16,B);p.rect(8,14,10,16,L);p.rect(9,17,11,17,B)}return}
  const up=frame===1?0:frame===2?1:-1;
  for(const[k,x]of[[0,5],[1,9]]){const lift=up===k?1:0;p.rect(x,14,x+1,16-lift,L);p.rect(x,17-lift,x+1,17-lift,B)}}

// 隊員とプレイヤー（銃を持つ）
function trooper(g,base,frame,mirror,kind,accent){const p=painter(g,mirror),P=PAL,A=ACCENT[accent]||accent;
  const player=kind==='player';
  const torso=player?P.jacket:P.vest,torsoD=player?P.jacketD:P.vestD;
  const capC=player?P.hair:P.helmet,capL=player?P.hair:P.helmetL;
  const gunBehind=base==='N'||base==='NE';
  const gun=()=>{if(base==='S'){p.rect(7,11,8,16,P.gun);p.set(7,16,P.gunL);p.set(8,11,P.gunL)}
    else if(base==='SE'){p.line(9,11,14,15,P.gun,2);p.set(14,16,P.gunL)}
    else if(base==='E'){p.rect(9,10,15,11,P.gun);p.set(15,10,P.gunL);p.rect(10,12,10,12,P.gun)}
    else if(base==='NE'){p.line(10,9,14,4,P.gun,2);p.set(14,4,P.gunL)}
    else{p.rect(10,0,11,9,P.gun);p.set(10,0,P.gunL)}};
  if(gunBehind)gun();
  legs(p,base,frame,{pants:P.pants,boot:P.boot});
  // 胴
  if(base==='E'){p.rect(5,8,10,13,torso);p.rect(7,9,10,12,torsoD);if(!player){p.rect(3,9,5,12,P.pack);p.rect(3,9,3,12,P.packD)}p.rect(8,9,9,9,A)}
  else{p.rect(4,8,11,13,torso);
    if(base==='S'){p.rect(5,9,10,12,torsoD);p.rect(6,9,9,9,A)}
    else if(base==='SE'){p.rect(6,9,11,12,torsoD);p.rect(8,9,10,9,A)}
    else if(base==='NE'){if(!player){p.rect(4,8,9,12,P.pack);p.rect(4,8,9,8,P.packD)}else p.rect(5,9,8,12,torsoD);p.rect(11,9,11,9,A)}
    else{if(!player){p.rect(5,8,10,12,P.pack);p.rect(5,8,10,8,P.packD);p.rect(7,10,8,10,P.packD)}else p.rect(6,9,9,12,torsoD);p.rect(4,9,4,9,A);p.rect(11,9,11,9,A)}}
  p.rect(base==='E'?5:4,13,base==='E'?10:11,13,P.belt);
  // 腕
  if(base==='S'){p.rect(3,9,3,11,torso);p.rect(12,9,12,11,torso);p.set(6,12,P.skin);p.set(9,12,P.skin)}
  if(base==='SE'){p.rect(3,9,3,11,torso);p.set(9,11,P.skin);p.set(11,13,P.skin)}
  if(base==='E'){p.rect(8,10,9,11,torso);p.set(9,12,P.skin);p.set(12,12,P.skin)}
  if(base==='NE'){p.rect(12,9,12,10,torso);p.set(12,8,P.skin)}
  if(base==='N'){p.rect(3,9,3,11,torso);p.rect(12,9,12,10,torso)}
  // 頭
  if(base==='S'){p.rect(5,3,10,7,P.skin);p.rect(5,7,10,7,P.skinD);p.rect(4,1,11,3,capC);p.rect(4,4,4,5,capC);p.rect(11,4,11,5,capC);p.set(6,1,capL);p.set(7,1,capL);p.set(6,5,P.ink);p.set(9,5,P.ink);if(player)p.rect(4,3,11,3,P.band)}
  if(base==='SE'){p.rect(5,3,10,7,P.skin);p.rect(5,7,10,7,P.skinD);p.rect(4,1,11,3,capC);p.rect(4,4,5,6,capC);p.set(7,1,capL);p.set(8,5,P.ink);p.set(10,5,P.ink);if(player){p.rect(4,3,11,3,P.band);p.set(3,4,P.band)}}
  if(base==='E'){p.rect(6,3,10,7,P.skin);p.set(11,6,P.skin);p.rect(6,7,10,7,P.skinD);p.rect(5,1,11,3,capC);p.rect(5,4,7,6,capC);p.set(8,1,capL);p.set(10,5,P.ink);if(player){p.rect(5,3,11,3,P.band);p.set(4,4,P.band);p.set(4,5,P.band)}}
  if(base==='NE'){p.rect(4,1,11,6,capC);p.rect(10,4,10,6,P.skin);p.rect(6,7,9,7,P.skinD);p.set(6,1,capL);if(player){p.rect(4,3,11,3,P.band);p.set(4,5,P.band)}}
  if(base==='N'){p.rect(4,1,11,6,capC);p.rect(6,7,9,7,P.skinD);p.set(5,1,capL);p.set(6,1,capL);if(player){p.rect(4,3,11,3,P.band);p.set(7,5,P.band);p.set(8,6,P.band)}}
  if(!player){const y=2;if(base==='E')p.rect(5,y,11,y,A);else p.rect(4,y,11,y,A)}
  if(!gunBehind)gun()}

// ゾンビ（両腕を前に突き出し、少し前かがみ）
function zombie(g,base,frame,mirror){const p=painter(g,mirror),P=PAL,sk=P.zskin,skD=P.zskinD;
  const armsBehind=base==='N'||base==='NE';
  const arms=()=>{if(base==='S'){p.rect(3,10,3,14,sk);p.rect(12,10,12,14,sk);p.set(3,15,skD);p.set(12,15,skD)}
    else if(base==='SE'){p.line(11,10,14,13,sk,2);p.line(9,11,12,14,sk,2);p.set(14,14,skD);p.set(12,15,skD)}
    else if(base==='E'){p.rect(9,9,14,9,sk);p.rect(9,11,13,11,sk);p.set(15,9,skD);p.set(14,11,skD);p.set(11,9,P.zshirt)}
    else if(base==='NE'){p.line(10,8,13,5,sk,2);p.line(8,9,11,6,sk,2)}
    else{p.rect(3,5,3,9,sk);p.rect(12,5,12,9,sk);p.set(3,4,skD);p.set(12,4,skD)}};
  if(armsBehind)arms();
  const sh=frame===1?1:0;
  legs(p,base,frame,{pants:P.zpants,boot:'#2a2a2e'});
  if(base==='E'){p.rect(5,8,10,13,P.zshirt);p.rect(7,10,8,11,sk);p.set(6,12,P.blood);p.set(9,9,P.zshirtD)}
  else{p.rect(4,8,11,13,P.zshirt);p.rect(4,13,11,13,P.zshirtD);
    if(base==='S'||base==='SE'){p.rect(7,10,8,11,sk);p.set(10,9,P.blood);p.set(5,12,P.zshirtD)}else{p.set(6,10,P.zshirtD);p.rect(8,11,9,12,skD)}}
  // 頭（1ドット低く、少し前へ出る）
  const hy=4+sh;
  if(base==='S'){p.rect(5,hy,10,hy+4,sk);p.rect(5,hy+4,10,hy+4,skD);p.set(6,hy+1,P.zeye);p.set(9,hy+1,P.zeye);p.rect(7,hy+3,8,hy+3,P.blood);p.set(5,hy,P.zhair);p.set(8,hy,P.zhair);p.set(10,hy,P.zhair)}
  if(base==='SE'){p.rect(6,hy,11,hy+4,sk);p.rect(6,hy+4,11,hy+4,skD);p.set(8,hy+1,P.zeye);p.set(10,hy+1,P.zeye);p.set(9,hy+3,P.blood);p.set(6,hy,P.zhair);p.set(7,hy,P.zhair)}
  if(base==='E'){p.rect(7,hy,11,hy+4,sk);p.set(12,hy+2,sk);p.rect(7,hy+4,11,hy+4,skD);p.set(10,hy+1,P.zeye);p.set(11,hy+3,P.blood);p.rect(7,hy,8,hy+1,P.zhair)}
  if(base==='NE'){p.rect(5,hy,10,hy+4,sk);p.rect(5,hy,9,hy+1,P.zhair);p.set(6,hy+2,skD);p.set(10,hy+2,skD)}
  if(base==='N'){p.rect(5,hy,10,hy+4,sk);p.rect(5,hy,10,hy,P.zhair);p.set(6,hy+1,P.zhair);p.set(9,hy+2,P.zhair);p.set(7,hy+3,skD)}
  if(!armsBehind)arms()}

// 輪郭と足もとの影
function finish(g){const out=grid();for(let y=0;y<H;y++)for(let x=0;x<W;x++){out[y][x]=g[y][x];if(g[y][x])continue;
    if([[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>g[y+dy]&&g[y+dy][x+dx]))out[y][x]=PAL.ink}
  return out}

const BASES=[['E',false],['SE',false],['S',false],['SE',true],['E',true],['NE',true],['N',false],['NE',false]];
function pixels(kind,dir,frame,accent){const g=grid(),[base,mirror]=BASES[((dir%8)+8)%8];
  if(kind==='zombie')zombie(g,base,frame,mirror);else trooper(g,base,frame,mirror,kind,accent);return finish(g)}
// 倒れた姿（横たわる）：立ち姿を90度回して暗くする
function corpse(kind,accent){const s=pixels(kind,2,0,accent),out=Array.from({length:W},()=>new Array(H).fill(null));
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(s[y][x])out[x][H-1-y]=s[y][x];return out}

const DIR=a=>((Math.round(a/(Math.PI/4))%8)+8)%8;   // 向き（ラジアン）から8方向へ

// ブラウザ：キャラごとに 8方向×3コマ の絵を1枚に描いておく
function sheet(doc,kind,accent){const c=doc.createElement('canvas');c.width=W*3;c.height=H*8+W;const x=c.getContext('2d');
  for(let d=0;d<8;d++)for(let f=0;f<3;f++){const px=pixels(kind,d,f,accent);for(let yy=0;yy<H;yy++)for(let xx=0;xx<W;xx++)if(px[yy][xx]){x.fillStyle=px[yy][xx];x.fillRect(f*W+xx,d*H+yy,1,1)}}
  const cp=corpse(kind,accent);x.globalAlpha=.85;for(let yy=0;yy<W;yy++)for(let xx=0;xx<H;xx++)if(cp[yy][xx]){x.fillStyle=cp[yy][xx];x.fillRect(xx,H*8+yy-W/2+W/2,1,1)}
  return c}
function makeSheets(doc){return {player:sheet(doc,'player','orange'),blue:sheet(doc,'trooper','blue'),teal:sheet(doc,'trooper','teal'),purple:sheet(doc,'trooper','purple'),zombie:sheet(doc,'zombie'),guest:sheet(doc,'trooper','#ff9ec4')}}
// 足もとを (x, y) に合わせて描く。scale はドットの倍率
function draw(ctx,sh,dir,frame,x,y,scale){ctx.drawImage(sh,frame*W,dir*H,W,H,Math.round(x-W*scale/2),Math.round(y-(H-1)*scale),W*scale,H*scale)}
function drawCorpse(ctx,sh,x,y,scale){ctx.drawImage(sh,0,H*8,H,W,Math.round(x-H*scale/2),Math.round(y-W*scale*.7),H*scale,W*scale)}
return {W,H,PAL,ACCENT,pixels,corpse,DIR,makeSheets,draw,drawCorpse};
});
