// ステージ定義（m単位、yは下向き）。n はドアから入る部屋の向き。
var LEVELS=[
{key:'house',name:'小屋1軒',sub:'ドア2枚・敵3人',W:14,H:10,tmax:45,
 rooms:{R1:{name:'小屋',r:[4,1,12,7]}},
 halls:[[.5,.5,4,9.5],[.5,7,13.5,9.5]],
 extra:[[[.5,.5],[4,.5]],[[4,.5],[4,1]],[[.5,.5],[.5,9.5]],[[.5,9.5],[13.5,9.5]],[[13.5,9.5],[13.5,7]],[[13.5,7],[12,7]]],
 doors:{A:{c:[4,4],n:[1,0],to:'R1',from:'hall'},B:{c:[9,7],n:[0,-1],to:'R1',from:'hall'}},
 obst:[[10.3,3.3,11.0,4.9]],
 teams:[{spawn:[[1.4,9],[2.1,9]],plan:['A']}],
 enemies:[{kind:'guard',door:'A'},{kind:'cover',room:'R1',area:[6.8,2.2,9.4,5.8],hide:[11.55,4.1]},
  {kind:'patrol',room:'R1',loop:[[7,2.2],[9.7,2.2],[9.7,5.8],[7,5.8]],flank:{door:'B',p:.5,path:[[8.6,8.3],[3.1,8.3],[3.1,5.2],[3.35,4.6]],look:[4,4]}}]},
{key:'row3',name:'3連の部屋',sub:'奥へ3部屋・ドア4枚・敵6人',W:22,H:9,tmax:120,
 rooms:{R1:{name:'1部屋目',r:[3,1,9,6]},R2:{name:'2部屋目',r:[9,1,15,6]},R3:{name:'3部屋目',r:[15,1,21,6]}},
 halls:[[.5,6,21.5,8.6]],
 extra:[[[.5,6],[3,6]],[[21,6],[21.5,6]],[[.5,6],[.5,8.6]],[[.5,8.6],[21.5,8.6]],[[21.5,8.6],[21.5,6]]],
 doors:{D1:{c:[5,6],n:[0,-1],to:'R1',from:'hall'},D2:{c:[9,3.5],n:[1,0],to:'R2',from:'R1'},D3:{c:[15,4.5],n:[1,0],to:'R3',from:'R2'},D4:{c:[19.5,6],n:[0,-1],to:'R3',from:'hall'}},
 obst:[[11.2,1,13.4,1.7],[19.4,1,20.1,2.6]],
 teams:[{spawn:[[1.3,7.9],[2.1,7.9]],plan:['D1','D2','D3']}],
 enemies:[{kind:'guard',door:'D1'},{kind:'cover',room:'R1',area:[4.5,1.8,8.2,4.4]},
  {kind:'guard',door:'D2'},{kind:'patrol',room:'R2',loop:[[10.5,2.6],[13.8,2.6],[13.8,5.2],[10.5,5.2]]},
  {kind:'cover',room:'R3',area:[16.5,2,18.5,5.2],hide:[20.55,1.6]},
  {kind:'patrol',room:'R3',loop:[[16.4,2.2],[18.6,3.6],[18.6,5.3],[16.4,5.3]],flank:{door:'D4',p:.35,path:[[18.5,7.3],[5,7.3],[5,5.2],[7.8,3.5],[9.8,3.5],[13.4,4.4]],look:[15,4.5]}}]},
{key:'chain4',name:'直列チェーン（4人）',sub:'3連の部屋・1人1役で奥へ・敵6人',chain:{doors:['D1','D2','D3'],start:[1.5,7.3],medic:'after_room',posts:[{retreat:{p:[1.8,7.6],look:[10,7.3]},corridor:{p:[6.6,7.8],look:[21,7.3]}},{retreat:{p:[4.2,7.5],look:[21,7.3]},corridor:{p:[5.2,5.0],look:[5,6.9]}},{retreat:{p:[5.0,5.3],look:[5,6.9]},corridor:{p:[10.4,4.6],look:[9,3.5]}}]},W:22,H:9,tmax:120,
 rooms:{R1:{name:'1部屋目',r:[3,1,9,6]},R2:{name:'2部屋目',r:[9,1,15,6]},R3:{name:'3部屋目',r:[15,1,21,6]}},
 halls:[[.5,6,21.5,8.6]],
 extra:[[[.5,6],[3,6]],[[21,6],[21.5,6]],[[.5,6],[.5,8.6]],[[.5,8.6],[21.5,8.6]],[[21.5,8.6],[21.5,6]]],
 doors:{D1:{c:[5,6],n:[0,-1],to:'R1',from:'hall'},D2:{c:[9,3.5],n:[1,0],to:'R2',from:'R1'},D3:{c:[15,4.5],n:[1,0],to:'R3',from:'R2'},D4:{c:[19.5,6],n:[0,-1],to:'R3',from:'hall'}},
 obst:[[11.2,1,13.4,1.7],[19.4,1,20.1,2.6]],
 teams:[{spawn:[[1.3,7.9],[2.1,7.9]],plan:[],names:['U1','U2']},{spawn:[[1.3,7.1],[2.1,7.1]],plan:[],names:['U3','U4']}],
 enemies:[{kind:'guard',door:'D1'},{kind:'cover',room:'R1',area:[4.5,1.8,8.2,4.4]},
  {kind:'guard',door:'D2'},{kind:'patrol',room:'R2',loop:[[10.5,2.6],[13.8,2.6],[13.8,5.2],[10.5,5.2]]},
  {kind:'cover',room:'R3',area:[16.5,2,18.5,5.2],hide:[20.55,1.6]},
  {kind:'patrol',room:'R3',loop:[[16.4,2.2],[18.6,3.6],[18.6,5.3],[16.4,5.3]],flank:{door:'D4',p:.35,path:[[18.5,7.3],[5,7.3],[5,5.2],[7.8,3.5],[9.8,3.5],[13.4,4.4]],look:[15,4.5]}}]},
{key:'chain4old',name:'3連の部屋（4人・ペア）',sub:'比べる用：通路の組＋突入の組',W:22,H:9,tmax:120,
 rooms:{R1:{name:'1部屋目',r:[3,1,9,6]},R2:{name:'2部屋目',r:[9,1,15,6]},R3:{name:'3部屋目',r:[15,1,21,6]}},
 halls:[[.5,6,21.5,8.6]],
 extra:[[[.5,6],[3,6]],[[21,6],[21.5,6]],[[.5,6],[.5,8.6]],[[.5,8.6],[21.5,8.6]],[[21.5,8.6],[21.5,6]]],
 doors:{D1:{c:[5,6],n:[0,-1],to:'R1',from:'hall'},D2:{c:[9,3.5],n:[1,0],to:'R2',from:'R1'},D3:{c:[15,4.5],n:[1,0],to:'R3',from:'R2'},D4:{c:[19.5,6],n:[0,-1],to:'R3',from:'hall'}},
 obst:[[11.2,1,13.4,1.7],[19.4,1,20.1,2.6]],
 rally:[{blk:0,p:[2.2,7.3],dir:[1.4,0],side:[0,.8]}],teams:[{spawn:[[1.3,7.9],[2.1,7.9]],plan:['D1','D2','D3']},{spawn:[[1.3,7.1],[2.1,7.1]],plan:[],role:'security',posts:[{p:[6.6,7.8],look:[21,7.3]},{p:[3.4,7.4],look:[21,7.3]}]}],
 enemies:[{kind:'guard',door:'D1'},{kind:'cover',room:'R1',area:[4.5,1.8,8.2,4.4]},
  {kind:'guard',door:'D2'},{kind:'patrol',room:'R2',loop:[[10.5,2.6],[13.8,2.6],[13.8,5.2],[10.5,5.2]]},
  {kind:'cover',room:'R3',area:[16.5,2,18.5,5.2],hide:[20.55,1.6]},
  {kind:'patrol',room:'R3',loop:[[16.4,2.2],[18.6,3.6],[18.6,5.3],[16.4,5.3]],flank:{door:'D4',p:.35,path:[[18.5,7.3],[5,7.3],[5,5.2],[7.8,3.5],[9.8,3.5],[13.4,4.4]],look:[15,4.5]}}]},
{key:'tee',name:'T字の廊下',sub:'突き当たりを左右に分かれて・敵6人',W:22,H:13,tmax:130,
 rooms:{X:{name:'T字の通路',r:[2,4,20,6.4]},RW:{name:'西の部屋',r:[2,.5,7,4]},RE:{name:'東の部屋',r:[15,.5,20,4]}},
 halls:[[9.8,6.4,12.2,12.5]],
 extra:[[[9.8,6.4],[9.8,12.5]],[[12.2,6.4],[12.2,12.5]],[[9.8,12.5],[12.2,12.5]]],
 doors:{T:{c:[11,6.4],n:[0,-1],to:'X',from:'hall',gap:1.2,leaf:false},DE:{c:[17.5,4],n:[0,-1],to:'RE',from:'X'},DW:{c:[4.5,4],n:[0,-1],to:'RW',from:'X'}},
 obst:[[2,.5,3.4,1.2],[18.8,.5,20,1.3]],
 teams:[{spawn:[[10.4,12],[11.6,12]],plan:['T','DE','DW']}],
 enemies:[{kind:'guard',door:'T',side:-1,label:'見張り'},{kind:'patrol',room:'X',loop:[[13.5,5],[19.3,5]]},
  {kind:'guard',door:'DE'},{kind:'cover',room:'RE',area:[16,1.4,19.4,3.2]},
  {kind:'guard',door:'DW'},{kind:'cover',room:'RW',area:[2.6,1.6,6.4,3.2]}]},
{key:'side',name:'ト字の廊下',sub:'脇道を片づけてから奥へ・敵5人',W:22,H:14,tmax:130,
 rooms:{BR:{name:'脇道',r:[6.4,5.6,15,8]},RB:{name:'脇道の奥の部屋',r:[15,4,21,10.5]},RN:{name:'突き当たりの部屋',r:[2,.5,9,4]}},
 halls:[[4,4,6.4,13.5]],
 extra:[[[4,4],[4,13.5]],[[6.4,8],[6.4,13.5]],[[6.4,4],[6.4,5.6]],[[4,13.5],[6.4,13.5]]],
 doors:{B1:{c:[6.4,6.8],n:[1,0],to:'BR',from:'hall',gap:1.2,leaf:false,watch:[5.2,4]},DB:{c:[15,6.8],n:[1,0],to:'RB',from:'BR'},DN:{c:[5.2,4],n:[0,-1],to:'RN',from:'hall'}},
 obst:[[18.6,4,19.3,5.6]],
 teams:[{spawn:[[4.6,13],[5.8,13]],plan:['B1','DB','DN']}],
 enemies:[{kind:'guard',door:'B1',a:8,label:'見張り'},
  {kind:'cover',room:'RB',area:[16.5,5,19.5,9.5],hide:[19.75,4.5]},{kind:'patrol',room:'RB',loop:[[16.5,6.2],[20,6.2],[20,9.6],[16.5,9.6]]},
  {kind:'guard',door:'DN'},{kind:'patrol',room:'RN',loop:[[3.5,1.8],[8,1.8],[8,3],[3.5,3]],flank:{door:'DN',p:.4,path:[[5.2,5.3]],look:[6.4,6.8]}}]},
{key:'hall',name:'ホール',sub:'柱のある広い部屋・敵5人',W:20,H:13,tmax:90,
 rooms:{R:{name:'ホール',r:[2,1,18,10.5]}},
 halls:[[.5,10.5,19.5,12.6]],
 extra:[[[.5,10.5],[2,10.5]],[[18,10.5],[19.5,10.5]],[[.5,10.5],[.5,12.6]],[[.5,12.6],[19.5,12.6]],[[19.5,12.6],[19.5,10.5]]],
 doors:{D1:{c:[6,10.5],n:[0,-1],to:'R',from:'hall'},D2:{c:[15,10.5],n:[0,-1],to:'R',from:'hall'}},
 obst:[[6.6,4.2,7.4,5],[12.6,4.2,13.4,5],[9.6,6.8,10.4,7.6],[9,1,11.6,1.8]],
 teams:[{spawn:[[1.4,11.5],[2.2,11.5]],plan:['D1']}],
 enemies:[{kind:'guard',door:'D1'},{kind:'cover',room:'R',area:[9,3,12,6],hide:[13.9,3.7]},{kind:'cover',room:'R',area:[4,2.5,9,6],hide:[7,3.7]},
  {kind:'cover',room:'R',area:[12,6,16.5,9],hide:[10,6.3]},
  {kind:'patrol',room:'R',loop:[[4,3],[16,3],[16,8.7],[4,8.7]],flank:{door:'D2',p:.4,path:[[15,11.5],[7.8,11.5]],look:[6,10.5]}}]}
];
// 人数に合わせた棟：1棟に「通路確保の組」1つと、部屋を受け持つ組を最大3つ。部屋を受け持つ組は、廊下をはさんだ上下2部屋を順に入る
function makeBlock(people,seed){let r=seed||1;const R=()=>(r=(r*16807)%2147483647)/2147483647;
  const P=people/2,blocks=Math.max(1,Math.ceil(P/4)),per=Math.ceil(P/blocks),cols=per-1,bpr=blocks>=4?2:1,rows=Math.ceil(blocks/bpr),BW=cols*6+4;
  const L={key:'sq'+people,name:people+'人',sub:(blocks*cols*2)+'部屋',W:3+bpr*BW,H:1+rows*14.4,tmax:100+P*4,rooms:{},halls:[],extra:[],doors:{},obst:[],teams:[],enemies:[],nodes:[],big:true};
  let ti=0;
  for(let b=0;b<blocks;b++){const ox=3+(b%bpr)*BW,oy=1+Math.floor(b/bpr)*14.4,nc=cols,xe=ox+nc*6,cy=oy+6.2;
    L.halls.push([ox-2.5,oy,ox,oy+12.4],[ox,oy+5,xe,oy+7.4]);
    L.extra.push([[ox-2.5,oy],[ox-2.5,oy+12.4]],[[ox-2.5,oy],[ox,oy]],[[ox-2.5,oy+12.4],[ox,oy+12.4]],[[xe,oy+5],[xe,oy+7.4]]);
    L.nodes.push([ox-.42,oy+5.42],[ox+.42,oy+5.42],[ox-.42,oy+6.98],[ox+.42,oy+6.98]);/* 通りと通路の角を回るための点（角の内側すれすれ） */L.rally=L.rally||[];L.rally.push({blk:b,p:[ox-1.8,oy+1.1],dir:[0,1.3],side:[.8,0],front:[ox+2,cy],rear:[ox-1.4,oy+12.4]});
    for(let c=0;c<nc;c++){const x=ox+c*6,n=++ti,top='T'+n,bot='U'+n,dt='A'+n,db='B'+n;
      L.rooms[top]={name:'部屋'+(n*2-1),r:[x,oy,x+6,oy+5]};L.rooms[bot]={name:'部屋'+(n*2),r:[x,oy+7.4,x+6,oy+12.4]};
      const ot=(R()-.5)*2.4,ob=(R()-.5)*2.4;
      L.doors[dt]={c:[x+3+ot,oy+5],n:[0,-1],to:top,from:'hall'};L.doors[db]={c:[x+3+ob,oy+7.4],n:[0,1],to:bot,from:'hall'};
      if(R()<.5)L.obst.push(R()<.5?[x,oy,x+1.4,oy+.7]:[x+4.6,oy,x+6,oy+.7]);
      L.teams.push({spawn:[[ox-1.9,oy+.8+c*2.6],[ox-.8,oy+.8+c*2.6]],plan:[dt,db],blk:b,names:[n+'α',n+'β']});
      for(const[room,door]of[[top,dt],[bot,db]]){const rr=L.rooms[room].r,k=R(),d=L.doors[door];
        L.enemies.push({kind:'guard',door});
        if(k<.45)L.enemies.push({kind:'cover',room});
        // 巡回の敵は、気づくと35%で通路へ出てくる
        else if(k<.85)L.enemies.push({kind:'patrol',room,loop:[[rr[0]+1.3,rr[1]+1.3],[rr[2]-1.3,rr[1]+1.3],[rr[2]-1.3,rr[3]-1.3],[rr[0]+1.3,rr[3]-1.3]],flank:{door,p:.35,path:[[d.c[0],cy]],look:[ox,cy]}})}}
    const n=++ti;
    L.teams.push({role:'security',spawn:[[ox-1.9,oy+.8+nc*2.6],[ox-.8,oy+.8+nc*2.6]],plan:[],blk:b,names:[n+'α',n+'β'],posts:[{p:[ox+.7,cy],look:[xe,cy]},{p:[ox-1.25,cy+1.4],look:[ox-1.25,oy+12.4]}]})} // 通路は入口から奥まで見通し、もう1人は入ってきた通りの南側を見張る
  return L}
// 16人：工場地帯（左右非対称）。事務所の廊下、資材置き場（屋外）、倉庫、制御室
const FACTORY={key:'sq16',name:'16人',sub:'工場地帯',W:46,H:30,tmax:260,big:true,
 rally:[{blk:0,p:[1.6,6.5],dir:[0,1.3],side:[.8,0],front:[4,2.2],rear:[1.6,30]},{blk:1,p:[1.6,19],dir:[0,1.3],side:[.8,0],front:[12,20],rear:[1.6,30]},{blk:2,p:[25.2,9.4],dir:[1.4,0],side:[0,.8],front:[33,12.5],rear:[46,10.2]}],
 reinf:[{at:55,n:3,pos:[45.3,9.3],from:'東の通路の奥',toward:[30,10]}],
 rooms:{OC:{name:'事務所の廊下',r:[4,1,24,3.4]},O1:{name:'事務所1',r:[4,3.4,10,9]},O2:{name:'事務所2',r:[10,3.4,16,9]},O3:{name:'事務所3',r:[16,3.4,24,9]},
  WH:{name:'倉庫',r:[24,12.5,42,30]},CR:{name:'制御室',r:[30,1,46,8]},YD:{name:'資材置き場',r:[4,9,24,30],open:true,kind:'yard'}},
 halls:[[0,0,4,30],[24,8,46,12.5]],
 extra:[],
 doors:{OCe:{c:[4,2.2],n:[1,0],to:'OC',from:'hall',gap:1.2,leaf:false},O1d:{c:[7,3.4],n:[0,1],to:'O1',from:'OC'},O2d:{c:[13.5,3.4],n:[0,1],to:'O2',from:'OC'},O3d:{c:[20,3.4],n:[0,1],to:'O3',from:'OC'},
  R1:{c:[24,21],n:[1,0],to:'WH',from:'YD',gap:1.6,leaf:false},W2:{c:[33,12.5],n:[0,1],to:'WH',from:'hall'},C1:{c:[37,8],n:[0,-1],to:'CR',from:'hall'}},
 obst:[[8,13,10.5,15.4],[12,19.5,14.4,22],[7,24,9.5,26.5],[16.5,14,19,16.4],[17,25,19.5,27.5],[20.5,19,22.5,20.5],
  [27,16,30,18],[33,15.5,36,17.5],[27,22,29.5,26],[33,21,36,23],[37,26,39.5,28.5],[39,3,42,4.5],[44.5,1,46,3.5],[4,7.8,5.4,9],[22.6,3.4,24,4.6]],
 nodes:[[23.6,9.45],[24.4,9.45],[23.6,12.05],[24.4,12.05]],
 teams:[
  {spawn:[[1.2,1.6],[2.4,1.6]],plan:['OCe',{posts:[{p:[4.8,2.2],look:[24,2.2]},{p:[23.3,2.2],look:[4,2.2]}]}],blk:0,names:['1α','1β']},
  {spawn:[[1.2,3.2],[2.4,3.2]],plan:[{door:'O1d',after:'OC'}],blk:0,names:['2α','2β']},
  {spawn:[[1.2,4.8],[2.4,4.8]],plan:[{door:'O2d',after:'OC'},'O3d'],blk:0,names:['3α','3β']},
  {spawn:[[1.2,12],[2.4,12]],plan:[{bound:'YD',pts:[[6.5,12.5],[7.6,16.5],[11,15.8],[11.5,11.5],[15.5,12.5],[20,13],[19.8,17.5]],look:[24,12]},{posts:[{p:[23,11],look:[34,10]},{p:[21.5,18],look:[24,21]}]}],blk:1,names:['4α','4β']},
  {spawn:[[1.2,24],[2.4,24]],plan:[{bound:'YD',pts:[[5.5,22.5],[6.2,27.8],[10.5,25.5],[11.5,22.8],[15.5,23],[16.5,28.5],[21,24]],look:[24,22]},{posts:[{p:[22.4,23.6],look:[24,21]},{p:[21,28.5],look:[24,28]}]}],blk:1,names:['5α','5β']},
  {spawn:[[1.2,18],[2.4,18]],plan:[{door:'R1',after:'YD'}],blk:2,names:['6α','6β']},
  {spawn:[[1.2,14.5],[2.4,14.5]],plan:[{door:'W2',after:'YD'}],blk:2,names:['7α','7β']},
  {spawn:[[1.2,8],[2.4,8]],plan:[{door:'C1',after:'YD'}],blk:2,names:['8α','8β']}],
 enemies:[{kind:'post',room:'OC',pos:[23.3,2.2],face:Math.PI,label:'見張り'},
  {kind:'guard',door:'O1d'},{kind:'cover',room:'O1',area:[5,5,9.4,8.4]},{kind:'guard',door:'O2d'},
  {kind:'patrol',room:'O3',loop:[[17.5,5],[22.5,6],[22.5,8],[17.5,8]]},{kind:'cover',room:'O3',area:[17,5,22,8.4]},
  {kind:'post',room:'YD',pos:[19.5,15.2],face:Math.PI,label:'歩哨'},{kind:'post',room:'YD',pos:[20,26.3],face:Math.PI,label:'歩哨'},
  {kind:'patrol',room:'YD',loop:[[14.5,12],[21.5,11.8],[21.5,18.5],[15,18.5]]},
  {kind:'guard',door:'R1'},{kind:'guard',door:'W2'},{kind:'cover',room:'WH',area:[30,19,40,26],hide:[34.5,14.6]},{kind:'cover',room:'WH',area:[26,26,34,29],hide:[30.3,24]},
  {kind:'patrol',room:'WH',loop:[[30,20],[38,20],[38,25],[30,25]]},
  {kind:'guard',door:'C1'},{kind:'cover',room:'CR',area:[32,2,44,7],hide:[43.5,2.2]},{kind:'post',room:'hall',pos:[44.5,10],face:Math.PI,label:'見張り'}]};

// 32人：開けた野原に塹壕をつないだ野戦（左右非対称）。野原は交互前進で進み、塹壕は角ごとに入る
const FIELD={key:'sq32',name:'32人',sub:'野原と塹壕',W:60,H:38,tmax:300,big:true,
 rally:[{blk:0,p:[6,33.6],dir:[1.4,0],side:[0,.8],front:[13,19],rear:[0,30]},{blk:1,p:[26,34],dir:[1.4,0],side:[0,.8],front:[36.7,19],rear:[30,38]},{blk:2,p:[41,34.2],dir:[1.4,0],side:[0,.8],front:[45,19],rear:[60,30]},{blk:3,p:[55,34.5],dir:[1.4,0],side:[0,.8],front:[51,29],rear:[60,33]}],
 reinf:[{at:45,n:4,pos:[59.3,21],from:'野原の東の端',toward:[45,25]},{at:55,n:2,pos:[.7,22],from:'野原の西の端',toward:[10,28]}],
 rooms:{CP:{name:'指揮壕',r:[2,1,12,6],kind:'bunker'},B1:{name:'掩蔽壕',r:[46,11,54,17.6],kind:'bunker'},
  T6:{name:'塹壕（西の枝）',r:[6,6,7.4,16],kind:'trench'},T1:{name:'塹壕1',r:[6,16,20,17.4],kind:'trench'},T2:{name:'塹壕2',r:[20,10,21.4,17.4],kind:'trench'},
  T3:{name:'塹壕3',r:[21.4,10,36,11.4],kind:'trench'},T4:{name:'塹壕4',r:[36,10,37.4,19],kind:'trench'},T5:{name:'塹壕5',r:[37.4,17.6,52,19],kind:'trench'},
  RH1:{name:'廃屋1',r:[48,24,54,29]},RH2:{name:'廃屋2',r:[54,24,59,29]},
  F1:{name:'野原',r:[0,19,60,35],open:true,kind:'field'}},
 halls:[[0,35,60,38],[11.8,17.2,14.2,19.2]],
 extra:[],
 doors:{E1:{c:[13,17.4],n:[0,-1],to:'T1',from:'F1',gap:.7,leaf:false},T16:{c:[6.7,16],n:[0,-1],to:'T6',from:'T1',gap:.7,leaf:false},CPd:{c:[6.7,6],n:[0,-1],to:'CP',from:'T6'},
  T12:{c:[20,16.7],n:[1,0],to:'T2',from:'T1',gap:.7,leaf:false},E3:{c:[36.7,19],n:[0,-1],to:'T4',from:'F1',gap:.7,leaf:false},T43:{c:[36,10.7],n:[-1,0],to:'T3',from:'T4',gap:.7,leaf:false},
  T23:{c:[21.4,10.7],n:[1,0],to:'T3',from:'T2',gap:.7,leaf:false},E2:{c:[45,19],n:[0,-1],to:'T5',from:'F1',gap:.7,leaf:false},B1d:{c:[50,17.6],n:[0,-1],to:'B1',from:'T5'},
  T45:{c:[37.4,18.3],n:[1,0],to:'T5',from:'T4',gap:.7,leaf:false},RHd:{c:[51,29],n:[0,-1],to:'RH1',from:'F1'},RHi:{c:[54,26.5],n:[1,0],to:'RH2',from:'RH1'}},
 obst:[[9,24,11,25],[17,27.5,19.5,28.5],[25,22.5,27,23.7],[32,27,34.5,28],[41,22.5,43,23.7],[44,31,46.5,32],[8,30.5,10.5,31.5],[37,30.5,39,31.7],[56,20.5,58,21.5],[21,31.5,23.5,32.5],[29,32,31,33],[14,21.5,16,22.5],[3,26,5,27],[52,32.5,54.5,33.5]],
 nodes:[],
 teams:[
  {spawn:[[4,36.5],[5,36.5]],plan:[{bound:'F1',pts:[[4,27.5],[9.7,26],[11,23.2],[13,21],[12,19.8]],look:[13,17.4]},{door:'E1',after:'F1'},'T16','CPd'],blk:0,names:['1α','1β']},
  {spawn:[[7,36.5],[8,36.5]],plan:[{bound:'F1',pts:[[9,32.6],[15,29],[18,26.3],[15,23.8],[17,21]],look:[13,17.4]},{posts:[{p:[12.4,16.7],look:[6.7,16.7]},{p:[14,16.7],look:[20,16.7]}],after:'T1'}],blk:0,names:['2α','2β']},
  {spawn:[[10,36.5],[11,36.5]],plan:[{bound:'F1',pts:[[16,33.5],[20,29.5],[22,33.5],[24.5,26],[26,24.8]],look:[20,17]},{door:'T12',after:'T1'}],blk:0,names:['3α','3β']},
  {spawn:[[24,36.5],[25,36.5]],plan:[{bound:'F1',pts:[[28,34],[30,30],[33,29],[35,25],[36,20.6]],look:[36.7,19]},{door:'E3',after:'F1'},'T43'],blk:1,names:['4α','4β']},
  {spawn:[[27,36.5],[28,36.5]],plan:[{bound:'F1',pts:[[26,31],[30.5,34.3],[33,25.5],[27,21.5],[31,21]],look:[30,15]},{posts:[{p:[34,20.5],look:[36.7,19]},{p:[28.5,20.5],look:[21,17]}]}],blk:1,names:['5α','5β']},
  {spawn:[[30,36.5],[31,36.5]],plan:[{bound:'F1',pts:[[33,34],[38,32.8],[40,29],[42,24.8],[38.5,21]],look:[37,19]},{posts:[{p:[36.7,18.4],look:[36.7,10.7]},{p:[37.1,13],look:[36.7,10.7]}],after:'T4'}],blk:1,names:['6α','6β']},
  {spawn:[[42,36.5],[43,36.5]],plan:[{bound:'F1',pts:[[44,33.6],[47,30],[43,25],[46,21.5],[44.5,20.2]],look:[45,19]},{door:'E2',after:'F1'},'B1d'],blk:2,names:['7α','7β']},
  {spawn:[[45,36.5],[46,36.5]],plan:[{bound:'F1',pts:[[47.5,34],[50,31],[46,27.5],[48.5,22],[47,20.4]],look:[45,19]},{posts:[{p:[42,18.3],look:[37.4,18.3]},{p:[48,18.3],look:[52,18.3]}],after:'T5'}],blk:2,names:['8α','8β']},
  {spawn:[[52,36.5],[53,36.5]],plan:[{bound:'F1',pts:[[53,34.8],[55,31.5],[51.8,30.6],[50,30.2]],look:[51,29]},{door:'RHd',after:'F1'},'RHi'],blk:3,names:['9α','9β']},
  {spawn:[[55,36.5],[56,36.5]],plan:[{bound:'F1',pts:[[57,34],[58,30.5],[57,23],[55,21.8]],look:[54,26]},{posts:[{p:[57,22.5],look:[50,18]},{p:[47,30.5],look:[51,29]}]}],blk:3,names:['10α','10β']},
  {spawn:[[1,36.5],[2,36.5]],plan:[{bound:'F1',pts:[[1.5,30],[3,27.5],[1.5,22],[3.5,20.5]],look:[6.7,16]},{posts:[{p:[2,21],look:[6.7,16]},{p:[4,25.6],look:[13,17.4]}]}],blk:0,names:['11α','11β']},
  {spawn:[[14,36.5],[15,36.5]],plan:[{posts:[{p:[12,33],look:[13,20]},{p:[16,30.5],look:[13,20]}]}],blk:0,names:['12α','12β']},
  {spawn:[[18,36.5],[19,36.5]],plan:[{posts:[{p:[21.5,31],look:[30,20]},{p:[24,31],look:[21,17]}]}],blk:1,names:['13α','13β']},
  {spawn:[[34,36.5],[35,36.5]],plan:[{posts:[{p:[36,30],look:[37,20]},{p:[38,30],look:[45,20]}]}],blk:1,names:['14α','14β']},
  {spawn:[[38,36.5],[39,36.5]],plan:[{posts:[{p:[42,33],look:[45,20]},{p:[45,33],look:[45,20]}]}],blk:2,names:['15α','15β']},
  {spawn:[[49,36.5],[50,36.5]],plan:[{posts:[{p:[51,34],look:[51,29]},{p:[53,34],look:[56,25]}]}],blk:3,names:['16α','16β']}],
 enemies:[{kind:'post',room:'F1',pos:[11.8,24.5],face:Math.PI/2,label:'歩哨'},{kind:'post',room:'F1',pos:[26,22],face:Math.PI/2,label:'歩哨'},{kind:'post',room:'F1',pos:[42,22],face:Math.PI/2,label:'歩哨'},
  {kind:'post',room:'F1',pos:[57,20],face:Math.PI/2,label:'歩哨'},{kind:'patrol',room:'F1',loop:[[20,21],[34,21],[34,25],[20,25]]},{kind:'patrol',room:'F1',loop:[[46,21],[56,21],[56,24],[46,24]]},
  {kind:'post',room:'T1',pos:[7.2,16.7],face:0,label:'塹壕の見張り'},{kind:'post',room:'T1',pos:[19.4,16.7],face:Math.PI,label:'塹壕の見張り'},
  {kind:'post',room:'T6',pos:[6.7,7],face:Math.PI/2,label:'塹壕の見張り'},{kind:'guard',door:'CPd'},{kind:'cover',room:'CP',area:[3,2,11,5]},
  {kind:'post',room:'T2',pos:[20.7,10.7],face:Math.PI/2,label:'塹壕の見張り'},{kind:'patrol',room:'T3',loop:[[23,10.7],[34.5,10.7]]},{kind:'post',room:'T3',pos:[35.4,10.7],face:Math.PI,label:'塹壕の見張り'},
  {kind:'post',room:'T4',pos:[36.7,12],face:Math.PI/2,label:'塹壕の見張り'},{kind:'post',room:'T5',pos:[38.2,18.3],face:0,label:'塹壕の見張り'},{kind:'post',room:'T5',pos:[51.4,18.3],face:Math.PI,label:'塹壕の見張り'},
  {kind:'guard',door:'B1d'},{kind:'cover',room:'B1',area:[47,12,53,16]},{kind:'patrol',room:'B1',loop:[[47.5,12.5],[52.5,12.5],[52.5,16],[47.5,16]]},
  {kind:'guard',door:'RHd'},{kind:'guard',door:'RHi'},{kind:'cover',room:'RH2',area:[55,25,58.4,28.4]}]};

// 墜落機の防衛（負け前提の訓練）：32人で墜落したヘリの周りを守る。敵は地図の端から途切れずに来る
const DEFENSE=(()=>{const W=140,H=40,C=[28,20],teams=[],obst=[[24.6,19.3,31.4,20.7],[31.4,19.7,35.6,20.3],[25.6,22.2,27.2,22.8]];
  const R=8.2,sec=12;for(let i=0;i<sec;i++){const a=i/sec*Math.PI*2+Math.PI/12,u=[Math.cos(a),Math.sin(a)],t=[-u[1],u[0]];
    const cv=[C[0]+u[0]*(R+1.1),C[1]+u[1]*(R+1.1)*.92];const w=1.7;obst.push([cv[0]-Math.abs(t[0])*w/2-.35,cv[1]-Math.abs(t[1])*w/2-.35,cv[0]+Math.abs(t[0])*w/2+.35,cv[1]+Math.abs(t[1])*w/2+.35]);
    const P=k=>{const b=[C[0]+u[0]*R+t[0]*k,C[1]+u[1]*R*.92+t[1]*k];return{p:b,look:[b[0]+u[0]*30+t[0]*k*3,b[1]+u[1]*30+t[1]*k*3]}};
    teams.push({spawn:[[C[0]+u[0]*2.4-t[0]*.5,C[1]+u[1]*2.4-t[1]*.5],[C[0]+u[0]*2.4+t[0]*.5,C[1]+u[1]*2.4+t[1]*.5]],role:'security',posts:[P(-.8),P(.8)],plan:[],blk:0,names:[(i+1)+'α',(i+1)+'β']})}
  for(let i=0;i<4;i++)teams.push({spawn:[[24+i*2.2,24.5],[24.8+i*2.2,24.5]],plan:[],blk:i<2?0:1,names:[(13+i)+'α',(13+i)+'β']});
  // 外側の瓦礫（敵にも遮蔽になる）と、通信機の小屋までの道ぞいの遮蔽
  [[8,6,10,7],[44,5,46.5,6],[6,31,8.5,32],[47,33,49,34.2],[18,3,20,4],[36,36,38.5,37],[2,18,3,20.5],[50,14,51,16.5]].forEach(o=>obst.push(o));
  [[49,23,50.6,24],[60,16,61.6,17],[71,23.5,72.6,24.5],[82,16,83.6,17],[93,23.5,94.6,24.5],[104,16,105.6,17],[113,23,114.6,24]].forEach(o=>obst.push(o));
  const route=[[40,21.5],[48.6,22.4],[59.6,17.6],[70.6,22.6],[81.6,17.6],[92.6,22.6],[103.6,17.6],[112.6,22.4],[118,20.6]];
  return{key:'sqbhd',name:'墜落機の防衛',sub:'32人・負け前提',W,H,tmax:1200,big:true,defense:true,ammo:280,nades:2,box:[28,21.8],
    radio:{route,door:'HUTd',at:[125,20],start:8,dur:6,wait:300},lz:[{p:[28,15.6],for:0},{p:[118,13],for:1}],
    rally:[{blk:0,p:[23.5,23.4],dir:[1.25,0],side:[0,.8],front:[28,10],rear:[28,32]},{blk:1,p:[23.5,25],dir:[1.25,0],side:[0,.8],front:[40,20],rear:[28,32]}],
    waves:{start:6,every:4,base:2,grow:1/25,max:70,accT:260,ring:28},
    rooms:{HUT:{name:'通信機の小屋',r:[122,16,128,24],kind:'bunker'},F:{name:'墜落地点の周り',r:[0,0,W,H],open:true,kind:'field'}},halls:[],extra:[],
    doors:{HUTd:{c:[122,20],n:[1,0],to:'HUT',from:'F'}},obst,nodes:[],teams,
    enemies:[{kind:'guard',door:'HUTd'},{kind:'cover',room:'HUT',area:[123,17,127,23]}]}})();
const SQUADS=[makeBlock(4,31),makeBlock(8,59),FACTORY,FIELD,DEFENSE];
LEVELS=LEVELS.concat(SQUADS);
// 妨害・車両・火砲・航空機・船舶の入るステージ（hazards.js）。地形は4人・32人と同じ
// 1回ごとに「状況カード」を1枚引く。カードは歩兵どうしの戦いに、敵・味方それぞれ0〜1つの支援を付けたもの。そこへ天候・地形の重ね（泥濘・有刺鉄線・通信障害・敵の煙幕）を0〜2枚足す
// slots はステージが用意する道（戦車の回る道、装甲車の進む道、水路）
const LAYERS={pool:['mud','wire','jam','smokeScreen'],k:[0,2]};
const HZ4=Object.assign(makeBlock(4,31),{key:'hz4',name:'4人・状況カード',sub:'歩兵どうし／敵の迫撃砲／敵の攻撃機＋天候・地形の重ね',
 hz:{roofed:[1],issue:{at:null},layers:LAYERS,cards:[
  {id:'inf',name:'歩兵どうし',kits:[]},{id:'mortar',name:'敵の迫撃砲',kits:['mortar']},{id:'air',name:'敵の攻撃機',kits:['gunship']}]}});
// 32人（野原60m）：近い距離で起きること
const HZ32=Object.assign(JSON.parse(JSON.stringify(FIELD)),{key:'hz32',name:'32人・状況カード',sub:'歩兵どうし／迫撃砲／装甲車／渡河など＋天候・地形の重ね',
 hz:{layers:LAYERS,cards:[
  {id:'inf',name:'歩兵どうし',kits:[]},
  {id:'mortar',name:'敵の迫撃砲',kits:['mortar']},
  {id:'apc',name:'味方の装甲車に随伴',kits:['apc']},
  {id:'mortarApc',name:'敵の迫撃砲 対 味方の装甲車',kits:['mortar','apc']},
  {id:'river',name:'水路を渡る（敵の哨戒艇）',kits:['boat']}],
  slots:{road:[[27.5,36.6],[27.5,30],[27.5,25.5],[27.5,21.5]],water:[0,29.2,60,31.2],waterPath:[[3,29.8],[57,29.8]]}}});
// 32人（東へ広げた野原）：戦車や攻撃機は遠くから見えて撃ってくる。戦車は150m以上東の開けた土地を回り、隊員は視線を切り、味方の航空支援で止める
const HZ32W=(()=>{const L=Object.assign(JSON.parse(JSON.stringify(FIELD)),{key:'hz32w',name:'32人・広い野原',sub:'遠くの敵の戦車（味方は航空支援）／遠くから進入する攻撃機＋天候・地形の重ね',W:240});
 L.rooms.F2={name:'東の開けた土地',r:[60,19,240,35],open:true,kind:'field'};
 [[78,24,80,25],[96,30,98.5,31],[118,22,120,23.2],[140,28,142.5,29],[160,24,162,25.2],[212,30,214.5,31]].forEach(o=>L.obst.push(o));
 L.hz={layers:LAYERS,cards:[
  {id:'armor',name:'敵の戦車（遠く）対 味方の航空支援',kits:['tankFar','cas']},
  {id:'air',name:'敵の攻撃機（遠くから進入）',kits:['gunshipFar']}],
  slots:{farLoop:[[180,23],[205,23],[205,32],[180,32]]}};return L})();
// 未来の兵器の例（高機動の装甲人型機）。毎晩の調整には入れず、ページと動作確認だけで使う
const HZX32=Object.assign(JSON.parse(JSON.stringify(FIELD)),{key:'hzx32',name:'32人・高機動の装甲人型機',sub:'未来の兵器の例：跳んで避け、間合いを取って撃つ機体',
 hz:{fixed:['mech'],layers:LAYERS,cards:[{id:'mech',name:'高機動の装甲人型機',kits:[]},{id:'mechCas',name:'高機動の装甲人型機 対 味方の航空支援',kits:['cas']}],slots:{armorLoop:[[23,25],[31,25],[31,30],[23,30]]}}});
LEVELS=LEVELS.concat([HZ4,HZ32,HZ32W,HZX32]);
// ---------- ランダム配置（神宮さんの仕様 2026-12-22）：お題はそのまま、毎回位置関係を作り直す ----------
// 小さいステージ・4人・8人：部屋と敵の数は同じで、向き（左右・上下）・ドアの位置・家具・敵の位置を作り直す
// 16人・32人：建物・塹壕・部屋数・敵の数も含めてランダムに作る。入る順番は近い部屋からその場で決める
var RANDMAP=(function(){
 const rng=s=>{let r=(Math.floor(s)%2147483646)+1;return()=>(r=(r*16807)%2147483647)/2147483647};
 const cl=o=>JSON.parse(JSON.stringify(o));
 const inR=(r,p,m)=>p[0]>r[0]+(m||0)&&p[0]<r[2]-(m||0)&&p[1]>r[1]+(m||0)&&p[1]<r[3]-(m||0);
 const ovl=(a,b,m)=>a[0]<b[2]+m&&a[2]>b[0]-m&&a[1]<b[3]+m&&a[3]>b[1]-m;
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const pick=(R,a)=>a[Math.floor(R()*a.length)%a.length];
 const GP=.45;
 // ---- 鏡写し（左右・上下）。座標・向き・ドアの法線・敵の向きをまとめて写す
 function mirror(L,fx,fy){if(!fx&&!fy)return L;const W=L.W,H=L.H,X=x=>fx?W-x:x,Y=y=>fy?H-y:y,P=p=>p&&[X(p[0]),Y(p[1])],V=v=>v&&[fx?-v[0]:v[0],fy?-v[1]:v[1]],
   Rc=r=>r&&[Math.min(X(r[0]),X(r[2])),Math.min(Y(r[1]),Y(r[3])),Math.max(X(r[0]),X(r[2])),Math.max(Y(r[1]),Y(r[3]))],
   A=a=>{let x=Math.cos(a),y=Math.sin(a);if(fx)x=-x;if(fy)y=-y;return Math.atan2(y,x)},flip=fx!==fy,post=q=>q&&Object.assign({},q,{p:P(q.p),look:P(q.look)});
  for(const R of Object.values(L.rooms))R.r=Rc(R.r);
  L.halls=(L.halls||[]).map(Rc);L.extra=(L.extra||[]).map(s=>s.map(P));L.obst=(L.obst||[]).map(Rc);
  for(const d of Object.values(L.doors)){d.c=P(d.c);d.n=V(d.n);if(d.watch)d.watch=P(d.watch)}
  for(const T of L.teams){T.spawn=T.spawn.map(P);if(T.posts)T.posts=T.posts.map(post);T.plan=T.plan.map(x=>typeof x==='string'?x:Object.assign({},x,x.pts?{pts:x.pts.map(P)}:{},x.look?{look:P(x.look)}:{},x.posts?{posts:x.posts.map(post)}:{}))}
  for(const E of L.enemies){if(E.area)E.area=Rc(E.area);if(E.hide)E.hide=P(E.hide);if(E.loop)E.loop=E.loop.map(P);if(E.pos)E.pos=P(E.pos);if(E.face!=null)E.face=A(E.face);if(typeof E.side==='number'&&flip)E.side=-E.side;
   if(E.flank){E.flank=Object.assign({},E.flank);if(E.flank.path)E.flank.path=E.flank.path.map(P);if(E.flank.look)E.flank.look=P(E.flank.look);if(E.flank.to)E.flank.to=P(E.flank.to)}}
  if(L.nodes)L.nodes=L.nodes.map(P);
  if(L.rally)L.rally=L.rally.map(r=>Object.assign({},r,{p:P(r.p),dir:V(r.dir),side:V(r.side),front:P(r.front),rear:P(r.rear)}));
  if(L.reinf)L.reinf=L.reinf.map(r=>Object.assign({},r,{pos:P(r.pos),toward:P(r.toward)}));
  if(L.chain){L.chain=Object.assign({},L.chain,{start:P(L.chain.start)});if(L.chain.posts)L.chain.posts=L.chain.posts.map(o=>{const n={};for(const k in o)n[k]=post(o[k]);return n})}
  return L}
 // ---- どの場所か（閉じた部屋→開けた場所→通路）
 function areaAt(L,p){for(const k in L.rooms)if(!L.rooms[k].open&&inR(L.rooms[k].r,p,0))return k;for(const k in L.rooms)if(L.rooms[k].open&&inR(L.rooms[k].r,p,0))return k;if((L.halls||[]).some(h=>inR(h,p,0)))return'hall';return null}
 const outside=(L,a)=>a==='hall'||a&&L.rooms[a]&&L.rooms[a].open;
 const inObst=(L,p,m)=>L.obst.some(o=>inR([o[0]-m,o[1]-m,o[2]+m,o[3]+m],p,0));
 // ---- ドアを壁ぞいにずらす（部屋の角・他のドア・家具から離す）
 function slideDoors(L,R){for(const id of Object.keys(L.doors)){const d=L.doors[id],Rm=L.rooms[d.to];if(!Rm||Rm.open)continue;const g=d.gap||GP,m=g+.75,hz=Math.abs(d.n[1])>.5,r=Rm.r;
   let lo=hz?r[0]+m:r[1]+m,hi=hz?r[2]-m:r[3]-m;const F=L.rooms[d.from];if(F&&!F.open){lo=Math.max(lo,(hz?F.r[0]:F.r[1])+m);hi=Math.min(hi,(hz?F.r[2]:F.r[3])-m)}
   if(hi-lo<.3)continue;for(let t=0;t<30;t++){const v=lo+R()*(hi-lo),c=hz?[v,d.c[1]]:[d.c[0],v],pin=[c[0]+d.n[0]*.5,c[1]+d.n[1]*.5],pout=[c[0]-d.n[0]*.6,c[1]-d.n[1]*.6];
    const ai=areaAt(L,pin),ao=areaAt(L,pout);if(ai!==d.to)continue;if(d.from==='hall'?!outside(L,ao):ao!==d.from)continue;
    if(Object.values(L.doors).some(e=>e!==d&&dist(e.c,c)<(e.gap||GP)+g+1.3))continue;if(inObst(L,pin,.55)||inObst(L,pout,.55))continue;d.c=c;break}}}
 // ---- 家具を置き直す（壁ぎわの家具は壁ぎわへ、柱は部屋の中ほどへ。ドアの前はふさがない）
 function placeObst(L,R,o,Rm,others,doors){const r=Rm.r,w=o[2]-o[0],h=o[3]-o[1],touch=Math.abs(o[0]-r[0])<.06||Math.abs(o[2]-r[2])<.06||Math.abs(o[1]-r[1])<.06||Math.abs(o[3]-r[3])<.06;
  for(let t=0;t<50;t++){let a,b,ww=w,hh=h;if(touch){const s=Math.floor(R()*4);if((s<2)!==(w>=h)){ww=h;hh=w}
     if(s===0){a=r[0]+R()*(r[2]-r[0]-ww);b=r[1]}else if(s===1){a=r[0]+R()*(r[2]-r[0]-ww);b=r[3]-hh}else if(s===2){a=r[0];b=r[1]+R()*(r[3]-r[1]-hh)}else{a=r[2]-ww;b=r[1]+R()*(r[3]-r[1]-hh)}}
    else{const sx=r[2]-r[0]-3-ww,sy=r[3]-r[1]-3-hh;if(sx<0||sy<0)return o;a=r[0]+1.5+R()*sx;b=r[1]+1.5+R()*sy}
    const q=[a,b,a+ww,b+hh];if(q[0]<r[0]-1e-9||q[2]>r[2]+1e-9||q[1]<r[1]-1e-9||q[3]>r[3]+1e-9)continue;
    if(doors.some(d=>dist(d.c,[Math.max(q[0],Math.min(d.c[0],q[2])),Math.max(q[1],Math.min(d.c[1],q[3]))])<1.6))continue;
    if(others.some(x=>ovl(x,q,touch?.9:1.4)))continue;return q}return o}
 function moveObst(L,R){const ids=Object.keys(L.rooms).filter(k=>!L.rooms[k].open),cur=L.obst.slice();
  for(let i=0;i<cur.length;i++){const o=cur[i],c=[(o[0]+o[2])/2,(o[1]+o[3])/2],k=ids.find(k=>inR(L.rooms[k].r,c,0));if(!k)continue;
   const doors=Object.values(L.doors).filter(d=>d.to===k||d.from===k);cur[i]=placeObst(L,R,o,L.rooms[k],cur.filter((x,j)=>j!==i),doors)}L.obst=cur}
 // ---- 部屋の中の敵の位置を作り直す（待ち伏せの範囲・隠れ場所・巡回・見張り）
 function spot(L,r,R,m){for(let t=0;t<40;t++){const p=[r[0]+m+R()*Math.max(0,r[2]-r[0]-2*m),r[1]+m+R()*Math.max(0,r[3]-r[1]-2*m)];if(!inObst(L,p,.5))return p}return[(r[0]+r[2])/2,(r[1]+r[3])/2]}
 function hideSpot(L,k,R){const r=L.rooms[k].r,doors=Object.values(L.doors).filter(d=>d.to===k||d.from===k),m=.55,C=[[r[0]+m,r[1]+m],[r[2]-m,r[1]+m],[r[0]+m,r[3]-m],[r[2]-m,r[3]-m]].filter(p=>!inObst(L,p,.35)&&doors.every(d=>dist(d.c,p)>2.4));
  for(const o of L.obst){const c=[(o[0]+o[2])/2,(o[1]+o[3])/2];if(!inR(r,c,0))continue;for(const p of[[o[0]-.5,c[1]],[o[2]+.5,c[1]],[c[0],o[1]-.5],[c[0],o[3]+.5]])if(inR(r,p,.4)&&!inObst(L,p,.3)&&doors.every(d=>dist(d.c,p)>2.4))C.push(p)}
  return C.length?pick(R,C):spot(L,r,R,.6)}
 const segOk=(L,q)=>{for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length];if(q.length<3&&i===1)break;for(let u=1;u<10;u++){const p=[a[0]+(b[0]-a[0])*u/10,a[1]+(b[1]-a[1])*u/10];if(inObst(L,p,.4))return false}}return true};
 function loopIn(L,r,R,n){for(let t=0;t<40;t++){if(n>=4){const i=.9+R()*.9,j=.9+R()*.9;if(r[2]-r[0]-2*i<1.2||r[3]-r[1]-2*j<1.2)continue;const q=[[r[0]+i,r[1]+j],[r[2]-i,r[1]+j],[r[2]-i,r[3]-j],[r[0]+i,r[3]-j]];if(q.every(p=>!inObst(L,p,.45))&&segOk(L,q))return q}
   else{const W=r[2]-r[0],H=r[3]-r[1],a=.8+R()*.8,b=.8+R()*.8;const q=W>=H?[[r[0]+a+R()*W*.2,(r[1]+r[3])/2],[r[2]-b-R()*W*.2,(r[1]+r[3])/2]]:[[(r[0]+r[2])/2,r[1]+a+R()*H*.2],[(r[0]+r[2])/2,r[3]-b-R()*H*.2]];if(q.every(p=>!inObst(L,p,.45))&&segOk(L,q))return q}}return null}
 function respawnEnemies(L,R){for(const E of L.enemies){const Rm=L.rooms[E.room];if(!Rm||Rm.open)continue;const r=Rm.r,W=r[2]-r[0],H=r[3]-r[1];
   if(E.area){const aw=Math.max(1.8,W*(.4+R()*.35)),ah=Math.max(1.8,H*(.4+R()*.35)),x=r[0]+.6+R()*Math.max(0,W-1.2-aw),y=r[1]+.6+R()*Math.max(0,H-1.2-ah);E.area=[x,y,Math.min(r[2]-.6,x+aw),Math.min(r[3]-.6,y+ah)]}
   if(E.hide)E.hide=hideSpot(L,E.room,R);
   if(E.loop){const q=loopIn(L,r,R,E.loop.length);if(q)E.loop=q;else if(!segOk(L,E.loop)){E.kind='cover';delete E.loop;delete E.flank}}
   if(E.pos)E.pos=spot(L,r,R,.8)}}
 // ---- 入る順番：通路（と開けた場所）から、まだ入っていない部屋のドアのうち近いものから
 function order(L,start,only){const vis=new Set(['hall']);for(const k in L.rooms)if(L.rooms[k].open)vis.add(k);const want=k=>!L.rooms[k].open&&(!only||only.has(k));const out=[];let pos=start;
  for(;;){let best=null,bd=1e9;for(const id in L.doors){const d=L.doors[id];if(!vis.has(d.from)||vis.has(d.to)||!want(d.to))continue;const k=dist(pos,d.c);if(k<bd){bd=k;best=id}}
   if(!best)break;const d=L.doors[best];out.push(best);vis.add(d.to);pos=d.c}return out}
 // 回り込む敵は、隊員が最初に入ったドアの外へ向かう
 function retarget(L,first){const d=L.doors[first];if(!d)return;for(const E of L.enemies)if(E.flank&&E.flank.door&&E.flank.door!==first){E.flank=Object.assign({},E.flank);delete E.flank.path;E.flank.to=[d.c[0]-d.n[0]*1.1,d.c[1]-d.n[1]*1.1];E.flank.look=d.c.slice()}}
 // ---- 小さいステージ・4人・8人（部屋と敵の数はそのまま）
 function reshape(base,R,make){const L=make?make(R):cl(base);L.key=base.key;L.name=base.name;mirror(L,R()<.5,R()<.5);
  if(!L.chain){slideDoors(L,R);moveObst(L,R);respawnEnemies(L,R)}
  const clear=L.teams.filter(T=>T.role!=='security');
  if(clear.length&&!L.chain){const sp=clear[0].spawn[0],ord=order(L,sp),n=clear.map(T=>T.plan.filter(x=>typeof x==='string'||x.door).length||0),tot=n.reduce((a,b)=>a+b,0);
   if(ord.length){let k=0;clear.forEach((T,i)=>{const c=i===clear.length-1?ord.length-k:Math.round(ord.length*(n[i]/(tot||1)));T.plan=ord.slice(k,k+c);k+=c});retarget(L,ord[0])}}
  L.sub=(base.sub||'')+'・ランダム配置';L.random=true;return L}
 // ---- 16人・32人：建物・塹壕・部屋数・敵の数もランダム
 function district(base,R,theme){const fac=theme==='factory',W=base.W,H=base.H,people=fac?16:32,P=people/2,NC=people/4,openId=fac?'YD':'F1';
  for(let attempt=0;attempt<30;attempt++){
  const L={key:base.key,name:base.name,W,H,big:true,tmax:base.tmax,rooms:{},halls:[],extra:[],doors:{},obst:[],nodes:[],teams:[],enemies:[],rally:[],reinf:[],random:true};
  const street=fac?[0,0,4,H]:[0,H-3,W,H],openR=fac?[4,0,W,H]:[0,0,W,H-3];L.halls.push(street);
  L.rooms[openId]=fac?{name:'資材置き場',r:openR,open:true,kind:'yard'}:{name:'野原',r:openR,open:true,kind:'field'};
  const zone=fac?[9,1,W-1.2,H-1]:[1.2,1,W-1.2,H-3-8],built=[],bld=[];let nr=0,nd=0;
  const room=(r,name,kind)=>{const id=(kind==='trench'?'T':'R')+(++nr);L.rooms[id]=Object.assign({name,r},kind?{kind}:{});return id};
  const door=(c,n,to,from,o)=>{const id='D'+(++nd);L.doors[id]=Object.assign({c,n,to,from},o||{});return id};
  const free=(r,m)=>r[2]<=zone[2]&&r[3]<=zone[3]&&r[0]>=zone[0]&&r[1]>=zone[1]&&built.every(b=>!ovl(b,r,m));
  // 一列に並んだ部屋の建物（事務所・廃屋・制御室・倉庫）。入口から奥へ向かって内側のドアを向ける
  function building(kind){const spec={office:{n:[2,3],w:[5,7],h:[4.5,6],name:'事務所'},house:{n:[1,2],w:[4.5,6.5],h:[4,5.5],name:'廃屋'},control:{n:[1,1],w:[7,10],h:[5,7],name:'制御室'},warehouse:{n:[1,1],w:[9,14],h:[7,10],name:'倉庫'},bunker:{n:[1,1],w:[6.5,9],h:[5,6.5],name:'掩蔽壕'}}[kind];
   for(let t=0;t<150;t++){const n=spec.n[0]+Math.floor(R()*(spec.n[1]-spec.n[0]+1)),h=spec.h[0]+R()*(spec.h[1]-spec.h[0]),ws=[];for(let i=0;i<n;i++)ws.push(spec.w[0]+R()*(spec.w[1]-spec.w[0]));const tw=ws.reduce((a,b)=>a+b,0);
    const x=zone[0]+R()*(zone[2]-zone[0]-tw),y=zone[1]+R()*(zone[3]-zone[1]-h),box=[x,y,x+tw,y+h];if(!free(box,2.6))continue;built.push(box);
    const rs=[];let cx=x;for(let i=0;i<n;i++){rs.push([cx,y,cx+ws[i],y+h]);cx+=ws[i]}
    const ids=rs.map((r,i)=>room(r,spec.name+(n>1?(i+1):''),kind==='bunker'?'bunker':null));
    // 入口：通りに近い壁（16人は西、32人は南）を優先
    const cand=[];rs.forEach((r,i)=>{const sides=[];if(i===0)sides.push('w');if(i===n-1)sides.push('e');sides.push('n','s');for(const s of sides){const big=kind==='warehouse';
       const g=big?.8:GP,m=g+.9,c=s==='w'?[r[0],r[1]+m+R()*(r[3]-r[1]-2*m)]:s==='e'?[r[2],r[1]+m+R()*(r[3]-r[1]-2*m)]:s==='n'?[r[0]+m+R()*(r[2]-r[0]-2*m),r[1]]:[r[0]+m+R()*(r[2]-r[0]-2*m),r[3]],nn=s==='w'?[1,0]:s==='e'?[-1,0]:s==='n'?[0,1]:[0,-1];
       const out=[c[0]-nn[0]*1.2,c[1]-nn[1]*1.2];if(!inR(openR,out,.4))continue;const k=fac?(out[0]-street[2])+Math.abs(out[1]-H/2)*.25:(street[1]-out[1])+Math.abs(out[0]-W/2)*.15;cand.push({i,c,n:nn,k:k+R()*6,g,big})}});
    if(!cand.length){built.pop();for(const id of ids)delete L.rooms[id];continue}
    cand.sort((a,b)=>a.k-b.k);const E=cand[0],eid=door(E.c,E.n,ids[E.i],openId,E.big?{gap:.8,leaf:false}:{});
    for(let i=0;i+1<n;i++){const a=rs[i],m=GP+.9,c=[a[2],a[1]+m+R()*(a[3]-a[1]-2*m)],toR=i+1<=E.i?i:i+1,fromR=toR===i?i+1:i;door(c,toR===i+1?[1,0]:[-1,0],ids[toR],ids[fromR])}
    let alt=null;if(R()<.45){const o=cand.slice(1).find(q=>(q.i!==E.i||Math.abs(q.n[0])!==Math.abs(E.n[0]))&&dist(q.c,E.c)>3);if(o)alt=door(o.c,o.n,ids[o.i],openId,o.big?{gap:.8,leaf:false}:{})}
    bld.push({kind,ids,rs,entry:eid,alt});return true}return false}
  // 塹壕：東へ折れ曲がりながら続く。入口は野原側（南）に開き、継ぎ目は入口から奥へ向く
  function trench(){for(let t=0;t<60;t++){const segs=2+Math.floor(R()*3),w=1.4,rs=[];let x=zone[0]+R()*(zone[2]-zone[0])*.35,y=zone[1]+3+R()*(zone[3]-zone[1]-6),ok=true;
    for(let s=0;s<segs;s++){if(s%2===0){const len=7+R()*8;rs.push([x,y,x+len,y+w]);x+=len}else{const up=R()<.5,len=5+R()*6,y2=up?y-len:y+len;if(y2<zone[1]+1||y2>zone[3]-2){ok=false;break}rs.push([x,Math.min(y,y2),x+w,Math.max(y,y2)+w]);y=y2;x+=w}}
    if(!ok||rs.some(r=>r[2]>zone[2]))continue;let bunk=null;if(R()<.55){const bw=6.5+R()*2,bh=5+R()*1.2,b=[x,y+w/2-bh/2,x+bw,y+w/2+bh/2];if(b[2]<zone[2]&&b[1]>zone[1]&&b[3]<zone[3])bunk=b}
    const all=bunk?rs.concat([bunk]):rs,box=[Math.min(...all.map(r=>r[0])),Math.min(...all.map(r=>r[1])),Math.max(...all.map(r=>r[2])),Math.max(...all.map(r=>r[3]))];
    if(built.some(b=>all.some(r=>ovl(b,r,3))))continue;all.forEach(r=>built.push(r));
    const ids=rs.map((r,i)=>room(r,'塹壕'+(i+1),'trench')),hseg=rs.map((r,i)=>i).filter(i=>i%2===0);
    const parts=rs.length>=3?[[0,Math.ceil(rs.length/2)],[Math.ceil(rs.length/2),rs.length]]:[[0,rs.length]],objs=[];
    for(const[p0,p1]of parts){const hs=hseg.filter(i=>i>=p0&&i<p1),ei=pick(R,hs.length?hs:[p0]),r=rs[ei],c=[r[0]+1.2+R()*(r[2]-r[0]-2.4),r[3]],eid=door(c,[0,-1],ids[ei],openId,{gap:.7,leaf:false});
     for(let i=p0;i+1<p1;i++){const a=rs[i],b=rs[i+1],hz=i%2===0,c=hz?[a[2],a[1]+w/2]:[b[0],b[1]+w/2];const jc=hz?[a[2],(Math.max(a[1],b[1])+Math.min(a[3],b[3]))/2]:[b[0],(Math.max(a[1],b[1])+Math.min(a[3],b[3]))/2];
      const fwd=i+1>ei;door(jc,fwd?[1,0]:[-1,0],ids[fwd?i+1:i],ids[fwd?i:i+1],{gap:.7,leaf:false})}
     objs.push({entry:eid,set:ids.slice(p0,p1)})}
    if(parts.length>1){const i=parts[0][1]-1,a=rs[i],b=rs[i+1],jc=[i%2===0?a[2]:b[0],(Math.max(a[1],b[1])+Math.min(a[3],b[3]))/2];door(jc,[1,0],ids[i+1],ids[i],{gap:.7,leaf:false})}
    if(bunk){const bid=room(bunk,'掩蔽壕','bunker');door([bunk[0],y+w/2],[1,0],bid,ids[ids.length-1]);objs[objs.length-1].set.push(bid)}
    for(const o of objs)bld.push({kind:'trench',ids:o.set,entry:o.entry});return true}return false}
  if(fac){building('warehouse');building('control');const k=1+Math.floor(R()*3);for(let i=0;i<k;i++)building(R()<.6?'office':'house')}
  else{const k=1+Math.floor(R()*2);for(let i=0;i<k;i++)trench();const h=2+Math.floor(R()*3);for(let i=0;i<h;i++)building('house');if(R()<.4)building('bunker')}
  if(bld.length<2)continue;
  // 家具（壁ぎわ）と、開けた場所の遮蔽物
  for(const b of bld){if(b.kind==='trench')continue;for(const id of b.ids){const Rm=L.rooms[id],doors=Object.values(L.doors).filter(d=>d.to===id||d.from===id),k=b.kind==='warehouse'?3+Math.floor(R()*3):Math.floor(R()*2.2);
    for(let i=0;i<k;i++){const big=b.kind==='warehouse',o0=big?[0,0,1.6+R()*1.4,1.6+R()*1.4]:[0,0,1.2+R()*1.2,.6+R()*.3],t=big?[Rm.r[0]+3,Rm.r[1]+3,Rm.r[0]+3+o0[2],Rm.r[1]+3+o0[3]]:[Rm.r[0],Rm.r[1],Rm.r[0]+o0[2],Rm.r[1]+o0[3]],q=placeObst(L,R,t,Rm,L.obst.slice(),doors);if(q!==t)L.obst.push(q)}}}
  const nc=fac?8+Math.floor(R()*6):10+Math.floor(R()*6),exDoors=Object.values(L.doors).filter(d=>d.from===openId);
  for(let i=0,t=0;i<nc&&t<400;t++){const w=fac?1.5+R()*1.5:1.5+R()*1.2,h=fac?1.5+R()*1.5:.8+R()*.5,x=openR[0]+1+R()*(openR[2]-openR[0]-2-w),y=openR[1]+1+R()*(openR[3]-openR[1]-2.5-h),q=[x,y,x+w,y+h];
   if(built.some(b=>ovl(b,q,1.8))||L.obst.some(o=>ovl(o,q,1.8))||ovl(q,street,2.2)||exDoors.some(d=>dist(d.c,[x+w/2,y+h/2])<3.5))continue;L.obst.push(q);i++}
  // 敵：部屋ごとに入口の見張り・待ち伏せ・巡回、塹壕と開けた場所に歩哨
  const toward=fac?Math.PI:Math.PI/2;
  for(const b of bld){for(const id of b.ids){const Rm=L.rooms[id],r=Rm.r,into=Object.values(L.doors).filter(d=>d.to===id);let n=0;
    if(Rm.kind==='trench'){if(R()<.6){const hz=r[2]-r[0]>r[3]-r[1],p=hz?[r[0]+1+R()*(r[2]-r[0]-2),(r[1]+r[3])/2]:[(r[0]+r[2])/2,r[1]+1+R()*(r[3]-r[1]-2)];L.enemies.push({kind:'post',room:id,pos:p,face:hz?(R()<.5?0:Math.PI):(R()<.5?Math.PI/2:-Math.PI/2),label:'塹壕の見張り'})}continue}
    if(into.length&&R()<.75){L.enemies.push({kind:'guard',door:into[0].id||Object.keys(L.doors).find(k=>L.doors[k]===into[0])});n++}
    const k=R(),big=b.kind==='warehouse';
    if(k<.45||big){L.enemies.push(Object.assign({kind:'cover',room:id},R()<.4?{hide:hideSpot(L,id,R)}:{}));n++}
    if(k>=.45&&k<.88||big){const q=loopIn(L,r,R,4);if(q){const e={kind:'patrol',room:id,loop:q};if(b.alt&&L.doors[b.alt].to===id){const d=L.doors[b.entry];e.flank={door:b.alt,p:.35,to:[d.c[0]-d.n[0]*1.1,d.c[1]-d.n[1]*1.1],look:d.c.slice()}}L.enemies.push(e);n++}}
    if(!n)L.enemies.push({kind:'cover',room:id})}}
  const ns=fac?2+Math.floor(R()*3):3+Math.floor(R()*3);for(let i=0,t=0;i<ns&&t<200;t++){const b=pick(R,bld),bx=L.rooms[b.ids[0]].r,p=fac?[bx[0]-2-R()*5,bx[1]+R()*(bx[3]-bx[1])]:[bx[0]+R()*(bx[2]-bx[0]),bx[3]+2+R()*5];
   if(!inR(openR,p,1)||inObst(L,p,.6)||built.some(q=>inR(q,p,-.8)))continue;L.enemies.push({kind:'post',room:openId,pos:p,face:toward+(R()-.5)*.6,label:'歩哨'});i++}
  const np=1+Math.floor(R()*2);for(let i=0,t=0;i<np&&t<200;t++){const b=pick(R,bld),bb=b.ids.map(id=>L.rooms[id].r),e=1.8+R()*1.5,x=Math.min(...bb.map(r=>r[0]))-e,y=Math.min(...bb.map(r=>r[1]))-e,x2=Math.max(...bb.map(r=>r[2]))+e,y2=Math.max(...bb.map(r=>r[3]))+e,q=[[x,y],[x2,y],[x2,y2],[x,y2]];// 開けた場所の巡回は建物の周りを回る
   if(q.some(p=>!inR(openR,p,.6)))continue;
   if(q.some(p=>inObst(L,p,.6)||built.some(b=>inR(b,p,-1))))continue;let blocked=false;for(let s=0;s<4&&!blocked;s++){const a=q[s],c=q[(s+1)%4];for(let u=0;u<=10;u++){const p=[a[0]+(c[0]-a[0])*u/10,a[1]+(c[1]-a[1])*u/10];if(inObst(L,p,.4)||built.some(b=>inR(b,p,-.8))){blocked=true;break}}}if(blocked)continue;L.enemies.push({kind:'patrol',room:openId,loop:q});i++}
  const nw=1+Math.floor(R()*2);for(let i=0;i<nw;i++){const p=fac?[W-.8,2+R()*(H-4)]:(R()<.5?[.8+(R()<.5?0:W-1.6),4+R()*(H-14)]:[3+R()*(W-6),.8]);const tb=pick(R,bld),td=L.doors[tb.entry];L.reinf.push({at:25+Math.floor(R()*20),n:2+Math.floor(R()*3),pos:p,from:fac?'東の端':'野原の端',toward:[td.c[0]-td.n[0]*3,td.c[1]-td.n[1]*3]})}// 援軍はどこかの建物の入口へ向かう
  // 隊員：通りに2人ずつ並び、4人1組（チェーン）ごとに近い建物・塹壕を受け持つ。余った組は開けた場所を見張る
  const sp=i=>fac?[[1.1,1.4+i*3.4],[2.3,1.4+i*3.4]]:[[1.5+i*3.6,H-1.5],[2.5+i*3.6,H-1.5]];
  const axis=p=>fac?p[1]:p[0],chains=[];for(let c=0;c<NC;c++)chains.push({c,at:axis(sp(c*2)[0]),objs:[]});
  const objs=bld.map(b=>({b,at:axis(L.doors[b.entry].c)})).sort((a,b)=>a.at-b.at);
  if(objs.length<=NC){const used=new Set();for(const o of objs){let best=null,bd=1e9;for(const ch of chains){if(used.has(ch))continue;const k=Math.abs(ch.at-o.at);if(k<bd){bd=k;best=ch}}used.add(best);best.objs.push(o)}}
  else{objs.forEach((o,i)=>chains[Math.min(NC-1,Math.floor(i*NC/objs.length))].objs.push(o))}
  const approach=d=>{let p=[d.c[0]-d.n[0]*2.6,d.c[1]-d.n[1]*2.6];for(let t=0;t<12&&inObst(L,p,.5);t++)p=[p[0]+(R()-.5)*1.5,p[1]+(R()-.5)*1.5];return p};
  for(const ch of chains){const plan=[];ch.objs.sort((a,b)=>Math.abs(a.at-ch.at)-Math.abs(b.at-ch.at));
    for(const o of ch.objs){const d=L.doors[o.b.entry];plan.push({bound:openId,pts:[approach(d)],look:d.c.slice()});const set=new Set(o.b.ids);plan.push(...order(L,approach(d),set))}
    if(!ch.objs.length){const s=sp(ch.c*2)[0],tgt=objs.length?objs.reduce((a,b)=>Math.abs(a.at-ch.at)<Math.abs(b.at-ch.at)?a:b):null,look=tgt?L.doors[tgt.b.entry].c.slice():[W/2,H/2],ps=[];
     for(const off of[-1.4,1.4]){let p=fac?[s[0]+9+R()*5,s[1]+off]:[s[0]+off,s[1]-9-R()*5];for(let t=0;t<12&&(inObst(L,p,.5)||built.some(b=>inR(b,p,-1)));t++)p=[p[0]+(R()-.5)*2,p[1]+(R()-.5)*2];ps.push({p,look})}plan.push({posts:ps})}
    const A=sp(ch.c*2),B=sp(ch.c*2+1),cen=[(A[0][0]+B[1][0])/2,(A[0][1]+B[1][1])/2];
    L.teams.push({spawn:A,plan,blk:ch.c,names:[(ch.c*2+1)+'α',(ch.c*2+1)+'β']},{spawn:B,plan:[],blk:ch.c,names:[(ch.c*2+2)+'α',(ch.c*2+2)+'β']});
    const fr=ch.objs.length?approach(L.doors[ch.objs[0].b.entry]):[W/2,H/2];
    L.rally.push(fac?{blk:ch.c,p:[5.2,cen[1]],dir:[0,1.3],side:[.8,0],front:fr,rear:[1.6,H]}:{blk:ch.c,p:[cen[0],H-4.4],dir:[1.4,0],side:[0,.8],front:fr,rear:[cen[0],H]})}
  const nR=Object.values(L.rooms).filter(x=>!x.open).length,nE=L.enemies.length+L.reinf.reduce((a,r)=>a+r.n,0);
  L.tmax=Math.max(base.tmax,100+nR*14+nE*2);L.sub=(fac?'工場地帯':'野原と塹壕')+'・ランダム（'+nR+'部屋・敵'+nE+'人）';
  return mirror(L,!fac&&R()<.5,fac&&R()<.5)}
  return cl(base)}
 function make(base0,seed){const R=rng(seed),base=base0.__src?JSON.parse(base0.__src):cl(base0);if(base.gen==='factory'||base.gen==='field')return district(base,R,base.gen);if(base.gen==='block')return reshape(base,R,R2=>LEVELS.makeBlock(base.people,1+Math.floor(R2()*2147483000)));return reshape(base,R)}
 return{make,mirror,order}})();
LEVELS.makeBlock=makeBlock;
// ランダム配置にするステージ（比べる用・状況カード・防衛訓練は固定のまま）
// 敵の倍率（神宮さんの指示 2026-12-22）：味方の人数に対する敵の合計（最初の配置＋増援）。作戦成功率が50%前後になるよう段階的に上げて決めた
/* 持ち場の対戦（毎晩の位置取りの課題 2026-12-23）：小屋1軒の形で、守る2人と攻める敵2人。毎回の配置は engine の drillInit が決める */
{const H=LEVELS.find(l=>l.key==='house');if(H){const D=JSON.parse(JSON.stringify(H.__src?JSON.parse(H.__src):H));delete D.make;delete D.gen;delete D.__src;Object.assign(D,{key:'drill',name:'持ち場の対戦',sub:'守る2人・攻める2人',drill:true,hidden:true,tmax:30,drillEn:4,enemies:[],teams:[{spawn:[[6,3],[7,3]],plan:[]}],ratio:0,ratioHard:0});LEVELS.push(D)}}
const RATIO={house:3,row3:5.25,tee:4,side:4,hall:3.5,chain4:4.25,sq4:2.75,sq8:4.5,sq16:2.7,sq32:2.5};
/* 高難度（神宮さんの指示 2026-12-23）：撤退を入れる前、12/22までの敵の数。通常の倍率は撤退を成功に数えずに成功率50%前後へ下げた */
const RATIO_HARD={house:3,row3:6,tee:4,side:4,hall:3.5,chain4:4.75,sq4:3.75,sq8:5.25,sq16:3.2,sq32:2.8};
for(const L of LEVELS){if(RATIO[L.key])L.ratio=RATIO[L.key];if(RATIO_HARD[L.key])L.ratioHard=RATIO_HARD[L.key];if(['house','row3','tee','side','hall','chain4'].includes(L.key))L.gen='shape';if(L.key==='sq4'||L.key==='sq8'){L.gen='block';L.people=+L.key.slice(2)}if(L.key==='sq16')L.gen='factory';if(L.key==='sq32')L.gen='field';
 if(L.gen){L.__src=JSON.stringify(L);L.make=seed=>RANDMAP.make(L,seed)}}
if(typeof module!=='undefined')module.exports=LEVELS;
