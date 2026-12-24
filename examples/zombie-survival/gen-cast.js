// 各国語を話す仲間の一覧（cast.js）を作る。node gen-cast.js <candidates.json> <mob-star-system のフォルダ>
// 候補一覧（名前・言葉・せりふ）は役者名鑑の巡回が作ったもの。顔は survival.js の ACTORS にない人だけ、名鑑の portrait から 72×72 に縮めて入れる
const fs=require('fs'),path=require('path');const {loadImage,createCanvas}=require('@napi-rs/canvas');
const [,,candFile,mob]=process.argv;
const C=JSON.parse(fs.readFileSync(candFile,'utf8'));
const have=new Set([...fs.readFileSync(path.join(__dirname,'survival.js'),'utf8').matchAll(/"id":"(MOB-\d+)"/g)].map(m=>m[1]));
const cat=JSON.parse(fs.readFileSync(path.join(mob,'catalog.json'),'utf8'));const list=Array.isArray(cat)?cat:(cat.actors||Object.values(cat));
(async()=>{const out=[];
 for(const c of C.candidates){const e=list.find(a=>a.id===c.id)||{};const o={id:c.id,call:c.call,name:c.name_ja,lang:c.lang,region:c.region,f:/女性/.test(e.gender_note||'')?1:0,lines:c.lines};
  if(!have.has(c.id)){const img=await loadImage(fs.readFileSync(path.join(mob,c.portrait)));const s=Math.min(img.width,img.height),cv=createCanvas(72,72),x=cv.getContext('2d');
   x.drawImage(img,(img.width-s)/2,0,s,s,0,0,72,72);o.face='data:image/webp;base64,'+cv.toBuffer('image/webp',80).toString('base64')}
  out.push(o)}
 const src='// 各国語を話す仲間の候補（gen-cast.js が作る。もとは役者名鑑 Xyngwie/mob-star-system、作成者 @Xyngwie）。せりふはネイティブ未確認\n'+
  "(function(root,factory){if(typeof module!=='undefined'&&module.exports)module.exports=factory();else root.CAST=factory()})(typeof self!=='undefined'?self:this,function(){\nreturn "+JSON.stringify(out)+';\n});\n';
 fs.writeFileSync(path.join(__dirname,'cast.js'),src);console.log('cast.js',out.length,'人',out.filter(o=>o.face).map(o=>o.id).join(' '),Math.round(src.length/1024)+'KB')})();
