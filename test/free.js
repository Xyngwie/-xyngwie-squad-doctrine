'use strict';
// 練習コース（自由に動いて学ぶ場面）の動作確認
const assert = require('assert');
const fs = require('fs'), path = require('path');
const F = require('../src/field.js'), E = require('../src/free/course.js'), A = require('../src/free/ppo.js');

// 巡回の道はどこも通れる
for (const [u, v] of E.PE) for (let f = 0; f <= 1; f += 0.02) {
  const x = E.PN[u][0] + (E.PN[v][0] - E.PN[u][0]) * f, y = E.PN[u][1] + (E.PN[v][1] - E.PN[u][1]) * f;
  assert(E.clear(x, y, 0.25), `巡回の道 ${u}-${v} が壁にかかっている`);
}

// 敵がいなければ、道すじどおりに走るだけでゴールに着く
const DIRS = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]];
function toward(env) {
  const a = env.a, w = E.WP[env.k], want = Math.atan2(w[1] - a.y, w[0] - a.x); let best = 8, bd = 9;
  DIRS.forEach((d, i) => { const n = Math.hypot(...d); if (!E.clear(a.x + d[0] / n * 0.12, a.y + d[1] / n * 0.12, 0.26)) return; const da = Math.abs(Math.atan2(Math.sin(want - Math.atan2(d[1], d[0])), Math.cos(want - Math.atan2(d[1], d[0])))); if (da < bd) { bd = da; best = i; } });
  return best;
}
{ const env = new E.Env(F.makeRng(1)); env.reset([]); let done = false; while (!done) done = env.step([toward(env), 1, 3, 2]).done; assert.strictEqual(env.info.c, 1, '敵なしでゴールに着かない'); assert(env.t < 30); }

// 敵の半分ほどが巡回になり、巡回の敵は動く
{ let n = 0, np = 0, moved = 0; const env = new E.Env(F.makeRng(2));
  for (let i = 0; i < 300; i++) { env.reset(); n += env.es.length; const ps = env.es.filter((e) => e.pat); np += ps.length; const p0 = ps.map((e) => [e.x, e.y]); env.step([8, 0, 2, 2]); ps.forEach((e, k) => { if (Math.hypot(e.x - p0[k][0], e.y - p0[k][1]) > 0.05) moved++; }); }
  assert(np / n > 0.4 && np / n < 0.6, `巡回の割合 ${np / n}`); assert(moved > np * 0.8, '巡回の敵が動かない'); }

// 保存された学習者は読み込めて、1回分の場面を最後まで動ける
for (const f of fs.readdirSync(path.join(__dirname, '..', 'data', 'free'))) {
  const st = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'free', f), 'utf8'));
  const ag = A.makeAgent(E.NOBS, E.HEADS, F.makeRng(1)); st.pi.forEach((l, i) => { ag.pi.L[i].W.set(l.W); ag.pi.L[i].b.set(l.b); });
  const env = new E.Env(F.makeRng(3)), rnd = F.makeRng(4); let o = env.reset(), done = false, k = 0;
  while (!done && k++ < 2000) { const r = env.step(A.act(ag, o, rnd, false).a); o = r.obs; done = r.done; }
  assert(done, `${f} が終わらない`);
}
console.log('free: ok');
