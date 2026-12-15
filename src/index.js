'use strict';
// 公開API。別のゲームからはこのファイルを require する。
const fs = require('fs');
const path = require('path');
const sim = require('./sim');

const LAYOUT_DIR = path.join(__dirname, '..', 'layouts');

// layouts/*.json を組み込みの部屋として登録する
for (const f of fs.readdirSync(LAYOUT_DIR)) {
  if (f.endsWith('.json')) sim.addLayout(f.replace(/\.json$/, ''), JSON.parse(fs.readFileSync(path.join(LAYOUT_DIR, f), 'utf8')));
}

// 入り方6通り（番号は学習結果の acts に入る数字）
const ACTS = sim.ACTS.map((a, i) => ({ id: i, mode: { Q: 'quiet', D: 'flashbang', S: 'slicePie' }[a.m], side: a.s === 'L' ? 'left' : 'right', label: a.t }));

// 報酬の重み：倒した数×10、やられた数×−30、かかった秒×−0.4、全員無事で3人制圧なら＋20
const REWARD = { kill: 10, loss: -30, perSecond: -0.4, clear: 20 };
const reward = (r, W = REWARD) => W.kill * r.k + W.loss * r.l + W.perSecond * r.t + W.clear * r.c;

// 再現できる乱数（mulberry32）
function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getLayout(layout) {
  if (typeof layout === 'string') {
    const L = sim.LAYOUTS[layout];
    if (!L) throw new Error(`部屋 "${layout}" がありません。登録済み: ${Object.keys(sim.LAYOUTS).join(', ')}`);
    return L;
  }
  // 部屋JSONを直接渡された場合は登録せず、同じオブジェクトなら準備した形を使い回す
  let L = prepared.get(layout);
  if (!L) { L = sim.prepareLayout(layout.id || 'custom', layout); prepared.set(layout, L); }
  return L;
}
const prepared = new WeakMap();

// 部屋を登録する（name は学習結果の保存名にも使う）
function addLayout(name, json) {
  return sim.addLayout(name, json);
}

function listLayouts() {
  return Object.values(sim.LAYOUTS).map((L) => ({ id: L.layout, name: L.name, doors: Object.keys(L.doors) }));
}

function simOptions(L, extra = {}) {
  const swing = {};
  for (const id of Object.keys(L.doors)) swing[id] = 'Li';
  return Object.assign({ phys: true, enemy: true, stack: 'L', swing, layout: L }, extra);
}

// team: [{door:'A', act:4}, ...] 配列の順がドアごとの1番手、2番手…の順
function simulate({ layout = 'std', team, seed, options } = {}) {
  const L = getLayout(layout);
  if (!Array.isArray(team) || !team.length) throw new Error('team が空です');
  for (const m of team) if (!L.doors[m.door]) throw new Error(`ドア ${m.door} はこの部屋にありません`);
  if (seed !== undefined) sim.setRandom(makeRng(seed));
  try {
    const st = sim.newSt('AB', 0, simOptions(L, Object.assign({ team: team.map((m) => ({ d: m.door, a: m.act })) }, options)));
    while (!st.done) sim.step(st);
    const r = st.res;
    return { kills: r.k, losses: r.l, seconds: +r.t.toFixed(3), success: r.c === 1, reward: +reward(r).toFixed(3), raw: r };
  } finally {
    if (seed !== undefined) sim.setRandom(null);
  }
}

// ウィルソンの95%信頼区間
function wilson(w, n, z = 1.96) {
  if (!n) return [0, 1];
  const p = w / n, d = 1 + (z * z) / n, c = p + (z * z) / (2 * n), h = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [Math.max(0, (c - h) / d), Math.min(1, (c + h) / d)];
}

// 同じ作戦を n 回回して成功率を測る
function evaluate({ layout = 'std', team, n = 2000, seed = 1 } = {}) {
  const L = getLayout(layout);
  sim.setRandom(makeRng(seed));
  let w = 0, k = 0, l = 0, t = 0, r = 0;
  try {
    for (let i = 0; i < n; i++) {
      const st = sim.newSt('AB', 0, simOptions(L, { team: team.map((m) => ({ d: m.door, a: m.act })) }));
      while (!st.done) sim.step(st);
      w += st.res.c; k += st.res.k; l += st.res.l; t += st.res.t; r += reward(st.res);
    }
  } finally {
    sim.setRandom(null);
  }
  const ci = wilson(w, n);
  return { n, wins: w, successRate: w / n, ci95: ci, avgKills: k / n, avgLosses: l / n, avgSeconds: t / n, avgReward: r / n };
}

const { JointLearner, splitsFor, describeTeam } = require('./learner')({ sim, getLayout, simOptions, reward, makeRng, wilson, ACTS });

// 学習済みの結果から作戦を引く。results/latest.json の中身を見て返す。
function recommend(layout, members, resultsFile = path.join(__dirname, '..', 'results', 'latest.json')) {
  if (!fs.existsSync(resultsFile)) return null;
  const all = JSON.parse(fs.readFileSync(resultsFile, 'utf8'));
  const id = `${typeof layout === 'string' ? layout : layout.id}-${members}`;
  return (all.configs || {})[id] || null;
}

module.exports = { ACTS, REWARD, reward, makeRng, wilson, addLayout, listLayouts, getLayout, simulate, evaluate, JointLearner, splitsFor, describeTeam, recommend, sim };
