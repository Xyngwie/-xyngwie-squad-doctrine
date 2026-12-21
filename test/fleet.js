'use strict';
// 編隊戦（game/fleet.js）の動作確認：同じ乱数なら同じ結果、4対4が終わりまで進む、新しい型が hazards.js にあること
const assert=require('assert'),F=require('../game/fleet.js'),HZ=require('../game/hazards.js');
for(const k of['fighter','warship'])assert.ok(HZ.CAT.unit[k],'機体 '+k);
assert.strictEqual(HZ.CAT.weapon.gunNose.deliv,'line');
const a=F.run('air4',{A:{mode:'col'},B:{mode:'chase'}},42),b=F.run('air4',{A:{mode:'col'},B:{mode:'chase'}},42);
assert.deepStrictEqual(a.res,b.res,'同じ乱数なら同じ結果');
assert.ok(a.res.t>0&&a.res.t<=F.STAGES.air4.tmax);
const s=F.run('sea4',{A:{mode:'col'},B:{mode:'col'}},7);assert.ok(s.res&&s.c.shots>0,'船が撃つ');
// 止まれない：どの機体も最低速度を下回らない
const st=F.newBattle('air4',{A:{mode:'col'},B:{mode:'solo'}},F.rng(3));for(let i=0;i<600&&!st.res;i++){F.step(st);for(const u of st.units)if(u.alive)assert.ok(u.v>=u.M.vmin-1e-6,'最低速度')}
console.log('fleet: ok');
