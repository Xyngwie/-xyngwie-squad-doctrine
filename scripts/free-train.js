#!/usr/bin/env node
'use strict';
// 練習コース（自由に動いて学ぶ場面、歩く敵入り）の学習者を1回分ずつ学ばせ、毎回同じ条件で測って記録する。
// 長期の経過観察用（2026-12-17 神宮さん「リポジトリの自動アクションで長期経過観察にしよう」）。
// 学習者の状態は data/free/<id>.json、記録は data/runs/free-course.jsonl、まとめは results/free-course.md。
// 使い方: node scripts/free-train.js [--scale 1] [--learners cont-1,stuck] [--eval 200] [--seed 123]
const fs = require('fs');
const path = require('path');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');

const ROOT = path.join(__dirname, '..');
const STATE_DIR = path.join(ROOT, 'data', 'free');

if (isMainThread) main(); else worker(workerData);

function main() {
  const args = {};
  for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'training.json'), 'utf8')).free || {};
  const scale = Number(args.scale ?? 1);
  if (!(scale > 0)) { console.log('scale が0なので練習コースの学習は回しません'); return; }
  const seconds = (cfg.seconds || 1500) * scale, evalN = Number(args.eval || cfg.evalN || 200);
  const baseSeed = Number(args.seed || process.env.GITHUB_RUN_ID || Date.now()) >>> 0;
  const runId = process.env.GITHUB_RUN_ID ? `gh-${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT || 1}` : `local-${Date.now()}`;
  let ids = fs.readdirSync(STATE_DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
  if (args.learners) { const w = args.learners.split(','); ids = ids.filter((i) => w.includes(i)); }
  console.log(`練習コース：${ids.length}人を各${seconds}秒学ばせ、${evalN}回ずつ測ります`);
  const t0 = Date.now();
  Promise.all(ids.map((id, k) => new Promise((res, rej) => {
    const w = new Worker(__filename, { workerData: { id, seconds, evalN, seed: (baseSeed + k * 7919) >>> 0 } });
    w.on('message', res); w.on('error', rej); w.on('exit', (c) => { if (c) rej(new Error(`${id} が止まりました（${c}）`)); });
  }))).then((outs) => {
    const time = new Date().toISOString();
    for (const o of outs) {
      const line = Object.assign({ time, run: runId }, o);
      fs.appendFileSync(path.join(ROOT, 'data', 'runs', 'free-course.jsonl'), JSON.stringify(line) + '\n');
      console.log(`${o.label}：${o.stepsThisRun}回（累計${o.stepsTotal}回）、抜けた ${pc(o.eval.success)}、よそ向き ${pc(o.eval.facingAway)}、視界の外で出会い撃たれた ${pc(o.eval.hitWhenMetOutsideView)}`);
    }
    writeSummary();
    console.log(`かかった時間 ${((Date.now() - t0) / 1000).toFixed(0)}秒`);
  }).catch((e) => { console.error(e); process.exit(1); });
}

const pc = (v) => (v == null ? '-' : (100 * v).toFixed(0) + '%');

function writeSummary() {
  const file = path.join(ROOT, 'data', 'runs', 'free-course.jsonl');
  const lines = fs.readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const by = {};
  for (const l of lines) (by[l.id] = by[l.id] || []).push(l);
  const places = [...new Set(lines.flatMap((l) => Object.keys(l.eval.deaths)))];
  let md = '# 練習コース（自由に動いて学ぶ場面、歩く敵入り）の経過\n\n';
  md += `このファイルは \`scripts/free-train.js\` が毎回書き直します。数字は毎回同じ場面（${lines.at(-1).eval.n}通り）で、学習中と同じばらつきありで測ったものです。\n\n`;
  md += '- **よそ向き**：移動中に、次に向かう点から60°以上それていた割合\n- **視界の外で出会い撃たれた**：出会った瞬間に構えた向きから60°以上それていた敵に、撃たれた割合\n\n';
  md += '## いちばん新しい回\n\n| 学習者 | 累計の学習回数 | 抜けた | 抜けた時の秒数 | よそ向き | 視界の外で出会い撃たれた | ' + places.join(' | ') + ' |\n|' + '---|'.repeat(6 + places.length) + '\n';
  for (const id of Object.keys(by).sort()) {
    const l = by[id].at(-1);
    md += `| ${l.label} | ${(l.stepsTotal / 1e4).toFixed(0)}万 | ${pc(l.eval.success)} | ${l.eval.secondsWhenThrough ?? '-'} | ${pc(l.eval.facingAway)} | ${pc(l.eval.hitWhenMetOutsideView)} | ` + places.map((p) => pc(l.eval.deaths[p] || 0)).join(' | ') + ' |\n';
  }
  md += '\n## 抜けた割合の移り変わり（古い順、最大30回）\n\n';
  for (const id of Object.keys(by).sort()) md += `- **${by[id][0].label}**：` + by[id].slice(-30).map((l) => pc(l.eval.success)).join(' → ') + '\n';
  fs.writeFileSync(path.join(ROOT, 'results', 'free-course.md'), md);
}

function worker({ id, seconds, evalN, seed }) {
  const F = require('../src/field.js'), E = require('../src/free/course.js'), A = require('../src/free/ppo.js');
  const statePath = path.join(STATE_DIR, `${id}.json`), st = JSON.parse(fs.readFileSync(statePath, 'utf8'));
  const rnd = F.makeRng(seed), ag = A.makeAgent(E.NOBS, E.HEADS, rnd);
  st.pi.forEach((l, i) => { ag.pi.L[i].W.set(l.W); ag.pi.L[i].b.set(l.b); });
  if (st.v) st.v.forEach((l, i) => { ag.vf.L[i].W.set(l.W); ag.vf.L[i].b.set(l.b); });
  // 学習の設定は手元で学ばせたときと同じ
  const cfg = { gamma: 0.99, lam: 0.95, clip: 0.2, ent: 0.003, lr: 1e-3, epochs: 4, mb: 256, batch: 4096 };
  const env = new E.Env(rnd); let obs = env.reset(), steps = 0, eps = 0; const recent = [], t0 = Date.now();
  while ((Date.now() - t0) / 1000 < seconds) {
    const buf = { obs: [], act: [], lp: [], rew: [], val: [], done: [] };
    for (let k = 0; k < cfg.batch; k++) {
      const { a, lp } = A.act(ag, obs, rnd, false), v = A.value(ag, obs), r = env.step(a);
      buf.obs.push(obs); buf.act.push(a); buf.lp.push(lp); buf.rew.push(r.r); buf.val.push(v); buf.done.push(r.done); steps++;
      if (r.done) { eps++; recent.push(env.info.c); if (recent.length > 500) recent.shift(); obs = env.reset(); } else obs = r.obs;
    }
    const lastV = A.value(ag, obs), N = cfg.batch, adv = new Array(N), ret = new Array(N); let g = 0;
    for (let i = N - 1; i >= 0; i--) {
      const nv = i === N - 1 ? lastV : buf.val[i + 1], nd = buf.done[i] ? 0 : 1, d = buf.rew[i] + cfg.gamma * nv * nd - buf.val[i];
      g = d + cfg.gamma * cfg.lam * nd * g; adv[i] = g; ret[i] = g + buf.val[i];
    }
    buf.adv = adv; buf.ret = ret; A.update(ag, buf, rnd, cfg);
  }
  const r4 = (a) => Array.from(a, (v) => +v.toFixed(4)), dump = (net) => net.L.map((l) => ({ n: l.n, m: l.m, W: r4(l.W), b: r4(l.b) }));
  st.steps += steps; st.pi = dump(ag.pi); st.v = dump(ag.vf);
  fs.writeFileSync(statePath, JSON.stringify(st));
  parentPort.postMessage({ id, label: st.label, seed, seconds: +((Date.now() - t0) / 1000).toFixed(1), stepsThisRun: steps, stepsTotal: st.steps, episodesThisRun: eps,
    trainSuccess: recent.length ? +(recent.reduce((a, b) => a + b, 0) / recent.length).toFixed(4) : null, eval: measure(E, A, F, ag, evalN) });
}

// 毎回同じ場面（種0〜N-1）で測る：抜けた割合、よそ向き、出会った瞬間の向きのずれ別の撃たれた率、撃たれた場所
function measure(E, A, F, ag, N) {
  const ang = (a) => Math.atan2(Math.sin(a), Math.cos(a)), D = 180 / Math.PI;
  let mv = 0, away = 0, c = 0, tc = 0; const met = { in20: [0, 0], to60: [0, 0], out: [0, 0] }, deaths = {};
  for (let i = 0; i < N; i++) {
    const env = new E.Env(F.makeRng(3000 + i)), rnd = F.makeRng(9000 + i); let o = env.reset(), done = false; const first = {};
    const tr = { ev() {}, fr(en) { const a = en.a, B = en.body(); en.es.forEach((e, j) => { if (first[j] != null || !e.alive) return; if (e.vis || e.saw) first[j] = Math.abs(ang(Math.atan2(e.y - B.y, e.x - B.x) - a.face)) * D; }); } };
    while (!done) {
      const x = A.act(ag, o, rnd, false), a = env.a, w = E.WP[env.k];
      if (x.a[0] < 8) { mv++; if (Math.abs(ang(Math.atan2(w[1] - a.y, w[0] - a.x) - a.face)) * D > 60) away++; }
      const r = env.step(x.a, tr); o = r.obs; done = r.done;
    }
    const inf = env.info;
    if (inf.c) { c++; tc += env.t; }
    const k = inf.death ? (inf.death.node === 5 ? '巡回の敵' : inf.death.dead ? ['L字角', 'T字路', 'ト字路', 'ホール入口'][inf.death.node] + 'の死角' : 'ホールの見張り') : (inf.c ? null : '時間切れ');
    if (k) deaths[k] = (deaths[k] || 0) + 1;
    for (const [j, off] of Object.entries(first)) { const b = off <= 20 ? met.in20 : off <= 60 ? met.to60 : met.out; b[0]++; if (inf.death && inf.death.j == j) b[1]++; }
  }
  const fr = (v) => +v.toFixed(4);
  return {
    n: N, success: fr(c / N), secondsWhenThrough: c ? +(tc / c).toFixed(1) : null, facingAway: mv ? fr(away / mv) : null,
    hitWhenMetWithin20: met.in20[0] ? fr(met.in20[1] / met.in20[0]) : null, hitWhenMet20to60: met.to60[0] ? fr(met.to60[1] / met.to60[0]) : null,
    hitWhenMetOutsideView: met.out[0] ? fr(met.out[1] / met.out[0]) : null, metCounts: [met.in20[0], met.to60[0], met.out[0]],
    deaths: Object.fromEntries(Object.entries(deaths).map(([k, v]) => [k, fr(v / N)])),
  };
}
