'use strict';
// 長尺シナリオ（src/field.js）の動作確認
const assert = require('assert');
const F = require('../src/field');
const sc = require('../scenarios/s1.json');
const W = F.buildWorld(sc);
const plan = { entry1: 'flash', split: 2, hold: 'W', watch: 'mid', entry2: 'flash' };

// 同じ乱数なら同じ結果
const a = F.runEpisode(sc, plan, F.makeRng(7), { world: W });
const b = F.runEpisode(sc, plan, F.makeRng(7), { world: W });
assert.deepStrictEqual(a, b);

// 誰も壁を抜けない（戸口以外で壁をまたがない）
const walls = W.huts.flatMap((h) => h.walls);
for (const p of [plan, { entry1: 'quiet', split: 4, hold: 0, watch: 'door', entry2: 'quiet' }, { entry1: 'flash', split: 3, hold: 30, watch: 'door', entry2: 'quiet' }]) {
  for (let s = 1; s <= 40; s++) {
    const prev = new Map();
    F.runEpisode(sc, p, F.makeRng(s), { world: W, trace(al, en) {
      for (const u of [...al, ...en]) {
        const q = prev.get(u);
        if (q) for (const w of walls) assert.ok(!F.segX(q[0], q[1], u.x, u.y, w[0], w[1], w[2], w[3]), `seed ${s}: 壁を抜けた ${q} -> ${u.x},${u.y}`);
        prev.set(u, [u.x, u.y]);
      }
    } });
  }
}

// ペナルティあり: 同じ小屋に30秒こもると、その小屋の味方は全滅する
const camp = { entry1: 'flash', split: 4, hold: 30, watch: 'door', entry2: 'flash' };
let bombs = 0;
for (let s = 1; s <= 30; s++) bombs += F.runEpisode(sc, camp, F.makeRng(s), { world: W }).bomb > 0 ? 1 : 0;
assert.ok(bombs >= 25, `こもった回の多くで全滅するはず: ${bombs}/30`);
// ペナルティなしなら全滅は起きない
for (let s = 1; s <= 10; s++) assert.strictEqual(F.runEpisode(sc, camp, F.makeRng(s), { world: W, hazard: false }).bomb, 0);
console.log('field ok');
