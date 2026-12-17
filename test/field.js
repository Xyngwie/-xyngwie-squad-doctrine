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

// 止まって撃つ有利・覗き・小屋3つ（2026-12-16 追加）
{
  const sp = require('../scenarios/s2-peek.json');
  const Wp = F.buildWorld(sp);
  const pp = { entry1: 'quiet', split: 3, hold: 0, watch: 'door', entry2: 'quiet', peek: 1 };
  assert.deepStrictEqual(F.runEpisode(sp, pp, F.makeRng(3), { world: Wp }), F.runEpisode(sp, pp, F.makeRng(3), { world: Wp }));
  // 覗きは1軒につき指定の回数まで。さらす時間が敵の反応より短ければ、覗いている最中には撃たれない
  let peeks = 0, peekLoss = 0;
  for (let s = 1; s <= 200; s++) { const o = F.runEpisode(sp, pp, F.makeRng(s), { world: Wp }); assert.ok(o.peeks <= 2); peeks += o.peeks; peekLoss += o.peekLoss; }
  assert.ok(peeks > 300, `覗きが行われていない: ${peeks}`);
  assert.strictEqual(peekLoss, 0);
  // 覗かない作戦は、覗きの条件があってもなくても同じ結果（S2-still と一致）
  const s2s = require('../scenarios/s2-still.json'), W2 = F.buildWorld(s2s);
  const p0 = { entry1: 'quiet', split: 3, hold: 0, watch: 'door', entry2: 'quiet', peek: 0 };
  for (let s = 1; s <= 30; s++) assert.deepStrictEqual(F.runEpisode(sp, p0, F.makeRng(s), { world: Wp }), F.runEpisode(s2s, p0, F.makeRng(s), { world: W2 }));
  // 小屋3つでも誰も壁を抜けない
  for (const name of ['s3-l', 's3-far']) {
    const s3 = require(`../scenarios/${name}.json`), W3 = F.buildWorld(s3), w3 = W3.huts.flatMap((h) => h.walls);
    for (const p of [{ entry1: 'flash', split: 3, hold: 0, watch: 'door', entry2: 'flash', peek: 0 }, { entry1: 'quiet', split: 2, hold: 'W', watch: 'mid', entry2: 'quiet', peek: 1 }]) {
      for (let s = 1; s <= 25; s++) {
        const prev = new Map();
        F.runEpisode(s3, p, F.makeRng(s), { world: W3, trace(al, en) {
          for (const u of [...al, ...en]) {
            const q = prev.get(u);
            if (q && !u.observing && !q[2]) for (const w of w3) assert.ok(!F.segX(q[0], q[1], u.x, u.y, w[0], w[1], w[2], w[3]), `${name} seed ${s}: 壁を抜けた`);
            prev.set(u, [u.x, u.y, u.observing]);
          }
        } });
      }
    }
  }
}
console.log('field (still/peek/3 huts) ok');

// 別の小屋からの被弾（昇格判定の背中被弾）は損失の数を超えず、視界内の分はその一部
{
  const sc = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'scenarios', 's3-far.json'), 'utf8'));
  const W = F.buildWorld(sc); const rnd = F.makeRng(4242); let other = 0;
  for (let i = 0; i < 200; i++) {
    const o = F.runEpisode(sc, { entry1: 'quiet', split: 3, hold: 0, watch: 'door', entry2: 'quiet', peek: 0 }, rnd, { world: W, hazard: true });
    assert(o.backOther <= o.l && o.backOtherSeen <= o.backOther, 'backOther の数え方');
    other += o.backOther;
  }
  assert(other > 0, 'S3 では別の小屋からの被弾が出る');
  console.log('field (back from other huts) ok');
}

// S3b：足を止める・ばらばらに探す・見張りが加わる・角から角へ
{
  for (const name of ['s3b-l', 's3b-far']) {
    const sc = require(`../scenarios/${name}.json`), W = F.buildWorld(sc), ws = W.huts.flatMap((h) => h.walls);
    const plans = [
      { entry1: 'flash', split: 3, hold: 0, watch: 'corner', entry2: 'flash', peek: 1, move: 'corner' },
      { entry1: 'quiet', split: 2, hold: 'W', watch: 'mid', entry2: 'quiet', peek: 0, move: 'straight' },
    ];
    for (const p of plans) {
      // 同じ種なら同じ結果
      assert.deepStrictEqual(F.runEpisode(sc, p, F.makeRng(11), { world: W, hazard: true }), F.runEpisode(sc, p, F.makeRng(11), { world: W, hazard: true }));
      let waited = 0, rejoin = 0;
      for (let s = 1; s <= 40; s++) {
        const prev = new Map();
        const o = F.runEpisode(sc, p, F.makeRng(s), { world: W, hazard: true, trace(al, en, t) {
          for (const u of [...al, ...en]) {
            const q = prev.get(u);
            if (q && !u.observing && !q[2]) for (const w of ws) assert.ok(!F.segX(q[0], q[1], u.x, u.y, w[0], w[1], w[2], w[3]), `${name} seed ${s}: 壁を抜けた`);
            prev.set(u, [u.x, u.y, u.observing]);
            if (u.side === 'A' && u.waitUntil > t) waited++;
          }
        } });
        rejoin += o.rejoin;
        // 突入班が残っているかぎり、見張りが動かず時間切れで終わることはない
        assert.ok(!(o.timeout && o.rejoin === 0 && o.l < 4 && p.split === 2 && o.l >= 2), `${name} seed ${s}: 見張りが加わらなかった`);
      }
      if (p.move === 'corner') assert.ok(waited > 0, `${name}: 角で止まっていない`);
      if (p.move === 'straight') assert.strictEqual(waited, 0);
    }
  }
  console.log('field (s3b corners/rejoin) ok');
}
