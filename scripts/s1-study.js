'use strict';
// S1（小屋2つ）の検証。籠城・時間超過ペナルティの有り無しで、全作戦の成績と、学習がどの作戦を選ぶかを調べる。
// 使い方: node scripts/s1-study.js <on|off> <enum|learn> [seed] [シナリオ名] [flash|noflash]
// noflash は資源縛り（フラッシュバンなし）の系統。両方の小屋を静かに入る作戦だけで学ぶ
const fs = require('fs');
const path = require('path');
const F = require('../src/field');
const [mode, part, seedArg, scName, variantArg] = process.argv.slice(2);
const variant = variantArg || 'flash';
const sc = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'scenarios', `${scName || 's1'}.json`), 'utf8'));
const hazard = mode !== 'off';
const seed = +(seedArg || 20261216);
const W = F.buildWorld(sc);
const R = (o) => 10 * o.k - 30 * o.l - 0.4 * o.t + 20 * o.c;

const S = sc.planSpace;
const arms = [];
// peek（覗きの回数）は S2-peek 以降のシナリオだけにある。ないシナリオでは今までと同じ作戦の並び
for (const entry1 of S.entry1) for (const split of S.split) for (const hold of S.hold) for (const watch of S.watch) for (const entry2 of S.entry2) for (const peek of S.peek || [undefined]) for (const move of S.move || [undefined]) {
  if (split === 4 && watch !== 'door') continue; // 外の見張りがいないときは見張り位置は関係ない
  if (variant === 'noflash' && (entry1 === 'flash' || entry2 === 'flash')) continue;
  const p = { entry1, split, hold, watch, entry2 }; if (peek !== undefined) p.peek = peek; if (move !== undefined) p.move = move;
  arms.push(p);
}
const key = (p) => `${p.entry1}/${p.split}/${p.hold}/${p.watch}/${p.entry2}${p.peek !== undefined ? '/' + p.peek : ''}${p.move !== undefined ? '/' + p.move : ''}`;

function wilson(k, n, z = 1.96) {
  if (!n) return [0, 0];
  const p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return [(c - m) / d, (c + m) / d];
}
function evalArm(p, n, rseed, nMeasure) {
  const rnd = F.makeRng(rseed);
  const a = { n, clear: 0, flawless: 0, r: 0, k: 0, l: 0, t: 0, back: 0, backOther: 0, backOtherSeen: 0, front: 0, bomb: 0, timeout: 0, warn: 0, rsNum: 0, rsDen: 0, hold: 0, peeks: 0, repeek: 0, peekLoss: 0 };
  for (let i = 0; i < n; i++) {
    const o = F.runEpisode(sc, p, rnd, { world: W, hazard, measure: i < nMeasure });
    a.clear += o.c; a.flawless += o.flawless; a.r += R(o); a.k += o.k; a.l += o.l; a.t += o.t; a.back += o.back; a.backOther += o.backOther || 0; a.backOtherSeen += o.backOtherSeen || 0; a.front += o.front; a.bomb += o.bomb; a.timeout += o.timeout; a.warn += o.warn ? 1 : 0; a.rsNum += o.rsNum; a.rsDen += o.rsDen; a.hold += o.hold; a.peeks += o.peeks || 0; a.repeek += o.repeekNoInfo || 0; a.peekLoss += o.peekLoss || 0;
  }
  const ci = wilson(a.clear, n);
  return {
    plan: p, key: key(p), n, clearRate: a.clear / n, clearCI: ci, flawlessRate: a.flawless / n, meanReward: a.r / n,
    lossesPerRun: a.l / n, timePerRun: a.t / n, bombRate: a.bomb / n, timeoutRate: a.timeout / n, warnRate: a.warn / n,
    backHitShare: a.back + a.front ? a.back / (a.back + a.front) : 0, backHitsPerRun: a.back / n, backOtherPerRun: a.backOther / n, backOtherSeenPerRun: a.backOtherSeen / n,
    rearSecurity: a.rsDen ? a.rsNum / a.rsDen : null, holdMean: a.hold / n,
    ...(p.peek !== undefined ? { peeksPerRun: a.peeks / n, repeekNoInfoPerRun: a.repeek / n, peekLossPerRun: a.peekLoss / n } : {}),
    // 昇格: 成功のWilson下限、維持率、1回あたりの背中被弾率（T-013で合意）。
    // 背中被弾は 2026-12-16 から「別の小屋から起きてきた敵に撃たれた分」で数える（promoted）。前の定義（視界の外すべて）の判定も promotedOld に残す
    promoted: nMeasure ? (ci[0] >= sc.promotion.clearWilsonLow && a.rsDen > 0 && a.rsNum / a.rsDen >= sc.promotion.rearSecurity && a.backOther / n <= sc.promotion.backHitsPerRunMax) : null,
    promotedOld: nMeasure ? (ci[0] >= sc.promotion.clearWilsonLow && a.rsDen > 0 && a.rsNum / a.rsDen >= sc.promotion.rearSecurity && a.back / n <= sc.promotion.backHitsPerRunMax) : null,
  };
}

const out = { scenario: sc.id, variant, hazard, seed, at: new Date().toISOString() };
if (part === 'enum') {
  const first = arms.map((p, i) => evalArm(p, 800, seed + i * 7919, 0));
  first.sort((a, b) => b.meanReward - a.meanReward);
  const topKeys = new Set(first.slice(0, 10).map((x) => x.key));
  [...first].sort((a, b) => b.clearRate - a.clearRate).slice(0, 6).forEach((x) => topKeys.add(x.key));
  // 基準にする作戦（前の段の最強手）も必ず測る
  const base = (sc.baselines || {})[variant];
  if (base) topKeys.add(base);
  const deep = [...topKeys].map((k, i) => evalArm(arms.find((p) => key(p) === k), 4000, seed + 1e6 + i * 104729, 800));
  deep.sort((a, b) => b.meanReward - a.meanReward);
  out.allArms = first.map(({ plan, key, clearRate, meanReward, lossesPerRun, timePerRun, bombRate, timeoutRate }) => ({ key, clearRate, meanReward, lossesPerRun, timePerRun, bombRate, timeoutRate }));
  out.deep = deep;
  if (base) out.baseline = deep.find((d) => d.key === base);
} else {
  // 学習: 全作戦を1つの表で選ぶUCB。独立に nLearners 本育て、最後に選んだ作戦を数える
  const nL = 40, eps = 3000, c = 0.35;
  const picks = {};
  for (let L = 0; L < nL; L++) {
    const rnd = F.makeRng(seed + 31 * L + 7);
    const n = new Float64Array(arms.length), s = new Float64Array(arms.length);
    for (let e = 0; e < eps; e++) {
      let j = -1;
      const un = []; for (let i = 0; i < arms.length; i++) if (!n[i]) un.push(i);
      if (un.length) j = un[Math.floor(rnd() * un.length)];
      else { let bv = -1e9; const lt = Math.log(e + 1); for (let i = 0; i < arms.length; i++) { const v = s[i] / n[i] + c * Math.sqrt(lt / n[i]); if (v > bv) { bv = v; j = i; } } }
      const o = F.runEpisode(sc, arms[j], rnd, { world: W, hazard });
      n[j]++; s[j] += (R(o) + 150) / 250;
    }
    const maxN = Math.max(...n); let bj = 0, bm = -1e9;
    for (let i = 0; i < arms.length; i++) if (n[i] >= 0.2 * maxN && s[i] / n[i] > bm) { bm = s[i] / n[i]; bj = i; }
    const k = key(arms[bj]); picks[k] = (picks[k] || 0) + 1;
  }
  out.learners = nL; out.episodesPerLearner = eps; out.picks = Object.entries(picks).sort((a, b) => b[1] - a[1]);
}
const dir = path.join(__dirname, '..', 'results', sc.id);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, `${variant === 'flash' ? '' : variant + '-'}${hazard ? 'hazard' : 'nohazard'}-${part}.json`), JSON.stringify(out, null, 1));
console.log('done', mode, part);
