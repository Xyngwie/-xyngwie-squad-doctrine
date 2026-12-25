// ゾンビ・サバイバルの区画（World v1 の形）。隊員の出発点は3つ（AI隊員3人）、player はゲーム側だけが使う。
(function(root,factory){if(typeof module!=='undefined'&&module.exports)module.exports=factory();else root.BLOCKS=factory()})(typeof self!=='undefined'?self:this,function(){

// 最初の30秒：触った瞬間に窓のゾンビを撃つ → 3秒で右上の細い通路へ → 通路で自分の1体 → 扉を内側から開ける → 仲間が敵をまとめて吹き飛ばす
const P=[2,2,10,9],W=[3.6,9,8.4,10],Y=[2,10,24,16],E=[18,2,24,9],C=[19,9,24,10],K1=[8,1.4,9,2],K2=[8,.6,13.5,1.4],K3=[12.7,1.4,13.5,2];
const ROOMS={S:{name:'倉庫',rect:[10,2,18,9]},R2:{name:'管理棟',rect:[8,16,18,22]}};
const START=[[3.5,4],[4.5,4],[4,5.2]];
const tutorial={key:'zs0',name:'避難所',tutorial:true,
  // 画面と当たり判定に使う地図（細い通路も入っている）
  world:{version:1,key:'zs0',name:'避難所',size:[26,23],rooms:ROOMS,corridors:[P,W,Y,E,C,K1,K2,K3],
    doors:{D1:{at:[10,5.5],into:'S'},D2:{at:[18,6],into:'S'},D3:{at:[13,16],into:'R2'},D4:{at:[13.1,2],into:'S'}},
    obstacles:[[3,7,5,8.2],[12,4.5,13.2,6.5],[19,13,21.4,14.2],[10,18,12.5,19]],squad:{start:START},player:[6.6,6.4]},
  // 分隊に渡す地図は2段。1段目は倉庫への扉が閉まっていて、細い通路は大人が通れないので渡さない
  phases:[
    {version:1,key:'zs0a',name:'避難所（扉が閉まっている）',size:[26,23],hostEnemies:true,timeLimit:1500,rooms:{S:ROOMS.S},corridors:[P,W,Y],doors:{D2:{at:[18,6],into:'S'}},
      obstacles:[[3,7,5,8.2],[12,4.5,13.2,6.5],[19,13,21.4,14.2]],squad:{start:START}},
    {version:1,key:'zs0b',name:'避難所（扉が開いた）',size:[26,23],hostEnemies:true,timeLimit:1500,rooms:ROOMS,corridors:[P,E,C,Y],
      doors:{D1:{at:[10,5.5],into:'S'},D2:{at:[18,6],into:'S'},D3:{at:[13,16],into:'R2'}},obstacles:[[3,7,5,8.2],[12,4.5,13.2,6.5],[19,13,21.4,14.2],[10,18,12.5,19]],squad:{start:START}}],
  areas:[{rect:P,name:'小部屋',floor:'room'},{rect:K1,floor:'crawl'},{rect:K2,name:'細い通路',floor:'crawl'},{rect:K3,floor:'crawl'}],
  fences:[{id:'window',seg:[[3.6,9.5],[8.4,9.5]],label:'窓の鉄格子'},{id:'gate',seg:[[10,4.9],[10,6.1]],until:'D1',label:'閉ざされた扉',solid:true},{id:'yardgate',seg:[[19,9.5],[24,9.5]],until:'D1',label:'柵'}],
  gate:{id:'D1',at:[10,5.5],label:'倉庫の扉'},lure:[6,10.5],
  zombies:[{at:[9,12],lure:[4.6,10.4],hp:2},{at:[11,13],lure:[6,10.4],hp:2},{at:[12.5,11.5],lure:[7.4,10.4],hp:2},{at:[16.4,4],dormant:true},{at:[15.6,7.4],dormant:true},{at:[21.5,5],dormant:true},{at:[11,20],dormant:true},{at:[15,20.5],dormant:true}],
  zombiesAt:0,
  crawlZombie:{at:[13.1,1.7],hp:2},  // 自分が通路に入った時に、前から1体
  envFrom:3.2,                        // 庭の敵が見えてから、周りの物を使う判断を仲間に聞き始める（秒）
  loot:[{at:[11,1],kind:'ammo'},{at:[12.2,3.4],kind:'res'},{at:[16.6,8.2],kind:'ammo'},{at:[16,21],kind:'med'},{at:[9.5,21],kind:'res'}],
  devices:[{kind:'car',rect:[19,13,21.4,14.2]}],
  afterGate:[{t:.2,n:7,at:[11,14.7],march:[[9.6,12],[12,12.2],[14.2,12.2],[16.4,12.2]]}],
  spawns:[[23.5,13]]};

const B=[
 {version:1,key:'zs1',name:'住宅街',size:[40,30],timeLimit:1500,hostEnemies:true,
  rooms:{H1:{name:'青い屋根の家',rect:[4,4,12,12]},H2:{name:'車庫つきの家',rect:[26,4,36,12]},H3:{name:'角の家',rect:[4,18,14,26]},H4:{name:'物置小屋',rect:[30,20,38,28]}},
  corridors:[[0.5,12,39.5,18],[12,0.5,26,12],[14,18,30,29.5]],
  doors:{A:{at:[8,12],into:'H1'},B:{at:[30,12],into:'H2'},C:{at:[9,18],into:'H3'},D:{at:[30,24],into:'H4'}},
  obstacles:[[20,14,22.4,15.2],[33,15.6,35.4,16.8],[6,6,7.6,7],[32,6,34.5,7.2],[10,22,12.6,23],[35,25,37,26.4],[17,4,20,5.2]],
  squad:{start:[[2.2,14.2],[2.2,15.6],[3.2,14.9]]},player:[1.6,16.6],
  spawns:[[39,15],[19,1.2],[22,29]],
  devices:[{kind:'car',rect:[20,14,22.4,15.2]},{kind:'car',rect:[33,15.6,35.4,16.8]},{kind:'chandelier',pos:[8,8.5]},{kind:'chandelier',pos:[31,8.5]},{kind:'stairs',pos:[24.8,7],rect:[24.2,4.5,26,9.5]},{kind:'stairs',pos:[15.2,22],rect:[14,19.5,15.8,24.5]}],
  script:[{t:2,n:3,at:[24,15]},{t:9,n:6,at:[36,14.5]}],
  // 物語のしるし●●●○と、白い足あと（来た向きに付いている）
  marks:[{at:[4.6,13]},{at:[23,13]},{at:[23.4,28.6]}],prints:[[6,15.2,Math.PI],[10,15.2,Math.PI],[16,15.2,Math.PI],[25,15,Math.PI],[25,20,-Math.PI/2],[25,24,-Math.PI/2]]},
 {version:1,key:'zs2',name:'商店街',size:[40,30],timeLimit:1500,hostEnemies:true,
  rooms:{S1:{name:'薬局',rect:[4,2,16,10]},S2:{name:'食料品店',rect:[4,12,16,20]},S2b:{name:'食料品店の倉庫',rect:[4,20,10,26]},S3:{name:'金物屋',rect:[24,2,36,12]},S4:{name:'スーパー',rect:[24,14,38,24]}},
  corridors:[[16,0.5,24,29.5],[0.5,26,16,29.5]],
  doors:{A:{at:[16,6],into:'S1'},B:{at:[16,16],into:'S2'},C:{at:[7,20],into:'S2b',from:'S2'},D:{at:[24,7],into:'S3'},E:{at:[24,19],into:'S4'}},
  obstacles:[[7,4.5,12,5.3],[7,14.5,12,15.3],[7,17.2,12,18],[27,4,28,10],[31,4,32,10],[27,16.5,35,17.3],[27,20.5,35,21.3],[18.5,10,20,12.4],[20.8,20,22.2,22.6]],
  squad:{start:[[18.4,28.2],[19.6,28.2],[19,27.2]]},player:[21,28.4],
  spawns:[[20,1.2],[1.2,28]],
  devices:[{kind:'car',rect:[18.5,10,20,12.4]},{kind:'car',rect:[20.8,20,22.2,22.6]},{kind:'chandelier',pos:[10,7.5]},{kind:'chandelier',pos:[31,19]},{kind:'stairs',pos:[17.2,4],rect:[16,1.5,18,6.5]}],
  script:[{t:3,n:5,at:[20,4]}]},
 {version:1,key:'zs3',name:'診療所',size:[40,30],timeLimit:1500,hostEnemies:true,
  rooms:{R1:{name:'受付',rect:[4,4,14,11]},R2:{name:'待合室',rect:[4,11,14,20]},R3:{name:'診察室',rect:[18,4,28,12]},R4:{name:'処置室',rect:[18,12,28,20]},R5:{name:'救急車の車庫',rect:[28,8,38,20]}},
  corridors:[[0.5,20,39.5,29.5],[14,4,18,20]],
  doors:{A:{at:[14,7.5],into:'R1'},B:{at:[14,15],into:'R2'},C:{at:[18,8],into:'R3'},D:{at:[18,16],into:'R4'},E:{at:[33,20],into:'R5'}},
  obstacles:[[6,6,11,7],[6,14,8,18],[10,14,12,18],[21,6,25,7.2],[21,15,22.2,18],[31,11,35,17],[8,23,11.5,24.4],[24,25,26.4,26.2]],
  squad:{start:[[3,25.4],[4.2,25.4],[3.6,26.6]]},player:[2.2,27.6],
  spawns:[[39,24],[25,29],[0.9,21]],
  devices:[{kind:'car',rect:[8,23,11.5,24.4]},{kind:'car',rect:[24,25,26.4,26.2]},{kind:'car',rect:[31,11,35,17]},{kind:'chandelier',pos:[9,12.8]},{kind:'stairs',pos:[29.5,21.4],rect:[28.5,20.2,31.5,22.6]}],
  script:[{t:3,n:6,at:[30,25]}]}
];
B.tutorial=tutorial;
return B;
});
