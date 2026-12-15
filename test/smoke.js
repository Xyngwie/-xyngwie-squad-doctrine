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
console.log('ok');
