// 環境の仕掛けを使う判断（窓口の案、1.3.0 の候補）。
// 敵が多すぎる・弾が少ないなど「押されている」ときに、銃のかわりに周りの物（爆弾・落とせる物・爆発する物）を使うかを決める。
// ゲームごとの物の名前や見た目には頼らず、「効果範囲」と「使い方（撃つ・投げる・近づいて使う）」だけで表す。
// ゲーム本体（engine.js）には触れない。外のゲームが毎コマ（または数コマごと）に decide() を呼び、返った判断を自分の決まりで実行する。
(function(root,factory){if(typeof module!=='undefined'&&module.exports)module.exports=factory();else root.EnvTactics=factory()})(typeof self!=='undefined'?self:this,function(){
'use strict';
const VERSION='0.1.0';
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const VERB={shoot:'撃って',throw:'投げて',use:'使って'};
const DEFAULT={
  near:12,            // 押されているかを数える距離（m）
  pressure:4,         // この数より多くの敵が近いと「押されている」（隊員1人あたり2体でも数える）
  minHit:3,           // 巻き込む敵がこの数以上のときだけ使う
  minHitLow:2,        // 弾が少ないときは2体からでも使う
  lowAmmo:15,         // 予備の弾がこれより少ないと「弾が少ない」
  safety:1.0,         // 味方を効果範囲からこれだけ離す（m）
  shootRange:20,throwRange:12,useRange:1.5,
  memberCool:3,       // 同じ隊員が続けて使わない間（秒）
  cool:1.2            // 分隊全体で続けて使わない間（秒）
};
function create(opt){const C=Object.assign({},DEFAULT,opt||{});let lastT=-1e9;const lastBy={};
  // 敵の固まりの真ん中（投げる物の行き先）を、敵1体ずつを中心に数えて探す
  function clusters(enemies,r){const out=[];for(const e of enemies){const near=enemies.filter(o=>dist(o.pos,e.pos)<=r);if(near.length<2)continue;const c=[0,0];for(const o of near){c[0]+=o.pos[0];c[1]+=o.pos[1]}c[0]/=near.length;c[1]/=near.length;out.push(c)}return out}
  /* 入力：
     t        今の秒
     members  [{id, name, pos, alive, canFire, carry:{kind:数}}]   決める隊員（AI）
     friends  [{pos, name}]                                         巻き込んではいけない味方（プレイヤーも入れる）
     enemies  [{id, pos, alive}]
     devices  [{id, label, pos, radius, use:'shoot'|'use', ready}]  地図にある物（車・シャンデリア・外階段など）
     carried  {kind:{label, radius, use:'throw'}}                    隊員が持っている物（爆弾など）
     ammo     予備の弾の数（なければ省略）
     los(a,b) 見通せるか（壁を抜けないか）を返す関数
     返り値：[{memberId, member, deviceId|null, carried|null, label, use, at, radius, hits, why}]（1回に1つまで） */
  function decide(s){const E=s.enemies.filter(e=>e.alive),M=s.members.filter(m=>m.alive&&m.canFire!==false);if(!E.length||!M.length)return[];
    if(s.t-lastT<C.cool)return[];
    const close=E.filter(e=>M.some(m=>dist(m.pos,e.pos)<=C.near)).length;
    const low=s.ammo!=null&&s.ammo<C.lowAmmo;
    // 押されている：近くの敵が多い、撃てる隊員1人あたり2体以上、または弾が少ない
    const many=close>=C.pressure,outnumbered=close>=2&&close>=M.length*2,pushed=many||outnumbered||low&&close>=2;
    if(!pushed)return[];
    const need=low?C.minHitLow:C.minHit,F=(s.friends||[]).concat(s.members.filter(m=>m.alive)),los=s.los||(()=>true);
    const opts=[];
    for(const d of s.devices||[]){if(d.ready===false)continue;opts.push({deviceId:d.id,label:d.label,use:d.use||'shoot',at:d.pos,radius:d.radius})}
    for(const k in s.carried||{}){const c=s.carried[k];for(const at of clusters(E,c.radius*.8))opts.push({carried:k,label:c.label,use:'throw',at,radius:c.radius})}
    let best=null;
    for(const o of opts){const hits=E.filter(e=>dist(e.pos,o.at)<=o.radius).length;if(hits<need)continue;
      const unsafe=F.find(f=>dist(f.pos,o.at)<=o.radius+C.safety);if(unsafe)continue;
      for(const m of M){if(s.t-(lastBy[m.id]||-1e9)<C.memberCool)continue;const d=dist(m.pos,o.at);
        if(o.use==='shoot'&&(d>C.shootRange||!los(m.pos,o.at)))continue;
        if(o.use==='throw'&&(d>C.throwRange||!los(m.pos,o.at)||!(m.carry&&m.carry[o.carried]>0)))continue;
        if(o.use==='use'&&d>C.useRange)continue;
        const score=hits*10-d*.2;if(!best||score>best.score)best=Object.assign({},o,{member:m,hits,score,d})}}
    if(!best)return[];
    lastT=s.t;lastBy[best.member.id]=s.t;
    const reason=many?'近くに敵が'+close+'体いて、銃だけでは押し切られそう。':outnumbered?'近くの敵'+close+'体に対して撃てる隊員が'+M.length+'人しかいない。':'予備の弾が残り'+s.ammo+'発しかない。';
    const why=best.member.name+'は'+best.label+'を'+VERB[best.use]+'まとめて倒す。'+reason+'その'+best.label+'の半径'+best.radius+'mに敵が'+best.hits+'体まとまっていて、味方は全員その外にいる';
    return [{memberId:best.member.id,member:best.member.name,deviceId:best.deviceId||null,carried:best.carried||null,label:best.label,use:best.use,at:best.at.slice(),radius:best.radius,hits:best.hits,why}]}
  return {version:VERSION,decide,config:C}}
return {version:VERSION,create,DEFAULT};
});
