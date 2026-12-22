'use strict';
// 3部屋・部屋ごとに採点のコースの動作確認
const assert = require('assert');
const fs = require('fs'), path = require('path');
const F = require('../src/field.js'), E = require('../src/free/rooms3.js'), A = require('../src/free/ppo.js');

// ドアを開ければ、どのドアも体（半径0.25m）が通れる
{ const e = new E.Env(F.makeRng(1)); e.reset(); for (const k in e.open) e.open[k] = true; e.furn = []; e.fseg = []; e.setWalls();
  for (const k in E.DOORS) { const d = E.DOORS[k]; for (let x = d.o[0] - 0.6; x <= d.c[0] + 0.6; x += 0.05) assert(e.clear(x, d.c[1], 0.25), `ドア${k}が通れない`); } }

// どの部屋にもドアの手前から見えない死角があり、敵の数は部屋ごとに0〜2人
{ const e = new E.Env(F.makeRng(2));
  for (let i = 0; i < 100; i++) { e.reset(); e.nBlind.forEach((n, k) => assert(n > 0, `部屋${k + 1}に死角がない`)); e.counts.forEach((n) => assert(n >= 0 && n <= 2)); assert(e.counts.some((n) => n > 0)); } }

// 敵のいない部屋で、宣言しないまま次の部屋へ入ると採点は0点、死角を見ずに宣言すると見落とし
{ const e = new E.Env(F.makeRng(3)); e.reset(); e.es.forEach((x) => { x.alive = false; });
  const rs = [0, 0]; e.scoreRoom(0, false, rs); assert.strictEqual(e.scored[0], '死角の見落とし'); assert.strictEqual(rs[0], -0.5);
  for (const c of e.cells) if (c.rm === 1) c.seen = true; e.seenBlind[1] = e.nBlind[1]; const rs2 = [0, 0]; e.scoreRoom(1, true, rs2); assert.strictEqual(e.scored[1], '正しい宣言'); assert.strictEqual(rs2[1], 0.5);
  const rs3 = [0, 0]; e.scoreRoom(1, true, rs3); assert.strictEqual(rs3[0], 0, '同じ部屋を2度採点した'); }

// 保存された学習者は読み込めて、1回分の場面を最後まで動ける
for (const f of fs.readdirSync(path.join(__dirname, '..', 'data', 'rooms3'))) {
  const st = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'rooms3', f), 'utf8'));
  const ag = A.makeAgent(E.NOBS, E.HEADS, F.makeRng(1)); st.pi.forEach((l, i) => { ag.pi.L[i].W.set(l.W); ag.pi.L[i].b.set(l.b); });
  const env = new E.Env(F.makeRng(3)), rnd = F.makeRng(4); let obs = env.reset(), k = 0;
  while (!env.done && k++ < 1000) { const out = env.step(env.as.map((a, q) => (a.alive ? A.act(ag, obs[q], rnd, false).a : null))); obs = out.map((o, q) => (o ? o.obs : obs[q])); }
  assert(env.done, `${f} が終わらない`);
}
console.log('rooms3: ok');
