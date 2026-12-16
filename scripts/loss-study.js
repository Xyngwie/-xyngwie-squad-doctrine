'use strict';
// 味方がやられた1件ごとに、どこで・誰に・見えていたか（正面）見えていなかったか（背中）を数える（シミュレーターは変えない）。
// 「背中被弾」に、ドアでの正面の撃ち負けが混ざっていないかを切り分けるため（N-017の指摘）。
// 使い方: node scripts/loss-study.js <シナリオ名> <作戦キー,...> [回数] [seed]
const fs = require('fs');
const path = require('path');
const F = require('../src/field');
const [scName, plansArg, nArg, seedArg] = process.argv.slice(2);
const sc = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'scenarios', `${scName}.json`), 'utf8'));
const W = F.buildWorld(sc);
const N = +(nArg || 4000), seed = +(seedArg || 20261216);
const P = (k) => { const [entry1, split, hold, watch, entry2, peek] = k.split('/'); const p = { entry1, split: +split, hold: hold === 'W' ? 'W' : +hold, watch, entry2 }; if (peek !== undefined) p.peek = +peek; return p; };
// 場所: 味方がいた所（小屋の中、戸口のすぐ外、屋外）と、そのとき何軒目の段取りだったか
function where(z, inside) { return inside >= 0 ? `小屋${inside + 1}の中` : z >= 0 ? `小屋${z + 1}の戸口` : '屋外'; }
function enemyWhere(o) { return o.enemyInside >= 0 ? `小屋${o.enemyInside + 1}の中` : o.enemyZone >= 0 ? `小屋${o.enemyZone + 1}の戸口` : '屋外'; }
const out = { scenario: sc.id, n: N, seed, plans: [] };
for (const key of plansArg.split(',')) {
  const plan = P(key);
  const tab = {}; let back = 0, front = 0, bomb = 0, timeoutLoss = 0;
  for (let i = 0; i < N; i++) {
    const rnd = F.makeRng(seed + i * 7919);
    const o = F.runEpisode(sc, plan, rnd, { world: W, onLoss(x) {
      const k = `${x.back ? '背中' : '正面'}|味方:${where(x.allyZone, x.allyInside)}${x.allyMoving ? '・移動中' : '・停止'}|敵:${enemyWhere(x)}・${x.enemyRole}${x.sharp ? '(カン)' : ''}`;
      tab[k] = (tab[k] || 0) + 1; if (x.back) back++; else front++;
    } });
    bomb += o.bomb; if (o.timeout) timeoutLoss += o.l - (o.back + o.front + o.bomb);
  }
  const rows = Object.entries(tab).sort((a, b) => b[1] - a[1]).map(([k, v]) => { const [bf, a, e] = k.split('|'); return { kind: bf, ally: a.slice(3), enemy: e.slice(2), perRun: v / N }; });
  out.plans.push({ key, backPerRun: back / N, frontPerRun: front / N, bombPerRun: bomb / N, timeoutLossPerRun: timeoutLoss / N, rows });
  console.log(key, 'back', (back / N).toFixed(3), 'front', (front / N).toFixed(3));
  for (const r of rows.slice(0, 10)) console.log('  ', r.kind, r.ally, '←', r.enemy, (r.perRun * 100).toFixed(1) + '%');
}
const dir = path.join(__dirname, '..', 'results', sc.id);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, `loss-study.json`), JSON.stringify(out, null, 1));
