'use strict';
// 別の小屋から起きてきた敵に撃たれた1件ごとに、撃ち合いの中身を分ける（シミュレーターは変えない）。
// S3で「向き合って撃ち負ける」分が、先に見つけられたのか、別の敵を狙っていたのか、動いていて遅れたのか、
// 何人にも同時に狙われたのかを切り分けるため。
// 使い方: node scripts/duel-study.js <シナリオ名> <作戦キー,...> [回数] [seed]
const fs = require('fs');
const path = require('path');
const F = require('../src/field');
const [scName, plansArg, nArg, seedArg] = process.argv.slice(2);
const sc = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'scenarios', `${scName}.json`), 'utf8'));
const W = F.buildWorld(sc);
const N = +(nArg || 2000), seed = +(seedArg || 20261216);
const P = (k) => { const [entry1, split, hold, watch, entry2, peek] = k.split('/'); const p = { entry1, split: +split, hold: hold === 'W' ? 'W' : +hold, watch, entry2 }; if (peek !== undefined) p.peek = +peek; return p; };
const where = (x) => x.allyInside >= 0 ? '小屋の中' : x.allyZone >= 0 ? '戸口' : '屋外';
const ewhere = (x) => x.enemyInside >= 0 ? '小屋の中' : x.enemyZone >= 0 ? '戸口' : '屋外';
const out = { scenario: sc.id, n: N, seed, plans: [] };
for (const key of plansArg.split(',')) {
  const plan = P(key);
  const cls = {}, place = {}, dist = [0, 0, 0, 0], role = {}; let other = 0, seen = 0, clears = 0;
  for (let i = 0; i < N; i++) {
    const rnd = F.makeRng(seed + i * 7919);
    const o = F.runEpisode(sc, plan, rnd, { world: W, hazard: true, onLoss(x) {
      if (!x.backOther) return; other++;
      const vis = !x.back; if (vis) seen++;
      // 撃ち合いの分け方（上から順に当てはめる）
      let c;
      if (!vis) c = '視界の外から';
      else if (x.aimers >= 2) c = '2人以上に同時に狙われた';
      else if (x.allyTgtOther) c = '別の敵を狙っていた';
      else if (!x.allyTgtShooter) c = '見えていたが狙い始める前';
      else if (x.allyMoving) c = '狙っていたが動いていて間に合わず';
      else c = '止まって狙っていたが先に撃たれた';
      cls[c] = (cls[c] || 0) + 1;
      const pl = `味方:${where(x)}${x.allyMoving ? '・移動中' : '・停止'}／${x.allyRole === 'watch' ? '見張り' : '突入班'} ← 敵:${ewhere(x)}・${x.enemyRole}${x.enemyMoving ? '・移動中' : '・停止'}`;
      place[pl] = (place[pl] || 0) + 1;
      dist[x.dist < 3 ? 0 : x.dist < 6 ? 1 : x.dist < 10 ? 2 : 3]++;
      role[x.enemyRole] = (role[x.enemyRole] || 0) + 1;
    } });
    clears += o.c;
  }
  const per = (v) => v / N;
  const sortObj = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ k, perRun: per(v) }));
  const r = { key, clearRate: clears / N, otherPerRun: per(other), otherSeenPerRun: per(seen), classes: sortObj(cls), places: sortObj(place).slice(0, 12), dist: { '3m未満': per(dist[0]), '3-6m': per(dist[1]), '6-10m': per(dist[2]), '10m以上': per(dist[3]) }, enemyRole: sortObj(role) };
  out.plans.push(r);
  console.log(key, 'clear', (r.clearRate * 100).toFixed(1), 'other/run', (r.otherPerRun * 100).toFixed(1));
  for (const c of r.classes) console.log('   ', c.k, (c.perRun * 100).toFixed(1) + '%');
  for (const c of r.places.slice(0, 6)) console.log('     ', c.k, (c.perRun * 100).toFixed(1) + '%');
  console.log('    距離', JSON.stringify(Object.fromEntries(Object.entries(r.dist).map(([k, v]) => [k, +(v * 100).toFixed(1)]))), '役', r.enemyRole.map((x) => x.k + ' ' + (x.perRun * 100).toFixed(1)).join(', '));
}
const dir = path.join(__dirname, '..', 'results', sc.id);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'duel-study.json'), JSON.stringify(out, null, 1));
