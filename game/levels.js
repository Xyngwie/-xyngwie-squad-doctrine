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
if(typeof module!=='undefined')module.exports=LEVELS;
