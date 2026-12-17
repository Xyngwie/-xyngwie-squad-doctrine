'use strict';
// 1人のカバー間移動（src/bound.js）の動作確認
const assert = require('assert');
const F = require('../src/field');
const B = require('../src/bound');
const sc = require('../scenarios/c1.json');
const W = B.buildCovers(sc);
const sp = sc.planSpace, dims = Object.keys(sp), arms = [];
(function rec(i, p) { if (i === dims.length) { arms.push({ ...p }); return; } for (const v of sp[dims[i]]) { p[dims[i]] = v; rec(i + 1, p); } })(0, {});

// 同じ乱数なら同じ結果
for (const p of arms.slice(0, 4)) assert.deepStrictEqual(B.runBound(sc, p, F.makeRng(3), { world: W }), B.runBound(sc, p, F.makeRng(3), { world: W }));

// 出発点とゴールは、どの候補地点からも見えない
for (const s of sc.spots) for (const q of [sc.start, sc.goal]) {
  const e = { x: s.at[0], y: s.at[1], face: s.face * Math.PI / 180 };
  assert.ok(!(F.inFov(e, q[0], q[1], sc.params.enemyFov, sc.params.range) && F.los(W, e.x, e.y, q[0], q[1])), `候補地点 ${s.at} から ${q} が見える`);
}

// 遮蔽物を抜けない・外に出ない（全作戦、各30回）
for (const p of arms) for (let s = 1; s <= 30; s++) {
  let prev = null;
  B.runBound(sc, p, F.makeRng(s), { world: W, trace(a) {
    const b = sc.bounds; assert.ok(a.x >= b[0] - 1e-9 && a.y >= b[1] - 1e-9 && a.x <= b[2] + 1e-9 && a.y <= b[3] + 1e-9, `${Object.values(p)} seed ${s}: 外に出た`);
    if (prev) for (const w of W.walls) assert.ok(!F.segX(prev[0], prev[1], a.x, a.y, w[0], w[1], w[2], w[3]), `${Object.values(p)} seed ${s}: 遮蔽物を抜けた`);
    prev = [a.x, a.y];
  } });
}

// 敵がいなければ、どの作戦でも時間内に着く
const empty = { ...sc, enemiesMin: 0, enemiesMax: 0 };
for (const p of arms) { const o = B.runBound(empty, p, F.makeRng(1), { world: W }); assert.strictEqual(o.c, 1, `${Object.values(p)}: 敵なしで着かない`); }

// 覗く作戦だけが覗き、反対の角へ回るのは side=other だけ
let pk = 0, sw = 0;
for (const p of arms) for (let s = 1; s <= 30; s++) { const o = B.runBound(sc, p, F.makeRng(s), { world: W }); if (p.look === 'none') assert.strictEqual(o.peeks, 0); else pk += o.peeks; if (p.side === 'same') assert.strictEqual(o.sideSwitch, 0); else sw += o.sideSwitch; }
assert.ok(pk > 0 && sw > 0);
console.log('bound (c1) ok');
