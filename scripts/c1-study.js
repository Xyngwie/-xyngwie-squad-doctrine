'use strict';
// 1人のカバー間移動（C1）の総当たりと学習。
// 使い方: node scripts/c1-study.js <enum|learn> <seed> [scenario=c1]
const fs = require('fs'), path = require('path');
const F = require('../src/field');
const B = require('../src/bound');
const [part = 'enum', seedArg = '20261217', scId = 'c1'] = process.argv.slice(2);
const seed = +seedArg;
const sc = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'scenarios', scId + '.json'), 'utf8'));
const W = B.buildCovers(sc);
const sp = sc.planSpace, dims = Object.keys(sp);
const arms = [];
(function rec(i, p) { if (i === dims.length) { arms.push({ ...p }); return; } for (const v of sp[dims[i]]) { p[dims[i]] = v; rec(i + 1, p); } })(0, {});
const key = (p) => dims.map((d) => p[d]).join('/');
// 報酬: 着けば 100 から時間を引く、倒されたか時間切れなら -100
const R = (o) => (o.c ? 100 - o.t : -100);
function wilson(k, n, z = 1.96) { const p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [(c - m) / d, (c + m) / d]; }
function evalArm(p, n, rseed) {
  const rnd = F.makeRng(rseed);
  const a = { c: 0, t: 0, tc: 0, r: 0, kills: 0, shotAt: 0, peeks: 0, side: 0, replan: 0, timeout: 0 };
  for (let i = 0; i < n; i++) {
    const o = B.runBound(sc, p, rnd, { world: W });
    a.c += o.c; a.t += o.t; if (o.c) a.tc += o.t; a.r += R(o); a.kills += o.kills; a.shotAt += o.shotAt; a.peeks += o.peeks; a.side += o.sideSwitch; a.replan += o.replan; a.timeout += o.timeout;
  }
  return { key: key(p), n, clearRate: a.c / n, clearCI: wilson(a.c, n), meanReward: a.r / n, timeToGoal: a.c ? a.tc / a.c : null, killsPerRun: a.kills / n, shotAtPerRun: a.shotAt / n, peeksPerRun: a.peeks / n, sideSwitchPerRun: a.side / n, replanPerRun: a.replan / n, timeoutRate: a.timeout / n };
}
const out = { scenario: sc.id, seed, at: new Date().toISOString() };
if (part === 'enum') {
  out.arms = arms.map((p, i) => evalArm(p, 4000, seed + i * 7919)).sort((x, y) => y.meanReward - x.meanReward);
} else {
  const nL = 40, eps = 2000, c = 0.35, picks = {};
  for (let L = 0; L < nL; L++) {
    const rnd = F.makeRng(seed + 31 * L + 7);
    const n = new Float64Array(arms.length), s = new Float64Array(arms.length);
    for (let e = 0; e < eps; e++) {
      let j = -1;
      const un = []; for (let i = 0; i < arms.length; i++) if (!n[i]) un.push(i);
      if (un.length) j = un[Math.floor(rnd() * un.length)];
      else { let bv = -1e9; const lt = Math.log(e + 1); for (let i = 0; i < arms.length; i++) { const v = s[i] / n[i] + c * Math.sqrt(lt / n[i]); if (v > bv) { bv = v; j = i; } } }
      const o = B.runBound(sc, arms[j], rnd, { world: W });
      n[j]++; s[j] += (R(o) + 100) / 200;
    }
    const maxN = Math.max(...n); let bj = 0, bm = -1e9;
    for (let i = 0; i < arms.length; i++) if (n[i] >= 0.2 * maxN && s[i] / n[i] > bm) { bm = s[i] / n[i]; bj = i; }
    const k = key(arms[bj]); picks[k] = (picks[k] || 0) + 1;
  }
  out.learners = nL; out.episodesPerLearner = eps; out.picks = Object.entries(picks).sort((a, b) => b[1] - a[1]);
}
const dir = path.join(__dirname, '..', 'results', sc.id);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, `${part}.json`), JSON.stringify(out, null, 1));
console.log('done', part);
