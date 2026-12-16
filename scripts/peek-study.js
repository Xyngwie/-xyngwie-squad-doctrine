'use strict';
// 覗き（クイックピーク）の効き方の切り分け（Dot DA-003 の4通り）。
//   得る情報の有無（peekInfo）× さらす時間の長短（peekExposure 0.2秒 / 0.8秒）
// 盤・乱数・学習予算は4通りでそろえる。学習は学習用の盤（s2-peek）、比べるのは学習に使っていない盤（s2-peek-alt）。
// 時間の上限（作戦時計）は事前に固定（シナリオのとおり）。覗いただけでは点を足さない（報酬は S1・S2 と同じ式）。
// 使い方: node scripts/peek-study.js <SI|SN|LI|LN> <flash|noflash> [seed]
//   S=さらす時間が短い(0.2秒) L=長い(0.8秒)、I=情報あり N=情報なし（敵に姿を見られる代償は残る）
const fs = require('fs');
const path = require('path');
const F = require('../src/field');
const [cond, variant, seedArg] = process.argv.slice(2);
const seed = +(seedArg || 20261216);
const load = (n) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'scenarios', `${n}.json`), 'utf8'));
const COND = { SI: [0.2, true], SN: [0.2, false], LI: [0.8, true], LN: [0.8, false] };
function setCond(sc) { sc.params.peekExposure = COND[cond][0]; sc.params.peekInfo = COND[cond][1]; return sc; }
const train = setCond(load('s2-peek')), test = setCond(load('s2-peek-alt'));
const Wtr = F.buildWorld(train), Wte = F.buildWorld(test);
const R = (o) => 10 * o.k - 30 * o.l - 0.4 * o.t + 20 * o.c;
const S = train.planSpace;
const arms = [];
for (const entry1 of S.entry1) for (const split of S.split) for (const hold of S.hold) for (const watch of S.watch) for (const entry2 of S.entry2) for (const peek of S.peek) {
  if (split === 4 && watch !== 'door') continue;
  if (variant === 'noflash' && (entry1 === 'flash' || entry2 === 'flash')) continue;
  arms.push({ entry1, split, hold, watch, entry2, peek });
}
const key = (p) => `${p.entry1}/${p.split}/${p.hold}/${p.watch}/${p.entry2}/${p.peek}`;
const P = (k) => { const [entry1, split, hold, watch, entry2, peek] = k.split('/'); return { entry1, split: +split, hold: hold === 'W' ? 'W' : +hold, watch, entry2, peek: +peek }; };

function evalPlan(sc, W, p, n, s0) {
  const a = { clear: 0, done: 0, flaw: 0, r: 0, t: 0, back: 0, peeks: 0, repeek: 0, peekLoss: 0, decide: 0, timeout: 0 };
  for (let i = 0; i < n; i++) {
    const o = F.runEpisode(sc, p, F.makeRng(s0 + i * 7919), { world: W });
    a.clear += o.c; a.done += o.done; a.flaw += o.flawless; a.r += R(o); a.t += o.t; a.back += o.back; a.peeks += o.peeks; a.repeek += o.repeekNoInfo; a.peekLoss += o.peekLoss; a.decide += o.decide; a.timeout += o.timeout;
  }
  const f = (x) => x / n;
  return { key: key(p), n, clearRate: f(a.clear), doneRate: f(a.done), flawlessRate: f(a.flaw), meanReward: f(a.r), timePerRun: f(a.t), backHitsPerRun: f(a.back), peeksPerRun: f(a.peeks), repeekNoInfoPerRun: f(a.repeek), peekLossPerRun: f(a.peekLoss), decideSec: f(a.decide) };
}

// 1) 学習（学習用の盤）: 全作戦を1つの表で選ぶUCB。S1・S2と同じ方法
const nL = 40, eps = variant === 'flash' ? 6000 : 3000, c = 0.35;
const picks = [];
for (let L = 0; L < nL; L++) {
  const rnd = F.makeRng(seed + 31 * L + 7);
  const n = new Float64Array(arms.length), s = new Float64Array(arms.length);
  for (let e = 0; e < eps; e++) {
    let j = -1;
    const un = []; for (let i = 0; i < arms.length; i++) if (!n[i]) un.push(i);
    if (un.length) j = un[Math.floor(rnd() * un.length)];
    else { let bv = -1e9; const lt = Math.log(e + 1); for (let i = 0; i < arms.length; i++) { const v = s[i] / n[i] + c * Math.sqrt(lt / n[i]); if (v > bv) { bv = v; j = i; } } }
    const o = F.runEpisode(train, arms[j], rnd, { world: Wtr });
    n[j]++; s[j] += (R(o) + 150) / 250;
  }
  const maxN = Math.max(...n); let bj = 0, bm = -1e9;
  for (let i = 0; i < arms.length; i++) if (n[i] >= 0.2 * maxN && s[i] / n[i] > bm) { bm = s[i] / n[i]; bj = i; }
  picks.push(key(arms[bj]));
}
// 2) 凍結評価（学習に使っていない盤と乱数）: 各学習器が選んだ作戦をそのまま回す
const tseed = seed + 5e6;
const frozen = picks.map((k) => evalPlan(test, Wte, P(k), 500, tseed));
const med = (xs) => { const a = [...xs].sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };
const avg = (xs) => xs.reduce((x, y) => x + y, 0) / xs.length;
const frozenSummary = {};
for (const m of ['clearRate', 'doneRate', 'backHitsPerRun', 'peeksPerRun', 'repeekNoInfoPerRun', 'peekLossPerRun', 'decideSec', 'timePerRun']) frozenSummary[m] = { mean: avg(frozen.map((x) => x[m])), median: med(frozen.map((x) => x[m])), min: Math.min(...frozen.map((x) => x[m])), max: Math.max(...frozen.map((x) => x[m])) };
frozenSummary.learnersPickingPeek = picks.filter((k) => !k.endsWith('/0')).length;
frozenSummary.learnersReachingBackLine = frozen.filter((x) => x.backHitsPerRun <= train.promotion.backHitsPerRunMax).length;
// 3) 決めた作戦で覗きの回数だけ変える（学習に使っていない盤、4000回、乱数は4通りで共通）
const base = P(train.baselines[variant]);
const fixed = [0, 1, 2].map((pk) => evalPlan(test, Wte, { ...base, peek: pk }, 4000, tseed + 1e6));
const pc = {}; for (const k of picks) pc[k] = (pc[k] || 0) + 1;
const out = { cond, exposure: COND[cond][0], info: COND[cond][1], variant, seed, learners: nL, episodesPerLearner: eps, arms: arms.length, picks: Object.entries(pc).sort((a, b) => b[1] - a[1]), frozenSummary, frozen, fixed };
const dir = path.join(__dirname, '..', 'results', 's2-peek');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, `${variant}-${cond}.json`), JSON.stringify(out, null, 1));
console.log('done', cond, variant);
