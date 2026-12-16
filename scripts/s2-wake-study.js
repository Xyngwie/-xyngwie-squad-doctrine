'use strict';
// S2 の分析（シミュレーターは変えない）。何が2軒目の敵を起こしたか、2軒目に着いたとき何割が起きていたかを、作戦ごとに数える。
// 使い方: node scripts/s2-wake-study.js [回数] [seed]
const fs = require('fs');
const path = require('path');
const F = require('../src/field');
const sc = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'scenarios', 's2.json'), 'utf8'));
const W = F.buildWorld(sc);
const N = +(process.argv[2] || 4000);
const seed = +(process.argv[3] || 20261216);
const P = (k) => { const [entry1, split, hold, watch, entry2] = k.split('/'); return { entry1, split: +split, hold: hold === 'W' ? 'W' : +hold, watch, entry2 }; };
const plans = ['flash/3/0/door/flash', 'quiet/3/0/door/flash', 'quiet/3/0/mid/flash', 'flash/3/0/door/quiet', 'quiet/3/0/door/quiet', 'quiet/3/0/mid/quiet'];
const h1 = W.huts[1];

const out = { scenario: sc.id, n: N, seed, plans: [] };
for (const key of plans) {
  const plan = P(key);
  const s = { key, clear: 0, back: 0, cause: { flash: 0, allyShot: 0, enemyShot: 0, none: 0 }, t0: 0, t0n: 0, arrive: 0, arriveN: 0, awakeAtArrive: 0, aliveAtArrive: 0, sharpAwake: 0, sharpAlive: 0, normalAwake: 0, normalAlive: 0, outAtArrive: 0, gap: [] };
  for (let i = 0; i < N; i++) {
    const rnd = F.makeRng(seed + i * 7919);
    let prevAlive = null, prevAllies = null, t0 = null, cause = null, arrived = null;
    const o = F.runEpisode(sc, plan, rnd, {
      world: W,
      trace(allies, enemies, t) {
        const aliveE = enemies.filter((e) => e.alive).length;
        const aliveA = allies.filter((a) => a.alive).length;
        if (t0 === null && enemies.some((e) => e.hut === 1 && (Number.isFinite(e.wakeAt) || e.state !== 'sleep'))) {
          t0 = t;
          if (prevAlive !== null && aliveE < prevAlive) cause = 'allyShot';
          else if (prevAllies !== null && aliveA < prevAllies) cause = 'enemyShot';
          else if (plan.entry1 === 'flash') cause = 'flash';
          else cause = 'enemyShot'; // 静かに入って、撃たれたが外れた（外れた弾も大きな音）
        }
        if (arrived === null && allies.some((a) => a.alive && a.role === 'entry' && a.y < 0 && Math.hypot(a.x - h1.doorX, a.y - h1.doorY) < 3)) {
          arrived = t;
          for (const e of enemies) if (e.hut === 1 && e.alive) {
            const up = e.state !== 'sleep';
            s.aliveAtArrive++; if (up) s.awakeAtArrive++;
            if (e.sharp) { s.sharpAlive++; if (up) s.sharpAwake++; } else { s.normalAlive++; if (up) s.normalAwake++; }
            if (up && e.y < h1.y0) s.outAtArrive++;
          }
        }
        prevAlive = aliveE; prevAllies = aliveA;
      },
    });
    if (o.c) s.clear++;
    s.back += o.back;
    s.cause[cause || 'none']++;
    if (t0 !== null) { s.t0 += t0; s.t0n++; }
    if (arrived !== null) { s.arrive += arrived; s.arriveN++; if (t0 !== null) s.gap.push(arrived - t0); }
  }
  s.gap.sort((a, b) => a - b);
  out.plans.push({
    key, clearRate: s.clear / N, backHitsPerRun: s.back / N,
    firstLoud: Object.fromEntries(Object.entries(s.cause).map(([k, v]) => [k, v / N])),
    meanFirstLoudT: s.t0 / s.t0n, meanArriveHut2T: s.arrive / s.arriveN,
    medianSecondsFromFirstLoudToHut2: s.gap[Math.floor(s.gap.length / 2)],
    awakeAtArrival: s.awakeAtArrive / s.aliveAtArrive,
    sharpAwakeAtArrival: s.sharpAwake / s.sharpAlive,
    normalAwakeAtArrival: s.normalAwake / s.normalAlive,
    outsideAtArrival: s.outAtArrive / s.aliveAtArrive,
  });
}
fs.mkdirSync(path.join(__dirname, '..', 'results', 's2'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '..', 'results', 's2', 'wake-study.json'), JSON.stringify(out, null, 2));
for (const p of out.plans) console.log(JSON.stringify(p));
