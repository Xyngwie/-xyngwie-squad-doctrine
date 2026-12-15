'use strict';
// 動作確認：シミュレーター、検証、学習器、学習データの保存と読み込み
const assert = require('assert');
const D = require('../src');

const team = [{ door: 'A', act: 4 }, { door: 'B', act: 4 }];
const a = D.simulate({ layout: 'std', team, seed: 42 });
const b = D.simulate({ layout: 'std', team, seed: 42 });
assert.deepStrictEqual(a, b, '同じシードなら同じ結果になること');

const ev = D.evaluate({ layout: 'std', team, n: 300, seed: 1 });
assert.ok(ev.successRate > 0.4 && ev.successRate < 0.95, '成功率がありえる範囲にあること: ' + ev.successRate);

assert.strictEqual(D.splitsFor(['A', 'B', 'C'], 4).length, 15);
const J = new D.JointLearner({ layout: 'std', members: 2 });
J.train({ episodes: 3000, seed: 7 });
const J2 = new D.JointLearner({ layout: 'std', members: 2, state: JSON.parse(JSON.stringify(J)) });
assert.strictEqual(J2.episodes, 3000);
assert.ok(J2.best(), '最善が取り出せること');

// 自前の部屋JSONを渡せること（L字の部屋）
const L = { name: 'L字', poly: [[0, 0], [5, 0], [5, 3], [8, 3], [8, 6], [0, 6]], doors: { A: { c: [0, 3], n: [1, 0] }, B: { c: [4, 6], n: [0, -1] } } };
D.addLayout('lshape', L);
const r = D.simulate({ layout: 'lshape', team, seed: 3 });
assert.ok(r.kills >= 0 && r.kills <= 3);

// へこんだ部屋で隊員や敵が壁を抜けて外へ出ないこと（以前は seed 817 で外へ出た）
const pip = (P, p) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const LL = D.getLayout('lshape');
for (const seed of [817, 1, 2, 3, 4, 5]) {
  D.sim.setRandom(D.makeRng(seed));
  const st = D.sim.newSt('AB', 0, { phys: true, enemy: true, stack: 'L', swing: { A: 'Li', B: 'Li' }, layout: LL, team: [{ d: 'A', a: 4 }, { d: 'B', a: 4 }] });
  while (!st.done) {
    D.sim.step(st);
    for (const o of st.ops) if (o.alive && o.entered) assert.ok(pip(LL.poly, o.pos), `seed ${seed}: 隊員が部屋の外 ${o.pos}`);
    for (const e of st.en) if (e.alive) assert.ok(pip(LL.poly, e.pos), `seed ${seed}: 敵が部屋の外 ${e.pos}`);
  }
}
D.sim.setRandom(null);

// 座標がマイナスの部屋でも、標準の部屋と同じに動くこと
D.addLayout('shifted', { poly: [[-10, -10], [-2, -10], [-2, -4], [-10, -4]], doors: { A: { c: [-10, -7], n: [1, 0] }, B: { c: [-6, -4], n: [0, -1] } } });
assert.deepStrictEqual(D.simulate({ layout: 'shifted', team, seed: 5 }), D.simulate({ layout: 'std', team, seed: 5 }));

// 名前なしの部屋JSONを何度渡しても、登録が増えないこと
const n0 = Object.keys(D.sim.LAYOUTS).length;
for (let i = 0; i < 5; i++) D.simulate({ layout: L, team, seed: i });
assert.strictEqual(Object.keys(D.sim.LAYOUTS).length, n0);
console.log('ok');
