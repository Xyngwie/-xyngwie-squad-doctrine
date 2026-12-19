#!/usr/bin/env node
'use strict';
// 3部屋・部屋ごとに採点のコース（2人組、src/free/rooms3.js）の学習者を1回分ずつ学ばせ、毎回同じ条件で測って記録する。
// 長期の経過観察用（2026-12-20 神宮さん「自動学習に加えて」）。
// 学習者の状態は data/rooms3/<id>.json、記録は data/runs/rooms3.jsonl、まとめは results/rooms3.md。
// 1つの頭が2人を動かし、2人それぞれの経験を別の流れとして集めてまとめて更新する（手元で学ばせたときと同じ）。
// 使い方: node scripts/rooms3-train.js [--scale 1] [--learners inside,scratch] [--eval 200] [--seed 123]
const fs = require('fs');
const path = require('path');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');

const ROOT = path.join(__dirname, '..');
const STATE_DIR = path.join(ROOT, 'data', 'rooms3');
const RUNS = path.join(ROOT, 'data', 'runs', 'rooms3.jsonl');

if (isMainThread) main(); else worker(workerData);

function main() {
  const args = {};
  for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'training.json'), 'utf8')).rooms3 || {};
  const scale = Number(args.scale ?? 1);
  if (!(scale > 0)) { console.log('scale が0なので3部屋のコースの学習は回しません'); return; }
  const seconds = (cfg.seconds || 1500) * scale, evalN = Number(args.eval || cfg.evalN || 200);
  const baseSeed = Number(args.seed || process.env.GITHUB_RUN_ID || Date.now()) >>> 0;
  const runId = process.env.GITHUB_RUN_ID ? `gh-${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT || 1}` : `local-${Date.now()}`;
  let ids = fs.readdirSync(STATE_DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
  if (args.learners) { const w = args.learners.split(','); ids = ids.filter((i) => w.includes(i)); }
  console.log(`3部屋のコース：${ids.length}人を各${seconds}秒学ばせ、${evalN}回ずつ測ります`);
  const t0 = Date.now();
  Promise.all(ids.map((id, k) => new Promise((res, rej) => {
    const w = new Worker(__filename, { workerData: { id, seconds, evalN, seed: (baseSeed + k * 7919) >>> 0 } });
    w.on('message', res); w.on('error', rej); w.on('exit', (c) => { if (c) rej(new Error(`${id} が止まりました（${c}）`)); });
  }))).then((outs) => {
    const time = new Date().toISOString();
    fs.mkdirSync(path.dirname(RUNS), { recursive: true });
    for (const o of outs) {
      fs.appendFileSync(RUNS, JSON.stringify(Object.assign({ time, run: runId }, o)) + '\n');
      const e = o.eval;
      console.log(`${o.label}：${o.stepsThisRun}回（累計${o.stepsTotal}回）、成功 ${pc(e.success)}、部屋3まで ${pc(e.reachRoom3)}、相方の弾 ${e.friendlyFire}、クロスエントリー ${e.crossEntry}`);
    }
    writeSummary();
    console.log(`かかった時間 ${((Date.now() - t0) / 1000).toFixed(0)}秒`);
  }).catch((e) => { console.error(e); process.exit(1); });
}

const pc = (v) => (v == null ? '-' : (100 * v).toFixed(0) + '%');

function writeSummary() {
  const lines = fs.readFileSync(RUNS, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const by = {};
  for (const l of lines) (by[l.id] = by[l.id] || []).push(l);
  let md = '# 3部屋・部屋ごとに採点のコース（2人組）の経過\n\n';
  md += `このファイルは \`scripts/rooms3-train.js\` が毎回書き直します。数字は毎回同じ場面（${lines.at(-1).eval.n}通り）で、学習中と同じばらつきありで測ったものです。\n\n`;
  md += '- **成功**：3部屋目でクリアを宣言して終わり、敵を全員倒し、2人とも無事だった割合\n';
  md += '- **正しい宣言**：その部屋の敵が全滅で、死角の95%以上を見てから宣言した割合（部屋1・2・3）\n';
  md += '- **相方の弾**：相方に撃たれて倒れた回数（1回あたり）\n- **銃口**：相方が自分の向きの20度以内に、壁なしで入っていた時間の割合\n';
  md += '- **相方を待たずに開けた**：ドアが開いた瞬間に、相方がドアから1.5mより遠かった割合\n';
  md += '- **ボタンフック・反対側へ・クロス**：2枚目のドア（部屋2へ）で、空の部屋に入った人の入り方。クロスは2人が両脇から1.5秒以内に交差して入った回数\n\n';
  md += '## いちばん新しい回\n\n| 学習者 | 累計の学習回数 | 成功 | 部屋3まで | 正しい宣言 | 見落とし | 相方の弾 | 銃口 | 相方を待たずに開けた | ボタンフック | 反対側へ | クロス |\n|---|---|---|---|---|---|---|---|---|---|---|---|\n';
  for (const id of Object.keys(by).sort()) {
    const l = by[id].at(-1), e = l.eval;
    md += `| ${l.label} | ${(l.stepsTotal / 1e4).toFixed(0)}万 | ${pc(e.success)} | ${pc(e.reachRoom3)} | ${e.correct.map(pc).join('・')} | ${e.missed.map(pc).join('・')} | ${e.friendlyFire} | ${pc(e.muzzleOnMate)} | ${pc(e.earlyOpen)} | ${pc(e.door2.buttonhook)} | ${pc(e.door2.opposite)} | ${e.crossEntry} |\n`;
  }
  md += '\n## 成功の移り変わり（古い順、最大30回）\n\n';
  for (const id of Object.keys(by).sort()) md += `- **${by[id][0].label}**：` + by[id].slice(-30).map((l) => pc(l.eval.success)).join(' → ') + '\n';
  fs.mkdirSync(path.join(ROOT, 'results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'results', 'rooms3.md'), md);
}

function loadAgent(A, E, F, st, seed) {
  const ag = A.makeAgent(E.NOBS, E.HEADS, F.makeRng(seed));
  st.pi.forEach((l, i) => { ag.pi.L[i].W.set(l.W); ag.pi.L[i].b.set(l.b); });
  if (st.v) st.v.forEach((l, i) => { ag.vf.L[i].W.set(l.W); ag.vf.L[i].b.set(l.b); });
  return ag;
}

function worker({ id, seconds, evalN, seed }) {
  const F = require('../src/field.js'), E = require('../src/free/rooms3.js'), A = require('../src/free/ppo.js');
  const statePath = path.join(STATE_DIR, `${id}.json`), st = JSON.parse(fs.readFileSync(statePath, 'utf8'));
  const rnd = F.makeRng(seed), ag = loadAgent(A, E, F, st, seed);
  // 学習の設定は手元で学ばせたときと同じ
  const cfg = { gamma: 0.99, lam: 0.95, clip: 0.2, ent: 0.003, lr: 1e-3, epochs: 4, mb: 256, batch: 4096 };
  const env = new E.Env(rnd); let obs = env.reset(), steps = 0, eps = 0; const recent = [], t0 = Date.now();
  while ((Date.now() - t0) / 1000 < seconds) {
    const S = [0, 1].map(() => ({ obs: [], act: [], lp: [], rew: [], val: [], done: [] }));
    let n = 0;
    while (n < cfg.batch) {
      const acts = env.as.map((a, k) => { if (!a.alive) return null; const x = A.act(ag, obs[k], rnd, false); x.v = A.value(ag, obs[k]); return x; });
      const out = env.step(acts.map((x) => x && x.a));
      for (let k = 0; k < 2; k++) if (out[k]) { const s = S[k], x = acts[k]; s.obs.push(obs[k]); s.act.push(x.a); s.lp.push(x.lp); s.rew.push(out[k].r); s.val.push(x.v); s.done.push(out[k].done); n++; steps++; }
      if (env.done) { eps++; recent.push(env.info.c); if (recent.length > 500) recent.shift(); obs = env.reset(); } else obs = out.map((o, k) => (o ? o.obs : obs[k]));
    }
    const buf = { obs: [], act: [], lp: [], adv: [], ret: [] };
    for (let k = 0; k < 2; k++) {
      const s = S[k], N = s.obs.length; if (!N) continue;
      const lastV = env.as[k].alive ? A.value(ag, obs[k]) : 0; let g = 0; const adv = new Array(N);
      for (let i = N - 1; i >= 0; i--) { const nv = i === N - 1 ? lastV : s.val[i + 1], nd = s.done[i] ? 0 : 1, d = s.rew[i] + cfg.gamma * nv * nd - s.val[i]; g = d + cfg.gamma * cfg.lam * nd * g; adv[i] = g; }
      for (let i = 0; i < N; i++) { buf.obs.push(s.obs[i]); buf.act.push(s.act[i]); buf.lp.push(s.lp[i]); buf.adv.push(adv[i]); buf.ret.push(adv[i] + s.val[i]); }
    }
    A.update(ag, buf, rnd, cfg);
  }
  const r4 = (a) => Array.from(a, (v) => +v.toFixed(4)), dump = (net) => net.L.map((l) => ({ n: l.n, m: l.m, W: r4(l.W), b: r4(l.b) }));
  st.steps += steps; st.pi = dump(ag.pi); st.v = dump(ag.vf);
  fs.writeFileSync(statePath, JSON.stringify(st));
  parentPort.postMessage({ id, label: st.label, seed, seconds: +((Date.now() - t0) / 1000).toFixed(1), stepsThisRun: steps, stepsTotal: st.steps, episodesThisRun: eps,
    trainSuccess: recent.length ? +(recent.reduce((a, b) => a + b, 0) / recent.length).toFixed(4) : null, eval: measure(E, A, F, ag, evalN) });
}

// 毎回同じ場面（種5000〜）で測る
function measure(E, A, F, ag, N) {
  const fr = (v) => +v.toFixed(4);
  let c = 0, cleared = 0, reach3 = 0, ff = 0, flag = 0, alive = 0, cross = 0; let opens = 0, early = 0, oDeadNear = 0, oDeadFar = 0; const correct = [0, 0, 0], missed = [0, 0, 0], k2 = { n: 0, buttonhook: 0, opposite: 0 };
  for (let i = 0; i < N; i++) {
    const env = new E.Env(F.makeRng(5000 + i)), rnd = F.makeRng(7000 + i); let obs = env.reset();
    const seen = {}, pend = [];
    while (!env.done) {
      const acts = env.as.map((a, k) => (a.alive ? A.act(ag, obs[k], rnd, false).a : null)); const out = env.step(acts); obs = out.map((o, k) => (o ? o.obs : obs[k]));
      // ドアが開いた瞬間に相方がドアから1.5mより遠かったか、その後3秒以内に開けた子が倒れたか
      for (const k in env.open) if (env.open[k] && !seen[k]) {
        seen[k] = 1; const d = E.DOORS[k], da = env.as.map((a) => Math.hypot(a.x - d.o[0], a.y - d.o[1])), op = da[0] <= da[1] ? 0 : 1;
        if (!env.as[0].alive || !env.as[1].alive) continue;
        opens++; const far = da[1 - op] > 1.5; if (far) early++; pend.push({ op, t: env.t, far });
      }
      for (const p of pend) if (!p.done && env.t - p.t <= 3 && !env.as[p.op].alive) { p.done = 1; if (p.far) oDeadFar++; else oDeadNear++; }
    }
    const f = env.info; c += f.c; cleared += f.cleared; ff += f.ff; flag += f.flagT[0] + f.flagT[1]; alive += f.aliveT[0] + f.aliveT[1];
    if (Math.max(...f.reach) >= 2) reach3++;
    for (let k = 0; k < 3; k++) { const x = f.rooms[k]; if (!x) continue; if (x.kind === '正しい宣言') correct[k]++; if (x.kind === '死角の見落とし') missed[k]++; }
    const first = {}; for (const e of f.entries) if (e.door === 1 && !first[e.who]) first[e.who] = e;
    const fe = Object.values(first);
    if (fe.length && fe[0].remain === 0) for (const e of fe) { k2.n++; if (e.kind === 'ボタンフック') k2.buttonhook++; if (e.kind === '反対側へ') k2.opposite++; }
    for (let d = 0; d < 3; d++) {
      const fd = {}; for (const e of f.entries) if (e.door === d && !fd[e.who]) fd[e.who] = e;
      const p = Object.values(fd);
      if (p.length === 2 && Math.abs(p[0].t - p[1].t) <= 1.5 && p.every((e) => e.kind === '反対側へ') && p[0].came && p[1].came && p[0].came !== p[1].came) cross++;
    }
  }
  return {
    n: N, success: fr(c / N), cleared: fr(cleared / N), reachRoom3: fr(reach3 / N), correct: correct.map((v) => fr(v / N)), missed: missed.map((v) => fr(v / N)),
    friendlyFire: fr(ff / N), muzzleOnMate: alive ? fr(flag / alive) : null, crossEntry: cross,
    earlyOpen: opens ? fr(early / opens) : null, openerDownNear: opens - early ? fr(oDeadNear / (opens - early)) : null, openerDownFar: early ? fr(oDeadFar / early) : null,
    door2: { n: k2.n, buttonhook: k2.n ? fr(k2.buttonhook / k2.n) : null, opposite: k2.n ? fr(k2.opposite / k2.n) : null },
  };
}
