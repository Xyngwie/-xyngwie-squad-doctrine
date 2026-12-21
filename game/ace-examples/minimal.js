// 最小の使用例：node game/ace-examples/minimal.js
const Ace=require('../ace.js');
// 1. エースのドクトリン（値）
const D=Ace.doctrine();console.log('エース：反応',D.skill.react,'秒・命中',D.skill.hit,'・突入の2人目は',D.entry.secondDelay,'秒遅れ');
// 2. 4人の役の割り振り
console.log('4人の役：',Ace.roles(4).main.map(r=>r.label).join('・'));
// 3. 自分の地図で1回まるごと回す
const map=require('./two-rooms.json');const run=Ace.run(map,{seed:1,every:1});
console.log('結果：',run.result.kind,run.result.seconds+'秒','倒れた',run.result.down,'人');
// 4. 1コマずつ進めて、隊員の位置と役を読む（自分のゲームに動きを写すときはこちら）
const S=Ace.session('sq4',{seed:1});
while(!S.done){const f=S.step(0.5);if(Math.round(f.t*2)%10===0)console.log(f.t.toFixed(1)+'秒',f.members.map(m=>m.name+':'+(m.role||m.state)+'@'+m.pos.join(',')).join(' '));for(const e of S.events())if(e.kind==='good')console.log('  ',e.msg)}
console.log(S.result());
