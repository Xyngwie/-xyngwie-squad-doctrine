'use strict';
// data/state と data/runs から results/latest.json と results/LATEST.md を作り直す
const fs = require('fs');
const path = require('path');
const D = require('../src');

const pct = (v) => (100 * v).toFixed(1) + '%';

function summarize(root) {
  const cfgs = JSON.parse(fs.readFileSync(path.join(root, 'training.json'), 'utf8')).configs;
  const out = { updated: new Date().toISOString(), note: '学習の表（data/state）から読み出した結果。successRate は表の中の成功率、lastEval は最新の訓練後に別の乱数で測り直した成功率。', configs: {} };
  const md = ['# 学習済みの結果（自動更新）', '', `更新: ${out.updated}`, '', '成功率は「敵3人を倒して味方が全員無事」の割合です。かっこ内は95%の幅です。', ''];
  for (const c of cfgs) {
    const sp = path.join(root, 'data', 'state', `${c.id}.json`);
    if (!fs.existsSync(sp)) continue;
    const J = new D.JointLearner({ layout: c.layout, members: c.members, state: JSON.parse(fs.readFileSync(sp, 'utf8')) });
    const per = J.bestPerSplit().filter((x) => x.n).sort((a, b) => b.ci95[0] - a.ci95[0]);
    const best = J.best();
    const runsPath = path.join(root, 'data', 'runs', `${c.id}.jsonl`);
    const runs = fs.existsSync(runsPath) ? fs.readFileSync(runsPath, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
    const last = runs[runs.length - 1];
    out.configs[c.id] = {
      layout: c.layout, members: c.members, episodes: J.episodes, runs: runs.length,
      best: best && { split: best.split, team: best.team, successRate: best.successRate, ci95: best.ci95, n: best.n },
      lastEval: last && last.eval,
      splits: per.map((x) => ({ split: x.split, tried: x.tried, acts: x.acts, successRate: x.successRate, ci95: x.ci95, n: x.n })),
    };
    md.push(`## ${c.id}（${D.getLayout(c.layout).name}、${c.members}人）`, '');
    md.push(`学習した回数: ${J.episodes.toLocaleString()}回（訓練${runs.length}回分）`, '');
    if (best) {
      md.push(`今の最善: **${best.split}** の分け方で ${pct(best.successRate)}（${pct(best.ci95[0])}〜${pct(best.ci95[1])}、${best.n}回）`, '');
      for (const m of best.team) md.push(`- ${m.member}人目: ${m.door}扉の${m.position}番手、${m.entry}`);
      md.push('');
      if (last && last.eval) md.push(`最新の訓練後の検証: ${pct(last.eval.successRate)}（${last.eval.n}回）`, '');
    }
    md.push('分け方ごとの最善の手です。95%の幅の下の端が高い順に並べています。試した回数が少ない分け方は、学習がまだその分け方をほとんど試していないので、数字が当てになりません。', '');
    md.push('| 分け方 | 最善の手 | 成功率 | 95%の幅 | その手を試した回数 | 分け方を試した回数 |', '|---|---|---|---|---|---|');
    for (const x of per) md.push(`| ${x.split} | ${x.acts.join(',')} | ${pct(x.successRate)}${x.tried < 1000 ? '（試行不足）' : ''} | ${pct(x.ci95[0])}〜${pct(x.ci95[1])} | ${x.n.toLocaleString()} | ${x.tried.toLocaleString()} |`);
    md.push('');
  }
  fs.mkdirSync(path.join(root, 'results'), { recursive: true });
  fs.writeFileSync(path.join(root, 'results', 'latest.json'), JSON.stringify(out, null, 1) + '\n');
  fs.writeFileSync(path.join(root, 'results', 'LATEST.md'), md.join('\n') + '\n');
}

module.exports = { summarize };
if (require.main === module) summarize(path.join(__dirname, '..'));
