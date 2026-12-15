#!/usr/bin/env node
'use strict';
// 訓練を1回分回して、学習の表（data/state）と記録（data/runs）を更新する。
// 使い方: node scripts/train.js [--config std-4,furn4-4] [--scale 0.5] [--seed 123] [--eval 2000]
const fs = require('fs');
const path = require('path');
const D = require('../src');
const { summarize } = require('./summarize');

const ROOT = path.join(__dirname, '..');
const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];

const cfgAll = JSON.parse(fs.readFileSync(path.join(ROOT, 'training.json'), 'utf8')).configs;
const want = args.config && args.config !== 'all' ? args.config.split(',').map((s) => s.trim()) : null;
const configs = want ? cfgAll.filter((c) => want.includes(c.id)) : cfgAll;
if (!configs.length) { console.error('該当する組み合わせがありません:', args.config); process.exit(1); }
const scale = Number(args.scale || 1);
const baseSeed = Number(args.seed || process.env.GITHUB_RUN_ID || Date.now()) >>> 0;
const evalN = Number(args.eval || 2000);
const runId = process.env.GITHUB_RUN_ID ? `gh-${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT || 1}` : `local-${Date.now()}`;

configs.forEach((c, ci) => {
  const statePath = path.join(ROOT, 'data', 'state', `${c.id}.json`);
  const state = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : null;
  const J = new D.JointLearner({ layout: c.layout, members: c.members, state });
  const before = J.episodes;
  const seed = (baseSeed + ci * 7919) >>> 0;
  const tr = J.train({ seconds: c.seconds * scale, seed });
  const best = J.best();
  const ev = best ? D.evaluate({ layout: c.layout, team: best.team.map((m) => ({ door: m.door, act: m.act })), n: evalN, seed: seed ^ 0x9e3779b9 }) : null;
  fs.writeFileSync(statePath, JSON.stringify(J));
  const line = {
    time: new Date().toISOString(), run: runId, config: c.id, layout: c.layout, members: c.members, seed,
    episodesThisRun: tr.episodes, episodesTotal: J.episodes, episodesBefore: before, seconds: +tr.seconds.toFixed(1),
    trainSuccessRate: +tr.successRate.toFixed(4),
    best: best && { split: best.split, acts: best.acts, tableSuccessRate: +best.successRate.toFixed(4), tableN: best.n },
    eval: ev && { n: ev.n, successRate: +ev.successRate.toFixed(4), ci95: ev.ci95.map((v) => +v.toFixed(4)), avgSeconds: +ev.avgSeconds.toFixed(3) },
  };
  fs.appendFileSync(path.join(ROOT, 'data', 'runs', `${c.id}.jsonl`), JSON.stringify(line) + '\n');
  console.log(`${c.id}: ${tr.episodes}回（累計${J.episodes}回）、学習中の成功率 ${(100 * tr.successRate).toFixed(1)}%、` +
    (best ? `今の最善 ${best.split} [${best.acts.join(',')}] 検証 ${(100 * ev.successRate).toFixed(1)}%` : '最善なし'));
});

summarize(ROOT);
